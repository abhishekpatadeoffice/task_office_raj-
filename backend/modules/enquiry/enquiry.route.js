import express from "express";
import enquiryController from "./enquiry.controller.js";
import enquiryValidation from "./enquiry.validation.js";
import { validateRequest } from "../../util/validateRequest.js";
import { authenticate } from "../../middleware/auth.js";

const router = express.Router();

router.post("/createEnquiry", validateRequest(enquiryValidation.createEnquiry), enquiryController.createEnquiry);
router.post("/getEnquiryList", validateRequest(enquiryValidation.getEnquiryList), enquiryController.getEnquiryList);
router.post("/downloadEnquiryExcel", validateRequest(enquiryValidation.downloadEnquiryExcel), enquiryController.downloadEnquiryExcel);
router.get("/getEnquiryById/:enquiry_id", enquiryController.getEnquiryById);
router.put("/updateEnquiry/:enquiry_id", validateRequest(enquiryValidation.updateEnquiry), enquiryController.updateEnquiry);
router.delete("/deleteEnquiry/:enquiry_id", authenticate, enquiryController.deleteEnquiry);

export default router;
