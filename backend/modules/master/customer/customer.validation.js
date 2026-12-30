import Joi from "joi";
import { phoneNumberField } from "../../../util/phoneValidation.js";

const customer_id = Joi.number()
    .integer()
    .positive()
    .messages({
        "number.base": "Customer ID must be a number.",
        "number.integer": "Customer ID must be an integer.",
        "number.positive": "Customer ID must be a positive number."
    });

const optionalText = Joi.string()
    .trim()
    .allow(null, "");

const phoneNumber = (field, required = false) => phoneNumberField(field, { required });

export default {
    createCustomer: Joi.object({
        title: optionalText
            .max(50)
            .messages({
                "string.base": "Title must be a string.",
                "string.max": "Title cannot exceed 50 characters."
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

        company_name: optionalText
            .max(150)
            .messages({
                "string.base": "Company name must be a string.",
                "string.max": "Company name cannot exceed 150 characters."
            }),

        phone_number: phoneNumber("Phone number", true),

        email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.email": "Please enter a valid email address."
            }),

        designation: optionalText
            .max(150)
            .messages({
                "string.base": "Designation must be a string.",
                "string.max": "Designation cannot exceed 150 characters."
            }),

        dob: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "Date of birth must be a valid date.",
                "date.format": "Date of birth must be in ISO format (YYYY-MM-DD)."
            }),

        age: Joi.number()
            .integer()
            .min(0)
            .allow(null)
            .messages({
                "number.base": "Age must be a number.",
                "number.integer": "Age must be an integer.",
                "number.min": "Age cannot be negative."
            }),

        anniversary: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "Anniversary must be a valid date.",
                "date.format": "Anniversary must be in ISO format (YYYY-MM-DD)."
            }),

        ea_contact_name: optionalText
            .max(150)
            .messages({
                "string.base": "EA contact name must be a string.",
                "string.max": "EA contact name cannot exceed 150 characters."
            }),

        ea_contact_phone: phoneNumber("EA contact phone"),

        addresses: Joi.array()
            .items(
                Joi.object({
                    address: optionalText.messages({
                        "string.base": "Address must be a string."
                    }),

                    address_type: optionalText
                        .max(100)
                        .messages({
                            "string.base": "Address type must be a string.",
                            "string.max": "Address type cannot exceed 100 characters."
                        }),

                    city: optionalText
                        .max(100)
                        .messages({
                            "string.base": "City must be a string.",
                            "string.max": "City cannot exceed 100 characters."
                        }),

                    state: optionalText
                        .max(100)
                        .messages({
                            "string.base": "State must be a string.",
                            "string.max": "State cannot exceed 100 characters."
                        }),

                    pincode: optionalText
                        .max(20)
                        .messages({
                            "string.base": "Pincode must be a string.",
                            "string.max": "Pincode cannot exceed 20 characters."
                        })
                })
            )
            .default([]),

        family_details: Joi.array()
            .items(
                Joi.object({
                    name: optionalText
                        .max(150)
                        .messages({
                            "string.base": "Family member name must be a string.",
                            "string.max": "Family member name cannot exceed 150 characters."
                        }),

                    blood_relation: optionalText
                        .max(100)
                        .messages({
                            "string.base": "Blood relation must be a string.",
                            "string.max": "Blood relation cannot exceed 100 characters."
                        }),

                    dob: Joi.date()
                        .iso()
                        .allow(null)
                        .messages({
                            "date.base": "Family member DOB must be a valid date.",
                            "date.format": "Family member DOB must be in ISO format (YYYY-MM-DD)."
                        }),

                    phone_number: phoneNumber("Family phone number")
                })
            )
            .default([])
    }),

    getCustomerList: Joi.object({
        start_date: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD)."
            }),

        location: optionalText
            .max(150)
            .messages({
                "string.base": "Location must be a string.",
                "string.max": "Location cannot exceed 150 characters."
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

    getCustomerById: Joi.object({
        customer_id: customer_id.required().messages({
            "any.required": "Customer ID is required."
        })
    }),

    downloadCustomerExcel: Joi.object({
        start_date: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD)."
            })

    
    }),

    updateCustomer: Joi.object({
        title: optionalText.max(50),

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

        company_name: optionalText.max(150),

        phone_number: phoneNumber("Phone number", true),

        email: Joi.string().trim().email().allow(null, "").messages({
            "string.email": "Please enter a valid email address."
        }),

        designation: optionalText.max(150),
        dob: Joi.date().iso().allow(null),
        age: Joi.number().integer().min(0).allow(null),
        anniversary: Joi.date().iso().allow(null),
        ea_contact_name: optionalText.max(150),
        ea_contact_phone: phoneNumber("EA contact phone"),

        addresses: Joi.array().items(
            Joi.object({
                address: optionalText,
                address_type: optionalText.max(100),
                city: optionalText.max(100),
                state: optionalText.max(100),
                pincode: optionalText.max(20)
            })
        ).default([]),

        family_details: Joi.array().items(
            Joi.object({
                name: optionalText.max(150),
                blood_relation: optionalText.max(100),
                dob: Joi.date().iso().allow(null),
                phone_number: phoneNumber("Family phone number")
            })
        ).default([])
    })
};
