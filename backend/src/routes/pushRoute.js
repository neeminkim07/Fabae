import express from "express";
import {
  deletePushSubscription,
  getPushPublicKey,
  savePushSubscription,
} from "../controllers/pushController.js";

const router = express.Router();

router.get("/public-key", getPushPublicKey);
router.post("/subscriptions", savePushSubscription);
router.delete("/subscriptions", deletePushSubscription);

export default router;
