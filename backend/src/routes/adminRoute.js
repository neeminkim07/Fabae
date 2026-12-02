import express from "express";
import { listReports, reviewReport } from "../controllers/reportController.js";
import { getDashboardOverview, listAuditLogs, searchAdminUsers, setUserSuspension } from "../controllers/adminController.js";
import { adminOnly } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(adminOnly);
router.get("/overview", getDashboardOverview);
router.get("/users", searchAdminUsers);
router.get("/reports", listReports);
router.patch("/reports/:reportId", reviewReport);
router.get("/audit-logs", listAuditLogs);
router.patch("/users/:userId/status", setUserSuspension);

export default router;
