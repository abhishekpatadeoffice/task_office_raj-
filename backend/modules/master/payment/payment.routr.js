import express from "express";
import paymentController from "./payment.controller.js";
import paymentValidation from "./payment.validation.js";
import { validateRequest } from "../../../util/validateRequest.js";

const router = express.Router();

// -------------------- PAYMENT ROUTES --------------------

router.post("/addEventPayment", validateRequest(paymentValidation.addEventPayment), paymentController.addEventPayment);
router.get("/getEventPaymentSummary/:event_id", validateRequest(paymentValidation.getEventPaymentSummary,"params"), paymentController.getEventPaymentSummary);
router.post("/getPendingPaymentEvents", validateRequest(paymentValidation.getPendingPaymentEvents), paymentController.getPendingPaymentEvents);
router.post("/getEventsWithPendingPayments", validateRequest(paymentValidation.getEventsWithPendingPayments), paymentController.getEventsWithPendingPayments);

export default router;
