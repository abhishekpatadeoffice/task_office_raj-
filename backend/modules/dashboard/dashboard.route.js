import express from "express";
import dashboardController from "./dashboard.controller.js";
import dashboardValidation from "./dsahboard.validation.js";
import { validateRequest } from "../../util/validateRequest.js";
import { authenticate } from "../../middleware/auth.js";

const router = express.Router();

router.post("/getDashboardData", authenticate, validateRequest(dashboardValidation.getDashboardData), dashboardController.getDashboardData);
router.post("/getMDDashboard", authenticate, validateRequest(dashboardValidation.getMDDashboard), dashboardController.getMDDashboard);
router.post("/getHRDashboard", authenticate, validateRequest(dashboardValidation.getHRDashboard), dashboardController.getHRDashboard);
router.post("/getAccountsDashboard", authenticate, validateRequest(dashboardValidation.getAccountsDashboard), dashboardController.getAccountsDashboard);
router.post("/getSalesDashboard", authenticate, validateRequest(dashboardValidation.getSalesDashboard), dashboardController.getSalesDashboard);
router.post("/getStoreDashboard", authenticate, validateRequest(dashboardValidation.getStoreDashboard), dashboardController.getStoreDashboard);
router.post("/getEditingDashboard", authenticate, validateRequest(dashboardValidation.getEditingDashboard), dashboardController.getEditingDashboard);
router.post("/getSocialMediaDashboard", authenticate, validateRequest(dashboardValidation.getSocialMediaDashboard), dashboardController.getSocialMediaDashboard);
router.post("/getAppUsageDashboard", authenticate, validateRequest(dashboardValidation.getAppUsageDashboard), dashboardController.getAppUsageDashboard);
router.post("/getActiveSessions", authenticate, validateRequest(dashboardValidation.getActiveSessions), dashboardController.getActiveSessions);
router.post("/getUserUsageDetail", authenticate, validateRequest(dashboardValidation.getUserUsageDetail), dashboardController.getUserUsageDetail);
router.post("/getOfficeAssistantDashboard", authenticate, validateRequest(dashboardValidation.getOfficeAssistantDashboard), dashboardController.getOfficeAssistantDashboard);

export default router;
