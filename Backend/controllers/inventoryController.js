import mongoose from "mongoose";
import inventoryMovementModel from "../models/inventoryMovementModel.js";
import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import { INVENTORY_POLICY, calculateInventoryMetrics } from "../utils/inventoryMetrics.js";
import {
  buildProductSalesHistory,
  getCompletedMonthKeys,
  getMonthKey,
} from "../utils/salesForecast.js";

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

const getRecentSales = async () => {
  const since = new Date(
    Date.now() - INVENTORY_POLICY.salesWindowDays * 24 * 60 * 60 * 1000
  );
  const sales = await orderModel.aggregate([
    { $match: getEligibleSalesMatch(since) },
    { $unwind: "$items" },
    {
      $project: {
        productId: { $toString: "$items._id" },
        quantity: {
          $convert: {
            input: "$items.quantity",
            to: "double",
            onError: 0,
            onNull: 0,
          },
        },
      },
    },
    {
      $group: {
        _id: "$productId",
        unitsSold: { $sum: "$quantity" },
      },
    },
  ]);
  return new Map(sales.map((sale) => [sale._id, sale.unitsSold]));
};

export const getSalesForecast = async (req, res) => {
  try {
    const now = new Date();
    const months = getCompletedMonthKeys(now);
    const currentMonth = getMonthKey(now);
    const since = new Date(`${months[0]}-01T00:00:00.000Z`);
    const [products, sales] = await Promise.all([
      productModel
        .find({})
        .select("name brand type price image stock leadTimeDays safetyStock")
        .lean(),
      orderModel.aggregate([
        { $match: getEligibleSalesMatch(since) },
        { $unwind: "$items" },
        {
          $project: {
            productId: { $toString: "$items._id" },
            month: {
              $dateToString: {
                format: "%Y-%m",
                date: "$date",
                timezone: "UTC",
              },
            },
            quantity: {
              $convert: {
                input: "$items.quantity",
                to: "double",
                onError: 0,
                onNull: 0,
              },
            },
          },
        },
        {
          $group: {
            _id: { productId: "$productId", month: "$month" },
            unitsSold: { $sum: "$quantity" },
          },
        },
      ]),
    ]);

    const forecastProducts = buildProductSalesHistory(
      products,
      sales,
      months,
      currentMonth
    ).map((product) => ({
      ...product,
      stock:
        Number.isSafeInteger(product.stock) && product.stock >= 0
          ? product.stock
          : 0,
      leadTimeDays:
        Number.isSafeInteger(product.leadTimeDays) && product.leadTimeDays > 0
          ? product.leadTimeDays
          : INVENTORY_POLICY.defaultLeadTimeDays,
      safetyStock:
        Number.isSafeInteger(product.safetyStock) && product.safetyStock >= 0
          ? product.safetyStock
          : INVENTORY_POLICY.defaultSafetyStock,
    }));

    return res.json({
      success: true,
      months,
      currentMonth,
      products: forecastProducts,
    });
  } catch (error) {
    console.error("Could not load sales forecast:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load sales forecast.",
    });
  }
};

export const getInventorySummary = async (req, res) => {
  try {
    const [products, recentSales] = await Promise.all([
      productModel.find({}).lean(),
      getRecentSales(),
    ]);

    const inventory = products
      .map((product) => ({
        ...product,
        ...calculateInventoryMetrics(
          {
            ...product,
            stock: Number.isSafeInteger(product.stock) ? product.stock : 0,
          },
          recentSales.get(String(product._id)) || 0
        ),
      }))
      .sort(
        (first, second) =>
          Number(second.reorderRecommended) - Number(first.reorderRecommended) ||
          first.stock - second.stock ||
          first.name.localeCompare(second.name)
      );

    return res.json({
      success: true,
      policy: INVENTORY_POLICY,
      products: inventory,
    });
  } catch (error) {
    console.error("Could not load inventory summary:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load inventory summary.",
    });
  }
};

export const getProductMovements = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const movements = await inventoryMovementModel
      .find({ productId })
      .sort({ date: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, movements });
  } catch (error) {
    console.error("Could not load stock movement history:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load stock movement history.",
    });
  }
};

export const adjustInventory = async (req, res) => {
  try {
    const { productId, quantityChange, reason } = req.body;
    const change = Number(quantityChange);
    const note = typeof reason === "string" ? reason.trim() : "";

    if (
      !mongoose.isValidObjectId(productId) ||
      !Number.isSafeInteger(change) ||
      change === 0 ||
      note.length < 3 ||
      note.length > 200
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Provide a valid product, non-zero whole-unit change, and a reason of 3-200 characters.",
      });
    }

    const stockFilter =
      change > 0
        ? {
            _id: productId,
            $or: [{ stock: { $gte: 0 } }, { stock: { $exists: false } }],
          }
        : { _id: productId, stock: { $gte: Math.abs(change) } };
    const product = await productModel.findOneAndUpdate(
      stockFilter,
      { $inc: { stock: change } },
      { new: true, runValidators: true }
    );

    if (!product) {
      const existing = await productModel.findById(productId).select("name stock");
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Product not found.",
        });
      }
      return res.status(409).json({
        success: false,
        message: `Stock cannot be reduced below zero. Current stock: ${existing.stock || 0}.`,
      });
    }

    try {
      await inventoryMovementModel.create({
        productId: product._id,
        productName: product.name,
        type: change > 0 ? "restock" : "adjustment",
        quantityChange: change,
        stockAfter: product.stock,
        reason: note,
      });
    } catch (error) {
      const rollback = await productModel.updateOne(
        { _id: product._id, stock: product.stock },
        { $inc: { stock: -change } }
      );
      if (rollback.modifiedCount !== 1) {
        console.error("Inventory movement failed and stock rollback conflicted:", error);
        return res.status(500).json({
          success: false,
          message:
            "The stock history could not be saved and the stock count needs review.",
        });
      }
      throw error;
    }

    return res.json({
      success: true,
      message: change > 0 ? "Stock received." : "Stock adjusted.",
      stock: product.stock,
    });
  } catch (error) {
    console.error("Could not adjust inventory:", error);
    return res.status(500).json({
      success: false,
      message: "Could not adjust inventory.",
    });
  }
};

export const updateInventorySettings = async (req, res) => {
  try {
    const { productId, leadTimeDays, safetyStock } = req.body;
    const leadTime = Number(leadTimeDays);
    const bufferStock = Number(safetyStock);

    if (
      !mongoose.isValidObjectId(productId) ||
      !Number.isSafeInteger(leadTime) ||
      leadTime < 1 ||
      !Number.isSafeInteger(bufferStock) ||
      bufferStock < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Lead time must be at least 1 day and safety stock cannot be negative.",
      });
    }

    const product = await productModel.findByIdAndUpdate(
      productId,
      { $set: { leadTimeDays: leadTime, safetyStock: bufferStock } },
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.json({
      success: true,
      message: "Reorder settings updated.",
    });
  } catch (error) {
    console.error("Could not update reorder settings:", error);
    return res.status(500).json({
      success: false,
      message: "Could not update reorder settings.",
    });
  }
};

// Export analytics endpoints
export { getSalesAnalytics, getForecastSummary } from "./analyticsController.js";
