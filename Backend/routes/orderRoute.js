import express from "express";
import {
  placeOrder,
  initiateEsewaPayment,
  verifyEsewaPayment,
  cancelOrder,
  initiateKhaltiPayment,
  verifyKhaltiPayment,
  userOrders,
  allOrder,
  updateStatus,
  deleteOrder,
  dashboardStats,
} from "../controllers/orderController.js";
import adminAuth from "../middleware/adminAuth.js";
import authUser from "../middleware/Auth.js";

const orderRouter = express.Router();

// admin features
orderRouter.post("/list", adminAuth, allOrder);
orderRouter.get("/dashboard", adminAuth, dashboardStats);
orderRouter.post("/status", adminAuth, updateStatus);
orderRouter.delete("/remove/:id", adminAuth, deleteOrder);
orderRouter.post("/cancel", authUser, cancelOrder);

// payment feature
orderRouter.post("/place", authUser, placeOrder);
orderRouter.post("/khalti/initiate", authUser, initiateKhaltiPayment);
orderRouter.post("/khalti/verify", authUser, verifyKhaltiPayment);
orderRouter.post("/esewa/initiate", authUser, initiateEsewaPayment);
orderRouter.post("/esewa/verify", authUser, verifyEsewaPayment);

//user feature
orderRouter.post("/userorders", authUser, userOrders);

export default orderRouter;
