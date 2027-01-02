import express from "express";

import {
    uploadMessageImage,
    getMessageImage,
    sendDirectMessage,
    sendGroupMessage,
    forwardMessage,
    deleteMessage,
} from "../controllers/messageController.js";
import { checkFriendship, checkGroupMembership } from "../middlewares/friendMiddleware.js";
import { parseMessageImage } from "../middlewares/messageImageUpload.js";
import { processImage } from "../controllers/imageController.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const messageImageUploadLimit = createRateLimit({ limit: 20, windowMs: 15 * 60 * 1000 });
const messageImageProcessLimit = createRateLimit({ limit: 60, windowMs: 15 * 60 * 1000 });

router.get("/images/:filename", getMessageImage);
router.post("/upload-image", messageImageUploadLimit, parseMessageImage, uploadMessageImage);
router.post("/process-image", messageImageProcessLimit, parseMessageImage, processImage);
router.post("/forward", createRateLimit({ limit: 60, windowMs: 60_000 }), forwardMessage);
router.post("/direct", checkFriendship, sendDirectMessage);
router.post("/group", checkGroupMembership, sendGroupMessage);
router.delete("/:conversationId/:messageId", deleteMessage);

export default router;
