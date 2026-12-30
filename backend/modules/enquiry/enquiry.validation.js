import Joi from "joi";
import { phoneNumberField } from "../../util/phoneValidation.js";

const id = Joi.number()
    .integer()
    .positive()
    .messages({
        "number.base": "{{#label}} must be a number.",
        "number.integer": "{{#label}} must be an integer.",
        "number.positive": "{{#label}} must be a positive number."
    });

const optionalText = Joi.string()
    .trim()
    .allow(null, "");

const statuses = [
    "New",
    "Contacted",
    "In Discussion",
    "Quotation Sent",
    "Negotiation",
    "Confirmed",
    "Completed",
    "Closed",
    "Rejected",
    ""
];

export default {
    createEnquiry: Joi.object({

        customer_name: Joi.string()
            .trim()
            .min(2)
            .max(150)
            .required()
            .messages({
                "string.base": "Customer name must be a string.",
                "string.empty": "Customer name is required.",
                "string.min": "Customer name must be at least 2 characters long.",
                "string.max": "Customer name cannot exceed 150 characters.",
                "any.required": "Customer name is required."
            }),

        phone_number: phoneNumberField("Phone number"),

        whatsapp_number: phoneNumberField("WhatsApp number"),

        email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Email must be a string.",
                "string.email": "Please enter a valid email address."
            }),

        address: optionalText.messages({
            "string.base": "Address must be a string."
        }),

        preferred_contact_mode: optionalText
            .max(100)
            .messages({
                "string.base": "Preferred contact mode must be a string.",
                "string.max":
                    "Preferred contact mode cannot exceed 100 characters."
            }),

        category: optionalText
            .max(100)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 100 characters."
            }),

        occasion: optionalText
            .max(150)
            .messages({
                "string.base": "Occasion must be a string.",
                "string.max": "Occasion cannot exceed 150 characters."
            }),

        event_type: optionalText
            .max(150)
            .messages({
                "string.base": "Event type must be a string.",
                "string.max": "Event type cannot exceed 150 characters."
            }),

        source: optionalText
            .max(100)
            .messages({
                "string.base": "Source must be a string.",
                "string.max": "Source cannot exceed 100 characters."
            }),

        source_email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Source email must be a string.",
                "string.email": "Please enter a valid source email address."
            }),

        source_mobileno: phoneNumberField("Source mobile number"),

        entity: optionalText
            .max(100)
            .messages({
                "string.base": "Entity must be a string.",
                "string.max": "Entity cannot exceed 100 characters."
            }),

        reference_name: optionalText
            .max(150)
            .messages({
                "string.base": "Reference name must be a string.",
                "string.max": "Reference name cannot exceed 150 characters."
            }),

        budget_range: optionalText
            .max(100)
            .messages({
                "string.base": "Budget range must be a string.",
                "string.max": "Budget range cannot exceed 100 characters."
            }),

        priority: optionalText
            .max(100)
            .messages({
                "string.base": "Priority must be a string.",
                "string.max": "Priority cannot exceed 100 characters."
            }),

        assigned_to: id
            .allow(null)
            .messages({
                "number.base": "Assigned user ID must be a number.",
                "number.integer": "Assigned user ID must be an integer.",
                "number.positive": "Assigned user ID must be a positive number."
            }),

        enquiry_status: Joi.string()
            .valid(...statuses)
            .default("New")
            .messages({
                "string.base": "Enquiry status must be a string.",
                "any.only": `Enquiry status must be one of: ${statuses
                    .filter(Boolean)
                    .join(", ")}.`
            }),

        events: Joi.array()
            .items(
                Joi.object({
                    occasion: optionalText
                        .max(150)
                        .messages({
                            "string.base": "Occasion must be a string.",
                            "string.max": "Occasion cannot exceed 150 characters."
                        }),

                    event_type: optionalText
                        .max(150)
                        .messages({
                            "string.base": "Event type must be a string.",
                            "string.max": "Event type cannot exceed 150 characters."
                        }),

                    dates: Joi.array()
                        .items(
                            Joi.object({
                                enquiry_event_date_id: id
                                    .allow(null)
                                    .messages({
                                        "number.base":
                                            "Enquiry event date ID must be a number.",
                                        "number.integer":
                                            "Enquiry event date ID must be an integer.",
                                        "number.positive":
                                            "Enquiry event date ID must be a positive number."
                                    }),

                                id: id
                                    .allow(null)
                                    .messages({
                                        "number.base": "Event date ID must be a number.",
                                        "number.integer": "Event date ID must be an integer.",
                                        "number.positive":
                                            "Event date ID must be a positive number."
                                    }),

                                tentative_date: Joi.date()
                                    .iso()
                                    .allow(null, "")
                                    .messages({
                                        "date.base": "Tentative date must be a valid date.",
                                        "date.format":
                                            "Tentative date must be in ISO format (YYYY-MM-DD)."
                                    }),

                                shift: optionalText
                                    .max(100)
                                    .messages({
                                        "string.base": "Shift must be a string.",
                                        "string.max": "Shift cannot exceed 100 characters."
                                    }),

                                venue: optionalText
                                    .max(200)
                                    .messages({
                                        "string.base": "Venue must be a string.",
                                        "string.max": "Venue cannot exceed 200 characters."
                                    }),

                                city: optionalText
                                    .max(100)
                                    .messages({
                                        "string.base": "City must be a string.",
                                        "string.max": "City cannot exceed 100 characters."
                                    }),

                                start_time: optionalText.messages({
                                    "string.base": "Start time must be a string."
                                }),

                                end_time: optionalText.messages({
                                    "string.base": "End time must be a string."
                                }),

                                dress_code: optionalText
                                    .max(100)
                                    .messages({
                                        "string.base": "Dress code must be a string.",
                                        "string.max":
                                            "Dress code cannot exceed 100 characters."
                                    })
                            })
                        )
                        .default([])
                        .messages({
                            "array.base": "Event dates must be an array."
                        })
                })
            )
            .default([])
            .messages({
                "array.base": "Events must be an array."
            }),

        dates: Joi.array()
            .items(Joi.object().unknown(true))
            .default([])
            .messages({
                "array.base": "Dates must be an array."
            }),

        deliverables: Joi.array()
            .items(
                Joi.alternatives()
                    .try(
                        Joi.string().trim(),
                        Joi.object()
                    )
                    .messages({
                        "alternatives.types":
                            "Each deliverable must be either a string or an object."
                    })
            )
            .default([])
            .messages({
                "array.base": "Deliverables must be an array."
            }),

        payment_terms: Joi.array()
            .items(
                Joi.object({
                    payment_milestone_id: id
                        .allow(null)
                        .messages({
                            "number.base": "Payment milestone ID must be a number.",
                            "number.integer":
                                "Payment milestone ID must be an integer.",
                            "number.positive":
                                "Payment milestone ID must be a positive number."
                        }),

                    id: id
                        .allow(null)
                        .messages({
                            "number.base": "Payment term ID must be a number.",
                            "number.integer": "Payment term ID must be an integer.",
                            "number.positive":
                                "Payment term ID must be a positive number."
                        }),

                    percentage: Joi.number()
                        .precision(2)
                        .min(0)
                        .max(100)
                        .allow(null)
                        .messages({
                            "number.base": "Payment percentage must be a number.",
                            "number.min": "Payment percentage cannot be less than 0.",
                            "number.max": "Payment percentage cannot exceed 100.",
                            "number.precision":
                                "Payment percentage can have a maximum of 2 decimal places."
                        }),

                    description: optionalText.messages({
                        "string.base": "Payment description must be a string."
                    }),

                    tentative_date: Joi.date()
                        .iso()
                        .allow(null, "")
                        .messages({
                            "date.base":
                                "Payment tentative date must be a valid date.",
                            "date.format":
                                "Payment tentative date must be in ISO format (YYYY-MM-DD)."
                        })
                })
            )
            .default([])
            .messages({
                "array.base": "Payment terms must be an array."
            }),

        followups: Joi.array()
            .items(
                Joi.object({
                    enquiry_followup_id: id
                        .allow(null)
                        .messages({
                            "number.base": "Enquiry follow-up ID must be a number.",
                            "number.integer":
                                "Enquiry follow-up ID must be an integer.",
                            "number.positive":
                                "Enquiry follow-up ID must be a positive number."
                        }),

                    id: id
                        .allow(null)
                        .messages({
                            "number.base": "Follow-up ID must be a number.",
                            "number.integer": "Follow-up ID must be an integer.",
                            "number.positive":
                                "Follow-up ID must be a positive number."
                        }),

                    followup_datetime: Joi.date()
                        .iso()
                        .allow(null, "")
                        .messages({
                            "date.base":
                                "Follow-up date and time must be a valid date.",
                            "date.format":
                                "Follow-up date and time must be in ISO format."
                        }),

                    notes: optionalText.messages({
                        "string.base": "Follow-up notes must be a string."
                    })
                })
            )
            .default([])
            .messages({
                "array.base": "Follow-ups must be an array."
            }),

        notes: Joi.array()
            .items(
                Joi.object({
                    enquiry_note_id: id
                        .allow(null)
                        .messages({
                            "number.base": "Enquiry note ID must be a number.",
                            "number.integer":
                                "Enquiry note ID must be an integer.",
                            "number.positive":
                                "Enquiry note ID must be a positive number."
                        }),

                    id: id
                        .allow(null)
                        .messages({
                            "number.base": "Note ID must be a number.",
                            "number.integer": "Note ID must be an integer.",
                            "number.positive": "Note ID must be a positive number."
                        }),

                    note_type: optionalText
                        .max(100)
                        .messages({
                            "string.base": "Note type must be a string.",
                            "string.max": "Note type cannot exceed 100 characters."
                        }),

                    note: optionalText.messages({
                        "string.base": "Note must be a string."
                    })
                })
            )
            .default([])
            .messages({
                "array.base": "Notes must be an array."
            }),

        negotiations: Joi.array()
            .items(
                Joi.object({
                    enquiry_negotiation_id: id
                        .allow(null)
                        .messages({
                            "number.base":
                                "Enquiry negotiation ID must be a number.",
                            "number.integer":
                                "Enquiry negotiation ID must be an integer.",
                            "number.positive":
                                "Enquiry negotiation ID must be a positive number."
                        }),

                    id: id
                        .allow(null)
                        .messages({
                            "number.base": "Negotiation ID must be a number.",
                            "number.integer": "Negotiation ID must be an integer.",
                            "number.positive":
                                "Negotiation ID must be a positive number."
                        }),

                    quoted_amount: Joi.number()
                        .precision(2)
                        .min(0)
                        .allow(null)
                        .messages({
                            "number.base": "Quoted amount must be a number.",
                            "number.min": "Quoted amount cannot be negative.",
                            "number.precision":
                                "Quoted amount can have a maximum of 2 decimal places."
                        }),

                    discount_amount: Joi.number()
                        .precision(2)
                        .min(0)
                        .allow(null)
                        .messages({
                            "number.base": "Discount amount must be a number.",
                            "number.min": "Discount amount cannot be negative.",
                            "number.precision":
                                "Discount amount can have a maximum of 2 decimal places."
                        }),

                    reason: optionalText.messages({
                        "string.base": "Negotiation reason must be a string."
                    }),

                    notes: optionalText.messages({
                        "string.base": "Negotiation notes must be a string."
                    })
                })
            )
            .default([])
            .messages({
                "array.base": "Negotiations must be an array."
            })
    }),

    updateEnquiry: Joi.object({
        client_name: Joi.string()
            .trim()
            .max(150)
            .allow(null, "")
            .messages({
                "string.base": "Client name must be a string.",
                "string.max": "Client name cannot exceed 150 characters."
            }),

        customer_name: Joi.string()
            .trim()
            .min(2)
            .max(150)
            .required()
            .messages({
                "string.base": "Customer name must be a string.",
                "string.empty": "Customer name is required.",
                "string.min": "Customer name must be at least 2 characters long.",
                "string.max": "Customer name cannot exceed 150 characters.",
                "any.required": "Customer name is required."
            }),

        phone_number: phoneNumberField("Phone number"),

        whatsapp_number: phoneNumberField("WhatsApp number"),

        email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Email must be a string.",
                "string.email": "Please enter a valid email address."
            }),

        address: optionalText.messages({
            "string.base": "Address must be a string."
        }),

        preferred_contact_mode: optionalText
            .max(100)
            .messages({
                "string.base": "Preferred contact mode must be a string.",
                "string.max":
                    "Preferred contact mode cannot exceed 100 characters."
            }),

        category: optionalText
            .max(100)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 100 characters."
            }),

        occasion: optionalText
            .max(150)
            .messages({
                "string.base": "Occasion must be a string.",
                "string.max": "Occasion cannot exceed 150 characters."
            }),

        event_type: optionalText
            .max(150)
            .messages({
                "string.base": "Event type must be a string.",
                "string.max": "Event type cannot exceed 150 characters."
            }),

        source: optionalText
            .max(100)
            .messages({
                "string.base": "Source must be a string.",
                "string.max": "Source cannot exceed 100 characters."
            }),

        source_email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Source email must be a string.",
                "string.email": "Please enter a valid source email address."
            }),

        source_mobileno: phoneNumberField("Source mobile number"),

        entity: optionalText
            .max(100)
            .messages({
                "string.base": "Entity must be a string.",
                "string.max": "Entity cannot exceed 100 characters."
            }),

        reference_name: optionalText
            .max(150)
            .messages({
                "string.base": "Reference name must be a string.",
                "string.max": "Reference name cannot exceed 150 characters."
            }),

        budget_range: optionalText
            .max(100)
            .messages({
                "string.base": "Budget range must be a string.",
                "string.max": "Budget range cannot exceed 100 characters."
            }),

        priority: optionalText
            .max(100)
            .messages({
                "string.base": "Priority must be a string.",
                "string.max": "Priority cannot exceed 100 characters."
            }),

        assigned_to: id
            .allow(null)
            .messages({
                "number.base": "Assigned user ID must be a number.",
                "number.integer": "Assigned user ID must be an integer.",
                "number.positive": "Assigned user ID must be a positive number."
            }),

        enquiry_status: Joi.string()
            .valid(...statuses)
            .required()
            .messages({
                "string.base": "Enquiry status must be a string.",
                "string.empty": "Enquiry status is required.",
                "any.required": "Enquiry status is required.",
                "any.only": `Enquiry status must be one of: ${statuses
                    .filter(Boolean)
                    .join(", ")}.`
            }),

        events: Joi.array()
            .items(
                Joi.object({
                    occasion: optionalText
                        .max(150)
                        .messages({
                            "string.base": "Occasion must be a string.",
                            "string.max": "Occasion cannot exceed 150 characters."
                        }),

                    event_type: optionalText
                        .max(150)
                        .messages({
                            "string.base": "Event type must be a string.",
                            "string.max": "Event type cannot exceed 150 characters."
                        }),

                    dates: Joi.array()
                        .items(
                            Joi.object({
                                enquiry_event_date_id: id.allow(null),
                                id: id.allow(null),

                                tentative_date: Joi.date()
                                    .iso()
                                    .allow(null, "")
                                    .messages({
                                        "date.base": "Tentative date must be a valid date.",
                                        "date.format":
                                            "Tentative date must be in ISO format (YYYY-MM-DD)."
                                    }),

                                shift: optionalText.max(100),
                                venue: optionalText.max(200),
                                city: optionalText.max(100),
                                start_time: optionalText,
                                end_time: optionalText,
                                dress_code: optionalText.max(100)
                            })
                        )
                        .default([])
                })
            )
            .default([])
            .messages({
                "array.base": "Events must be an array."
            }),

        dates: Joi.array()
            .items(Joi.object().unknown(true))
            .default([])
            .messages({
                "array.base": "Dates must be an array."
            }),

        deliverables: Joi.array()
            .items(
                Joi.alternatives().try(
                    Joi.string().trim(),
                    Joi.object()
                )
            )
            .default([])
            .messages({
                "array.base": "Deliverables must be an array."
            }),

        payment_terms: Joi.array()
            .items(
                Joi.object({
                    payment_milestone_id: id.allow(null),
                    id: id.allow(null),

                    percentage: Joi.number()
                        .precision(2)
                        .min(0)
                        .max(100)
                        .allow(null)
                        .messages({
                            "number.base": "Payment percentage must be a number.",
                            "number.min": "Payment percentage cannot be less than 0.",
                            "number.max": "Payment percentage cannot exceed 100.",
                            "number.precision":
                                "Payment percentage can have a maximum of 2 decimal places."
                        }),

                    description: optionalText,

                    tentative_date: Joi.date()
                        .iso()
                        .allow(null, "")
                        .messages({
                            "date.base":
                                "Payment tentative date must be a valid date.",
                            "date.format":
                                "Payment tentative date must be in ISO format (YYYY-MM-DD)."
                        })
                })
            )
            .default([])
            .messages({
                "array.base": "Payment terms must be an array."
            }),

        followups: Joi.array()
            .items(
                Joi.object({
                    enquiry_followup_id: id.allow(null),
                    id: id.allow(null),

                    followup_datetime: Joi.date()
                        .iso()
                        .allow(null, "")
                        .messages({
                            "date.base":
                                "Follow-up date and time must be a valid date.",
                            "date.format":
                                "Follow-up date and time must be in ISO format."
                        }),

                    notes: optionalText
                })
            )
            .default([])
            .messages({
                "array.base": "Follow-ups must be an array."
            }),

        notes: Joi.array()
            .items(
                Joi.object({
                    enquiry_note_id: id.allow(null),
                    id: id.allow(null),
                    note_type: optionalText.max(100),
                    note: optionalText
                })
            )
            .default([])
            .messages({
                "array.base": "Notes must be an array."
            }),

        negotiations: Joi.array()
            .items(
                Joi.object({
                    enquiry_negotiation_id: id.allow(null),
                    id: id.allow(null),

                    quoted_amount: Joi.number()
                        .precision(2)
                        .min(0)
                        .allow(null)
                        .messages({
                            "number.base": "Quoted amount must be a number.",
                            "number.min": "Quoted amount cannot be negative.",
                            "number.precision":
                                "Quoted amount can have a maximum of 2 decimal places."
                        }),

                    discount_amount: Joi.number()
                        .precision(2)
                        .min(0)
                        .allow(null)
                        .messages({
                            "number.base": "Discount amount must be a number.",
                            "number.min": "Discount amount cannot be negative.",
                            "number.precision":
                                "Discount amount can have a maximum of 2 decimal places."
                        }),

                    reason: optionalText,
                    notes: optionalText
                })
            )
            .default([])
            .messages({
                "array.base": "Negotiations must be an array."
            })
    }),

    getEnquiryList: Joi.object({
        start_date: Joi.date()
            .iso()
            .allow(null, "")
            .messages({
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .min(Joi.ref("start_date"))
            .allow(null, "")
            .messages({
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD).",
                "date.min":
                    "End date must be greater than or equal to the start date."
            }),

        event_type: optionalText
            .max(150)
            .messages({
                "string.base": "Event type must be a string.",
                "string.max": "Event type cannot exceed 150 characters."
            }),

        category: optionalText
            .max(100)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 100 characters."
            }),

        source: optionalText
            .max(100)
            .messages({
                "string.base": "Source must be a string.",
                "string.max": "Source cannot exceed 100 characters."
            }),

        enquiry_status: Joi.string()
            .valid(...statuses)
            .allow(null)
            .messages({
                "string.base": "Enquiry status must be a string.",
                "any.only": `Enquiry status must be one of: ${statuses
                    .filter(Boolean)
                    .join(", ")}.`
            }),

        search: optionalText
            .max(150)
            .messages({
                "string.base": "Search must be a string.",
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

    downloadEnquiryExcel: Joi.object({
        start_date: Joi.date()
            .iso()
            .required()
            .messages({
                "any.required": "Start date is required.",
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .min(Joi.ref("start_date"))
            .required()
            .messages({
                "any.required": "End date is required.",
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD).",
                "date.min": "End date must be greater than or equal to the start date."
            })
    })
};
