import Joi from "joi";

const id = Joi.number()
    .integer()
    .positive()
    .messages({
        "number.base": "{{#label}} must be a number.",
        "number.integer": "{{#label}} must be an integer.",
        "number.positive": "{{#label}} must be greater than 0."
    });

const optionalText = Joi.string()
    .trim()
    .allow(null, "")
    .messages({
        "string.base": "{{#label}} must be a string."
    });

const paymentType = Joi.string()
    .valid("Advance", "Partial", "Final", "Refund")
    .messages({
        "string.base": "Payment type must be a string.",
        "any.only":
            "Payment type must be one of: Advance, Partial, Final, Refund."
    });

const paymentMode = Joi.string()
    .valid(
        "Cash",
        "UPI",
        "Bank Transfer",
        "Cheque",
        "Credit Card",
        "Debit Card"
    )
    .messages({
        "string.base": "Payment mode must be a string.",
        "any.only":
            "Payment mode must be one of: Cash, UPI, Bank Transfer, Cheque, Credit Card, Debit Card."
    });

// -------------------- PAYMENT VALIDATION --------------------

export default {
    addEventPayment: Joi.object({
        event_id: id
            .required()
            .messages({
                "any.required": "Event ID is required."
            }),

        amount: Joi.number()
            .precision(2)
            .greater(0)
            .required()
            .messages({
                "number.base": "Amount must be a number.",
                "number.greater": "Amount must be greater than 0.",
                "number.precision":
                    "Amount can have a maximum of 2 decimal places.",
                "any.required": "Amount is required."
            }),

        payment_type: paymentType
            .required()
            .messages({
                "any.required": "Payment type is required."
            }),

        payment_mode: paymentMode
            .required()
            .messages({
                "any.required": "Payment mode is required."
            }),

        transaction_id: optionalText
            .max(255)
            .messages({
                "string.max": "Transaction ID cannot exceed 255 characters."
            }),

        remarks: optionalText
            .messages({
                "string.base": "Remarks must be a string."
            })
    }),

    getEventPaymentSummary: Joi.object({
        event_id: id
            .required()
            .messages({
                "any.required": "Event ID is required."
            })
    }),

    getPendingPaymentEvents: Joi.object({
        search: optionalText
            .max(150)
            .messages({
                "string.max": "Search cannot exceed 150 characters."
            }),

        page: Joi.number()
            .integer()
            .min(1)
            .default(1)
            .messages({
                "number.base": "Page must be a number.",
                "number.integer": "Page must be an integer.",
                "number.min": "Page must be at least 1."
            }),

        limit: Joi.number()
            .integer()
            .min(1)
            .max(100)
            .default(10)
            .messages({
                "number.base": "Limit must be a number.",
                "number.integer": "Limit must be an integer.",
                "number.min": "Limit must be at least 1.",
                "number.max": "Limit cannot exceed 100."
            })
    }),

    getEventsWithPendingPayments: Joi.object({
        stage_name: Joi.string()
            .trim()
            .min(2)
            .max(255)
            .required()
            .messages({
                "string.base": "Stage name must be a string.",
                "string.empty": "Stage name is required.",
                "string.min": "Stage name must be at least 2 characters long.",
                "string.max": "Stage name cannot exceed 255 characters.",
                "any.required": "Stage name is required."
            }),

        start_date: Joi.date()
            .iso()
            .messages({
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .min(Joi.ref("start_date"))
            .messages({
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD).",
                "date.min":
                    "End date must be greater than or equal to the start date."
            }),

        filter_type: Joi.string()
            .valid("all", "pending", "completed")
            .default("all")
            .messages({
                "string.base": "Filter type must be a string.",
                "any.only":
                    "Filter type must be one of: all, pending, completed."
            }),

        search: optionalText
            .max(150)
            .messages({
                "string.max": "Search cannot exceed 150 characters."
            }),

        page: Joi.number()
            .integer()
            .min(1)
            .default(1)
            .messages({
                "number.base": "Page must be a number.",
                "number.integer": "Page must be an integer.",
                "number.min": "Page must be at least 1."
            }),

        limit: Joi.number()
            .integer()
            .min(1)
            .max(100)
            .default(10)
            .messages({
                "number.base": "Limit must be a number.",
                "number.integer": "Limit must be an integer.",
                "number.min": "Limit must be at least 1.",
                "number.max": "Limit cannot exceed 100."
            })
    })
        .and("start_date", "end_date")
        .messages({
            "object.and":
                "Start date and end date must both be provided together."
        })
};