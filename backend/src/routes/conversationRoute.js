import express from "express";
import {
  createConversation,
  getConversations,
  getConversationMedia,
  getMessages,
  markAsSeen,
  searchConversationMessages,
  setConversationPinned,
} from "../controllers/conversationController.js";
import { checkFriendship } from "../middlewares/friendMiddleware.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const conversationSearchLimit = createRateLimit({ limit: 30, windowMs: 15 * 60 * 1000 });

router.post("/", checkFriendship, createConversation);
router.get("/", getConversations);
router.patch("/:conversationId/pin", setConversationPinned);
router.get("/:conversationId/search", conversationSearchLimit, searchConversationMessages);
router.get("/:conversationId/media", getConversationMedia);
router.get("/:conversationId/messages", getMessages);
router.patch("/:conversationId/seen", markAsSeen);

export default router;
