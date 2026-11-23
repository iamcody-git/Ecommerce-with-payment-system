import inventoryMovementModel from "../models/inventoryMovementModel.js";
import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";

const createInventoryError = (message, status = 409) =>
  Object.assign(new Error(message), { status });

export const getValidatedOrderItems = async (items) => {
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.some(
      (item) =>
        !item ||
        !/^[a-f\d]{24}$/i.test(String(item._id)) ||
        !Number.isSafeInteger(Number(item.quantity)) ||
        Number(item.quantity) < 1
    )
  ) {
    throw createInventoryError(
      "Order must contain valid product IDs and quantities.",
      400
    );
  }

  const productIds = items.map((item) => String(item._id));
  if (new Set(productIds).size !== productIds.length) {
    throw createInventoryError("Order contains duplicate products.", 400);
  }

  const products = await productModel
    .find({ _id: { $in: productIds } })
    .select("name price image")
    .lean();
  if (products.length !== productIds.length) {
    throw createInventoryError(
      "One or more products are no longer available.",
      400
    );
  }

  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );
  return items.map((item) => {
    const product = productsById.get(String(item._id));
    return {
      _id: String(product._id),
      name: product.name,
      price: product.price,
      image: product.image,
      quantity: Number(item.quantity),
    };
  });
};

const restorePartialReservation = async (order, reservedItems, reason) => {
  for (const reserved of reservedItems.reverse()) {
    const product = await productModel.findByIdAndUpdate(
      reserved.productId,
      { $inc: { stock: reserved.quantity } },
      { new: true }
    );
    if (!product) continue;

    await inventoryMovementModel.create({
      productId: product._id,
      productName: product.name,
      orderId: String(order._id),
      type: "release",
      quantityChange: reserved.quantity,
      stockAfter: product.stock,
      reason,
    });
  }
};

export const reserveOrderInventory = async (order) => {
  const reservedItems = [];
  const temporary = order.paymentMethod !== "COD";

  try {
    for (const item of order.items) {
      const quantity = Number(item.quantity);
      const product = await productModel.findOneAndUpdate(
        { _id: item._id, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );

      if (!product) {
        const current = await productModel
          .findById(item._id)
          .select("name stock")
          .lean();
        const available = Math.max(0, Number(current?.stock) || 0);
        throw createInventoryError(
          `${current?.name || item.name} has only ${available} unit(s) available.`
        );
      }

      reservedItems.push({
        productId: product._id,
        productName: product.name,
        quantity,
      });

      await inventoryMovementModel.create({
        productId: product._id,
        productName: product.name,
        orderId: String(order._id),
        type: temporary ? "reservation" : "sale",
        quantityChange: -quantity,
        stockAfter: product.stock,
        reason: temporary ? "Reserved for pending payment" : "Cash-on-delivery order",
      });
    }

    const inventoryState = temporary ? "reserved" : "committed";
    await orderModel.updateOne({ _id: order._id }, { $set: { inventoryState } });
  } catch (error) {
    try {
      await restorePartialReservation(
        order,
        reservedItems,
        "Released after order could not reserve all items"
      );
    } catch (restoreError) {
      console.error("Could not fully restore a partial inventory reservation:", restoreError);
      throw new Error(
        `${error.message} Inventory rollback also failed: ${restoreError.message}`
      );
    }
    throw error;
  }
};

export const commitOrderInventory = async (orderId) => {
  const order = await orderModel.findById(orderId).select("inventoryState");
  if (!order) throw createInventoryError("Order not found.", 404);
  if (order.inventoryState === "committed") return;
  if (order.inventoryState !== "reserved") {
    throw createInventoryError("Order does not have a stock reservation.");
  }

  await inventoryMovementModel.updateMany(
    { orderId: String(orderId), type: "reservation" },
    { $set: { type: "sale", reason: "Payment confirmed" } }
  );
  const result = await orderModel.updateOne(
    { _id: orderId, inventoryState: "reserved" },
    { $set: { inventoryState: "committed" } }
  );
  if (result.modifiedCount !== 1) {
    const current = await orderModel.findById(orderId).select("inventoryState");
    if (current?.inventoryState !== "committed") {
      throw createInventoryError("Could not finalize the order's stock reservation.", 500);
    }
  }
};

export const releaseOrderInventory = async (orderId, reason) => {
  const order = await orderModel.findOneAndUpdate(
    {
      _id: orderId,
      inventoryState: { $in: ["reserved", "committed"] },
    },
    {
      $set: { inventoryState: "releasing", status: "Cancelled" },
    },
    { new: true }
  );
  if (!order) return false;

  for (const item of order.items) {
    const quantity = Number(item.quantity);
    const product = await productModel.findByIdAndUpdate(
      item._id,
      { $inc: { stock: quantity } },
      { new: true }
    );

    await inventoryMovementModel.create({
      productId: item._id,
      productName: product?.name || item.name || "Deleted product",
      orderId: String(order._id),
      type: "release",
      quantityChange: quantity,
      stockAfter: product?.stock || 0,
      reason,
    });
  }

  await orderModel.updateOne(
    { _id: order._id, inventoryState: "releasing" },
    { $set: { inventoryState: "released" } }
  );
  return true;
};
