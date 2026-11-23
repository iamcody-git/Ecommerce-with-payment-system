import mongoose from "mongoose";

const inventoryMovementSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  productName: { type: String, required: true },
  orderId: { type: String, default: "" },
  type: {
    type: String,
    enum: ["opening", "restock", "adjustment", "reservation", "sale", "release"],
    required: true,
  },
  quantityChange: { type: Number, required: true },
  stockAfter: { type: Number, required: true },
  reason: { type: String, required: true },
  date: { type: Date, default: Date.now, index: true },
});

inventoryMovementSchema.index({ productId: 1, date: -1 });

const inventoryMovementModel =
  mongoose.models.inventoryMovement ||
  mongoose.model("inventoryMovement", inventoryMovementSchema);

export default inventoryMovementModel;
