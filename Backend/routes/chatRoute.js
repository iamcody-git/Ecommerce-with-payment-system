import express from "express";
import { sendChatMessage } from "../controllers/chatController.js";
import chatRateLimit from "../middleware/chatRateLimit.js";

const chatRouter = express.Router();

chatRouter.post("/", chatRateLimit, sendChatMessage);

export default chatRouter;
