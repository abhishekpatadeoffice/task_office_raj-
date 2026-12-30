import express from "express";
import multer from "multer";
import customerController from "./customer.controller.js";
import customerValidation from "./customer.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";
import { authenticate } from "../../../middleware/auth.js";

const router = express.Router();
const uploadCustomerExcel = multer({ storage: multer.memoryStorage() }).fields([{ name: "excel", maxCount: 1 }, { name: "file", maxCount: 1 }]);

router.post("/createCustomer", authenticate, validateRequest(customerValidation.createCustomer), customerController.createCustomer);
router.post("/bulkUploadCustomers", authenticate, uploadCustomerExcel, customerController.bulkUploadCustomers);
router.post("/getCustomerList", authenticate, validateRequest(customerValidation.getCustomerList), customerController.getCustomerList);
router.post("/downloadCustomerExcel", authenticate, validateRequest(customerValidation.downloadCustomerExcel), customerController.downloadCustomerExcel);
router.get("/getCustomerListForDropdown", authenticate, customerController.getCustomerListForDropdown);
router.get("/getCustomerById/:customer_id", authenticate, validateRequest(customerValidation.getCustomerById), customerController.getCustomerById);
router.put("/updateCustomer/:customer_id", authenticate, validateRequest(customerValidation.updateCustomer), customerController.updateCustomer);
router.delete("/deleteCustomer/:customer_id", authenticate, validateRequest(customerValidation.getCustomerById), customerController.deleteCustomer);

export default router;
