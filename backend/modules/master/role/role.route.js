import express from "express";
import roleController from "./role.controller.js";
import roleValidation from "./role.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";
import { authenticate } from "../../../middleware/auth.js";

const router = express.Router();

router.post("/createRole", authenticate, validateRequest(roleValidation.createRole), roleController.createRole);
router.get("/getAllRole", authenticate, validateRequest(roleValidation.getRoleList, "query"), roleController.getRoleList);
router.get("/getRoleDropdown", authenticate, roleController.getRoleDropdown);
router.get("/getRoleById/:role_id", authenticate, validateRequest(roleValidation.getRoleById, "params"), roleController.getRoleById);
router.put("/updateRole/:role_id", authenticate, validateRequest(roleValidation.updateRole), roleController.updateRole);

export default router;
