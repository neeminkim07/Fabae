import express from "express";
import {
  authMe,
  deleteAccount,
  getNotificationPreferences,
  getPrivacySettings,
  searchUserByUsername,
  updateMe,
  updateNotificationPreferences,
  updatePrivacySettings,
  uploadAvatar,
} from "../controllers/userController.js";
import { parseAvatarUpload } from "../middlewares/uploadMiddleware.js";
import { createRateLimit } from "../middlewares/rateLimit.js";
import { blockUser, getBlockedUsers, unblockUser } from "../controllers/blockController.js";
import { changePassword } from "../controllers/authController.js";

const router = express.Router();

router.get("/me", authMe);
router.delete("/me", createRateLimit({ limit: 3, windowMs: 15 * 60 * 1000 }), deleteAccount);
router.get("/me/privacy", getPrivacySettings);
router.patch("/me/privacy", updatePrivacySettings);
router.get("/me/notification-preferences", getNotificationPreferences);
router.patch("/me/notification-preferences", updateNotificationPreferences);
router.patch("/me", updateMe);
router.post("/me/password", createRateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }), changePassword);
router.get("/search", searchUserByUsername);
router.get("/blocks", getBlockedUsers);
router.post("/blocks/:userId", blockUser);
router.delete("/blocks/:userId", unblockUser);
const avatarUploadLimit = createRateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });
router.post("/uploadAvatar", avatarUploadLimit, parseAvatarUpload, uploadAvatar);

export default router;
