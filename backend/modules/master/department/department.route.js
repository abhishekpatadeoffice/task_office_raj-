import express from "express";
import departmentController from "./department.controller.js";
import departmentValidation from "./department.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";
import { authenticate } from "../../../middleware/auth.js";

const router = express.Router();

router.post("/createDepartment", authenticate, validateRequest(departmentValidation.createDepartment), departmentController.createDepartment);
router.get("/getDepartmentList", authenticate, validateRequest(departmentValidation.getDepartmentList, "query"), departmentController.getDepartmentList);
router.get("/getDepartmentDropdown", authenticate, departmentController.getDepartmentDropdown);
router.get("/getDepartmentById/:department_id", authenticate, validateRequest(departmentValidation.getDepartmentById), departmentController.getDepartmentById);
router.put("/updateDepartment/:department_id", authenticate, validateRequest(departmentValidation.updateDepartment), departmentController.updateDepartment);

export default router;
