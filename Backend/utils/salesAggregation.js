import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import inventoryMovementModel from "../models/inventoryMovementModel.js";

/**
 * Determines if an order represents a completed/valid sale.
 * Matches the logic in inventoryController.getEligibleSalesMatch.
 */
const getEligibleSalesMatch = (since) => ({
  date: { $gte: since },
  $or: [
    { inventoryState: "committed" },
    { inventoryState: { $exists: false }, payment: true },
    {
      inventoryState: { $exists: false },
      paymentMethod: "COD",
      status: { $nin: ["Cancelled", "Payment Failed"] },
    },
  ],
});

/**
 * Get monthly keys for the last N completed calendar months + current month.
 * Returns array like ["2026-01", "2026-02", ...] in UTC.
 */
export function getMonthlyKeys(monthsBack = 12) {
  const now = new Date();
  const keys = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  return keys;
}

/**
 * Get the current month key (YYYY-MM).
 */
export function getCurrentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

/**
 * Aggregate monthly sales metrics from real orders.
 * Returns: [{ month, revenue, orders, unitsSold }, ...] for each completed month.
 * Missing months are filled with zeros.
 */
export async function aggregateMonthlySales(monthsBack = 12) {
  const monthKeys = getMonthlyKeys(monthsBack);
  const currentMonth = getCurrentMonthKey();
  const completedMonths = monthKeys.slice(0, -1); // exclude current (incomplete) month
  const since = new Date(`${completedMonths[0]}-01T00:00:00.000Z`);

  const match = getEligibleSalesMatch(since);

  const pipeline = [
    { $match: match },
    {
      $project: {
        month: {
          $dateToString: { format: "%Y-%m", date: "$date", timezone: "UTC" },
        },
        amount: 1,
        items: 1,
      },
    },
    {
      $group: {
        _id: "$month",
        revenue: { $sum: "$amount" },
        orders: { $sum: 1 },
        unitsSold: {
          $sum: {
            $reduce: {
              input: "$items",
              initialValue: 0,
              in: { $add: ["$$value", "$$this.quantity"] },
            },
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ];

  const results = await orderModel.aggregate(pipeline);
  const byMonth = new Map(results.map((r) => [r._id, r]));

  // Fill missing months with zeros
  return completedMonths.map((month) => {
    const r = byMonth.get(month);
    return {
      month,
      revenue: r ? Number(r.revenue) : 0,
      orders: r ? Number(r.orders) : 0,
      unitsSold: r ? Number(r.unitsSold) : 0,
    };
  });
}

/**
 * Aggregate monthly sales per product.
 * Returns: Map<productId, { monthlySales: number[], currentMonthSales: number }>
 */
export async function aggregateProductMonthlySales(monthsBack = 12) {
  const monthKeys = getMonthlyKeys(monthsBack);
  const completedMonths = monthKeys.slice(0, -1);
  const currentMonth = monthKeys[monthKeys.length - 1];
  const since = new Date(`${completedMonths[0]}-01T00:00:00.000Z`);

  const match = getEligibleSalesMatch(since);

  const pipeline = [
    { $match: match },
    { $unwind: "$items" },
    {
      $project: {
        productId: { $toString: "$items._id" },
        month: {
          $dateToString: { format: "%Y-%m", date: "$date", timezone: "UTC" },
        },
        quantity: {
          $convert: { input: "$items.quantity", to: "double", onError: 0, onNull: 0 },
        },
      },
    },
    {
      $group: {
        _id: { productId: "$productId", month: "$month" },
        unitsSold: { $sum: "$quantity" },
      },
    },
  ];

  const results = await orderModel.aggregate(pipeline);
  const salesByProductMonth = new Map(
    results.map((r) => [`${r._id.productId}:${r._id.month}`, r.unitsSold])
  );

  const productMap = new Map();
  for (const productId of new Set(
    results.map((r) => r._id.productId)
  )) {
    const monthlySales = completedMonths.map(
      (month) => salesByProductMonth.get(`${productId}:${month}`) || 0
    );
    const currentMonthSales = salesByProductMonth.get(`${productId}:${currentMonth}`) || 0;
    productMap.set(productId, { monthlySales, currentMonthSales });
  }

  return { productMap, completedMonths, currentMonth };
}

/**
 * Build historical logistic regression training samples from real data.
 * Each sample = one product at one historical month-end.
 * Features: avgDailySales, salesLast7d, salesLast30d, salesLast60d, stock, leadTimeDays, safetyStock, stockoutFreq, salesVariability
 * Target: did the product need restocking in the following period?
 *
 * This uses chronological splits: earlier months -> train, later months -> test.
 */
export async function buildRestockTrainingData(monthsBack = 12) {
  const { productMap, completedMonths, currentMonth } = await aggregateProductMonthlySales(monthsBack);
  const products = await productModel.find({}).select("name stock leadTimeDays safetyStock").lean();
  const productInfo = new Map(products.map((p) => [String(p._id), p]));

  const LOOKAHEAD_MONTHS = 1; // check if restock needed in next month
  const MIN_HISTORY_MONTHS = 3; // need at least 3 months history to compute features

  const samples = [];

  for (const [productId, data] of productMap) {
    const info = productInfo.get(productId);
    if (!info) continue;

    const { monthlySales, currentMonthSales } = data;
    const stock = info.stock || 0;
    const leadTimeDays = info.leadTimeDays || 7;
    const safetyStock = info.safetyStock || 5;

    // Need enough historical months
    if (monthlySales.length < MIN_HISTORY_MONTHS + LOOKAHEAD_MONTHS) continue;

    // For each historical month where we can compute features and observe future
    for (let i = MIN_HISTORY_MONTHS - 1; i < monthlySales.length - LOOKAHEAD_MONTHS; i++) {
      const history = monthlySales.slice(0, i + 1); // up to and including month i
      const futureMonthSales = monthlySales[i + LOOKAHEAD_MONTHS];

      // Features computed from history
      const avgDailySales = history.reduce((a, b) => a + b, 0) / (history.length * 30);
      const salesLast30d = history[history.length - 1] || 0;
      const salesLast60d = (history[history.length - 1] || 0) + (history[history.length - 2] || 0);

      // Sales variability (coefficient of variation)
      const meanSales = avgDailySales * 30;
      const variance = history.reduce((sum, s) => sum + Math.pow(s - meanSales, 2), 0) / history.length;
      const salesVariability = meanSales > 0 ? Math.sqrt(variance) / meanSales : 0;

      // Stockout frequency: count months with 0 sales in history
      const stockoutFreq = history.filter((s) => s === 0).length / history.length;

      // Target: did we need restock? (forecast demand > available stock)
      const forecastDemand = futureMonthSales;
      const requiredStock = (forecastDemand * leadTimeDays) / 30 + safetyStock;
      const needsRestock = requiredStock > stock ? 1 : 0;

      samples.push({
        productId,
        month: completedMonths[i],
        features: {
          avgDailySales,
          salesLast30d,
          salesLast60d,
          stock,
          leadTimeDays,
          safetyStock,
          stockoutFreq,
          salesVariability,
        },
        target: needsRestock,
      });
    }
  }

  return { samples, completedMonths, currentMonth };
}

/**
 * Get order details for a specific period (for detailed analysis).
 */
export async function getOrderDetails(startDate, endDate) {
  const match = getEligibleSalesMatch(startDate);
  match.date.$lte = endDate;

  return orderModel.aggregate([
    { $match: match },
    { $unwind: "$items" },
    {
      $project: {
        orderId: "$_id",
        productId: { $toString: "$items._id" },
        productName: "$items.name",
        quantity: "$items.quantity",
        price: "$items.price",
        amount: 1,
        status: 1,
        payment: 1,
        paymentMethod: 1,
        date: 1,
      },
    },
    { $sort: { date: 1 } },
  ]);
}