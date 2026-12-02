import express from "express";
import { createReport } from "../controllers/reportController.js";
import { createRateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const reportLimit = createRateLimit({ limit: 10, windowMs: 60 * 60 * 1000 });

router.post("/", reportLimit, createReport);

export default router;
