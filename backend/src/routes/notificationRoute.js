import express from "express";
import { getNotifications, markNotificationsRead } from "../controllers/notificationController.js";

const router = express.Router();

router.get("/", getNotifications);
router.patch("/read", markNotificationsRead);

export default router;
