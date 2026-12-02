import express from "express";
import {
  createStory,
  deleteStory,
  getStoryImage,
  listStories,
  markStoryViewed,
} from "../controllers/storyController.js";
import { parseMessageImage } from "../middlewares/messageImageUpload.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const storyUploadLimit = createRateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });

router.get("/", listStories);
router.post("/", storyUploadLimit, parseMessageImage, createStory);
router.get("/:storyId/image", getStoryImage);
router.post("/:storyId/view", markStoryViewed);
router.delete("/:storyId", deleteStory);

export default router;
