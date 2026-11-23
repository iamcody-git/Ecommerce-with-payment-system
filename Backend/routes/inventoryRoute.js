import express from "express";
import {
  adjustInventory,
  getInventorySummary,
  getProductMovements,
  updateInventorySettings,
} from "../controllers/inventoryController.js";
import adminAuth from "../middleware/adminAuth.js";

const inventoryRouter = express.Router();

inventoryRouter.get("/summary", adminAuth, getInventorySummary);
inventoryRouter.get("/movements/:productId", adminAuth, getProductMovements);
inventoryRouter.post("/adjust", adminAuth, adjustInventory);
inventoryRouter.post("/settings", adminAuth, updateInventorySettings);

export default inventoryRouter;
