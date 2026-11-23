import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  items: { type: Array, required: true },
  amount: { type: Number, required: true },
  status: { type: String, required: true, default: "Order Placed" },
  address: { type: Object, required: true },
  paymentMethod: { type: String, required: true },
  payment: { type: Boolean, required: true, default: false },
  paymentDetails: { type: Object, default: null },
  inventoryState: {
    type: String,
    enum: ["none", "reserved", "committed", "releasing", "released"],
    default: "none",
  },
  khaltiPidx: { type: String, default: "" },
  date: { type: Date, required: true, default: Date.now, index: true },
});

const orderModel =
  mongoose.models.order || mongoose.model("order", orderSchema);
export default orderModel;
