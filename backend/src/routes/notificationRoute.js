import express from "express";
import { getNotifications, markNotificationsRead, markNotificationRead } from "../controllers/notificationController.js";

const router = express.Router();

router.get("/", getNotifications);
router.patch("/read", markNotificationsRead);
router.patch("/:id/read", markNotificationRead);

export default router;
