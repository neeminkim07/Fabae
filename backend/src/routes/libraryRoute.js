import express from "express";
import {
  deleteLibraryItem,
  getLibraryImage,
  listLibraryItems,
  saveToLibrary,
  uploadToLibrary,
} from "../controllers/libraryController.js";
import { createRateLimit } from "../middlewares/rateLimit.js";
import { parseMessageImage } from "../middlewares/messageImageUpload.js";

const router = express.Router();
const saveLimit = createRateLimit({ limit: 30, windowMs: 15 * 60 * 1000 });

router.get("/", listLibraryItems);
router.post("/", saveLimit, saveToLibrary);
router.post("/upload", saveLimit, parseMessageImage, uploadToLibrary);
router.get("/:itemId/image", getLibraryImage);
router.delete("/:itemId", deleteLibraryItem);

export default router;
