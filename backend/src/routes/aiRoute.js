import express from "express";
import { clearPrivateAIMessages, getPrivateAIMessages, sendPrivateAIMessage, askAIInConversation } from "../controllers/aiController.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const aiLimit = createRateLimit({ limit: 12, windowMs: 60_000 });
router.get("/private/messages", getPrivateAIMessages);
router.post("/private/messages", aiLimit, sendPrivateAIMessage);
router.delete("/private/messages", clearPrivateAIMessages);
router.post("/conversations/:conversationId/ask", aiLimit, askAIInConversation);
export default router;
