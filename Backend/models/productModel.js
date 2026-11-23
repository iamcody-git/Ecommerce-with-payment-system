import mongoose from "mongoose";
import { INVENTORY_POLICY } from "../utils/inventoryMetrics.js";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, required: true }, // formerly category
  brand: { type: String, required: true }, // formerly subCategory
  price: { type: Number, required: true },
  bestseller: { type: Boolean, default: false },
  stock: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
  leadTimeDays: {
    type: Number,
    default: INVENTORY_POLICY.defaultLeadTimeDays,
    min: 1,
    validate: Number.isSafeInteger,
  },
  safetyStock: {
    type: Number,
    default: INVENTORY_POLICY.defaultSafetyStock,
    min: 0,
    validate: Number.isSafeInteger,
  },
  image: { type: [String], required: true },
  date: { type: Number, required: true },
});

const productModel =
  mongoose.models.product || mongoose.model("product", productSchema);
export default productModel;
