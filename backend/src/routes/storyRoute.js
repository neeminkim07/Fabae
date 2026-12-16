import express from "express";
import {
  createStory,
  replyToStory,
  deleteStory,
  getStoryImage,
  listStories,
  markStoryViewed,
} from "../controllers/storyController.js";

import { parseMessageImage } from "../middlewares/messageImageUpload.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

router.get("/", listStories);
router.post("/", createRateLimit({ limit: 10, windowMs: 900_000 }), parseMessageImage, createStory);
router.post("/:storyId/reply", createRateLimit({ limit: 60, windowMs: 60_000 }), replyToStory);
router.get("/:storyId/image", getStoryImage);
router.post("/:storyId/view", markStoryViewed);
router.delete("/:storyId", deleteStory);

export default router;
