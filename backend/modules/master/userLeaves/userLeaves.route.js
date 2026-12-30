import express from "express";
import userLeavesController from "./userLeaves.controller.js";
import userLeavesValidation from "./userLeaves.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";
import { authenticate } from "../../../middleware/auth.js";

const router = express.Router();

router.post("/createUserLeaves", authenticate, validateRequest(userLeavesValidation.createUserLeaves), userLeavesController.createUserLeaves);
router.post("/getAllLeaves", authenticate, validateRequest(userLeavesValidation.getAllLeaves), userLeavesController.getAllLeaves);
router.get("/getLeaveDetailsById/:user_leave_id", authenticate, validateRequest(userLeavesValidation.getLeaveDetailsById, "params"), userLeavesController.getLeaveDetailsById);
router.put("/updateUserLeaves/:user_leave_id", authenticate, validateRequest(userLeavesValidation.updateUserLeaves), userLeavesController.updateUserLeaves);

export default router;
