import express from "express";
import multer from "multer";
import userController from "./user.controller.js";
import userValidation from "./user.validation.js";
import { validateRequest } from "../../util/validateRequest.js";
import { authenticate } from "../../middleware/auth.js";

const router = express.Router();
const uploadExcel = multer({ storage: multer.memoryStorage() }).fields([{ name: "excel", maxCount: 1 }, { name: "file", maxCount: 1 }]);

router.post("/login", validateRequest(userValidation.login), userController.login);
router.post("/sendForgotPasswordOtp", validateRequest(userValidation.sendForgotPasswordOtp), userController.sendForgotPasswordOtp);
router.post("/verifyForgotPasswordOtp", validateRequest(userValidation.verifyForgotPasswordOtp), userController.verifyForgotPasswordOtp);
router.post("/resetForgotPassword", validateRequest(userValidation.resetForgotPassword), userController.resetForgotPassword);
router.post("/logout", authenticate, validateRequest(userValidation.logout), userController.logout);
router.post("/createUser", authenticate, validateRequest(userValidation.createUser), userController.createUser);
router.post("/bulkUploadUsers", authenticate, uploadExcel, userController.bulkUploadUsers);
router.get("/downloadUserCredentials", authenticate, userController.downloadUserCredentials);
router.get("/getUserList", authenticate, validateRequest(userValidation.getAllUsers,"query"), userController.getAllUsers);
router.get("/getUserDropdown", authenticate, userController.getUserDropdown);
router.get("/getUserDetailsById/:id", authenticate, validateRequest(userValidation.getUserDetailsById,"params"), userController.getUserDetailsById);
router.put("/updateUser/:id", authenticate, validateRequest(userValidation.updateUser), userController.updateUser);

export default router;
