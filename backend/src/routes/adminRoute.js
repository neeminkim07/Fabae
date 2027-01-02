import express from "express";
import { listReports, reviewReport } from "../controllers/reportController.js";
import { getDashboardOverview, listAuditLogs, searchAdminUsers, setUserSuspension } from "../controllers/adminController.js";
import { createAdminAccount, deleteAdminAccounts, downloadAdminAccountImportTemplate, exportAdminAccounts, getAdminAccount, importAdminAccounts, previewAdminAccountImport, updateAdminAccount, updateAdminAccountRole } from "../controllers/adminAccountController.js";
import { adminOnly } from "../middlewares/authMiddleware.js";
import multer from "multer";
import { readAISettings, updateAISettings, checkAI, getAIMetrics } from "../controllers/adminAIController.js";
import { themeStoreAdminRoute } from "./themeStoreRoute.js";

const router = express.Router();

router.use(adminOnly);
router.get("/ai/settings", readAISettings);
router.patch("/ai/settings", updateAISettings);
router.post("/ai/check", checkAI);
router.get("/ai/metrics", getAIMetrics);
router.use("/themes", themeStoreAdminRoute);
router.get("/overview", getDashboardOverview);
router.get("/users", searchAdminUsers);
router.get("/users/export", exportAdminAccounts);
router.get("/users/import/template", downloadAdminAccountImportTemplate);
router.post("/users/import/preview", multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } }).single("file"), previewAdminAccountImport);
router.post("/users/import", multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } }).single("file"), importAdminAccounts);
router.post("/users/bulk-delete", deleteAdminAccounts);
router.post("/users", createAdminAccount);
router.get("/users/:userId", getAdminAccount);
router.patch("/users/:userId/role", updateAdminAccountRole);
router.patch("/users/:userId", updateAdminAccount);
router.delete("/users/:userId", deleteAdminAccounts);
router.get("/reports", listReports);
router.patch("/reports/:reportId", reviewReport);
router.get("/audit-logs", listAuditLogs);
router.patch("/users/:userId/status", setUserSuspension);

export default router;
