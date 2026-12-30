
import Joi from "joi";
import { phoneNumberField } from "../../util/phoneValidation.js";

const id = Joi.number()
    .integer()
    .positive()
    .messages({
        "number.base": "Equipment ID must be a number.",
        "number.integer": "Equipment ID must be an integer.",
        "number.positive": "Equipment ID must be a positive number."
    });

const optionalText = Joi.string()
    .trim()
    .allow(null, "");

const ownershipType = Joi.string()
    .trim()
    .custom((value, helpers) => {
        const normalized = value.replace(/^["']|["']$/g, "").trim().toLowerCase();
        if (normalized === "rental") return "Rental";
        // The database only allows "Owned" / "Rental". "In House" (still sent by the frontend) is saved as "Owned".
        if (["owned", "own", "in house", "inhouse", "in-house", "in_house"].includes(normalized)) return "Owned";
        return helpers.error("any.only");
    })
    .messages({
        "string.base": "Ownership type must be a string.",
        "any.only": "Ownership type must be either Owned or Rental."
    });

export default {
    downloadInventoryExcel: Joi.object({}),

    createEquipment: Joi.object({
        equipment_name: Joi.string()
            .trim()
            .min(2)
            .max(255)
            .required()
            .messages({
                "string.base": "Equipment name must be a string.",
                "string.empty": "Equipment name is required.",
                "string.min": "Equipment name must be at least 2 characters long.",
                "string.max": "Equipment name cannot exceed 255 characters.",
                "any.required": "Equipment name is required."
            }),

        category: optionalText
            .max(150)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 150 characters."
            }),

        brand: optionalText
            .max(150)
            .messages({
                "string.base": "Brand must be a string.",
                "string.max": "Brand cannot exceed 150 characters."
            }),

        model: optionalText
            .max(150)
            .messages({
                "string.base": "Model must be a string.",
                "string.max": "Model cannot exceed 150 characters."
            }),

        serial_no: optionalText
            .max(255)
            .messages({
                "string.base": "Serial number must be a string.",
                "string.max": "Serial number cannot exceed 255 characters."
            }),

        ownership_type: ownershipType
            .required()
            .messages({
                "any.required": "Ownership type is required."
            }),

        vendor_name: Joi.when("ownership_type", {
            is: "Rental",
            then: Joi.string()
                .trim()
                .max(255)
                .required()
                .messages({
                    "string.base": "Vendor name must be a string.",
                    "string.empty": "Vendor name is required for rental equipment.",
                    "string.max": "Vendor name cannot exceed 255 characters.",
                    "any.required": "Vendor name is required for rental equipment."
                }),
            otherwise: optionalText
                .max(255)
                .messages({
                    "string.base": "Vendor name must be a string.",
                    "string.max": "Vendor name cannot exceed 255 characters."
                })
        }),

        vendor_email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Vendor email must be a string.",
                "string.email": "Please enter a valid vendor email address."
            }),

        vendor_mobileno: phoneNumberField("Vendor mobile number"),

        price_per_day: Joi.number()
            .precision(2)
            .min(0)
            .default(0)
            .messages({
                "number.base": "Per-day price must be a number.",
                "number.min": "Per-day price cannot be negative.",
                "number.precision": "Per-day price can have a maximum of 2 decimal places."
            }),

        total_quantity: Joi.number()
            .integer()
            .min(1)
            .default(1)
            .messages({
                "number.base": "Total quantity must be a number.",
                "number.integer": "Total quantity must be an integer.",
                "number.min": "Total quantity must be at least 1."
            }),

        description: optionalText
            .messages({
                "string.base": "Description must be a string."
            })
    }),

    getEquipmentList: Joi.object({
        search: optionalText
            .max(150)
            .messages({
                "string.base": "Search must be a string.",
                "string.max": "Search cannot exceed 150 characters."
            }),

        category: optionalText
            .max(150)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 150 characters."
            }),

        ownership_type: ownershipType
            .allow(null, ""),

        status: Joi.boolean()
            .messages({
                "boolean.base": "Status must be either true or false."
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

    getEquipmentById: Joi.object({
        equipment_id: id
            .required()
            .messages({
                "any.required": "Equipment ID is required."
            })
    }),

    downloadEquipmentBarcode: Joi.object({
        equipment_id: id
            .required()
            .messages({
                "any.required": "Equipment ID is required."
            })
    }),

    updateEquipment: Joi.object({
        equipment_name: Joi.string()
            .trim()
            .min(2)
            .max(255)
            .messages({
                "string.base": "Equipment name must be a string.",
                "string.empty": "Equipment name cannot be empty.",
                "string.min": "Equipment name must be at least 2 characters long.",
                "string.max": "Equipment name cannot exceed 255 characters."
            }),

        category: optionalText
            .max(150)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 150 characters."
            }),

        brand: optionalText
            .max(150)
            .messages({
                "string.base": "Brand must be a string.",
                "string.max": "Brand cannot exceed 150 characters."
            }),

        model: optionalText
            .max(150)
            .messages({
                "string.base": "Model must be a string.",
                "string.max": "Model cannot exceed 150 characters."
            }),

        serial_no: optionalText
            .max(255)
            .messages({
                "string.base": "Serial number must be a string.",
                "string.max": "Serial number cannot exceed 255 characters."
            }),

        ownership_type: ownershipType,

        vendor_name: Joi.when("ownership_type", {
            is: "Rental",
            then: Joi.string()
                .trim()
                .max(255)
                .required()
                .messages({
                    "string.base": "Vendor name must be a string.",
                    "string.empty": "Vendor name is required for rental equipment.",
                    "string.max": "Vendor name cannot exceed 255 characters.",
                    "any.required": "Vendor name is required for rental equipment."
                }),
            otherwise: optionalText
                .max(255)
                .messages({
                    "string.base": "Vendor name must be a string.",
                    "string.max": "Vendor name cannot exceed 255 characters."
                })
        }),

        vendor_email: Joi.string()
            .trim()
            .email()
            .allow(null, "")
            .messages({
                "string.base": "Vendor email must be a string.",
                "string.email": "Please enter a valid vendor email address."
            }),

        vendor_mobileno: phoneNumberField("Vendor mobile number"),

        price_per_day: Joi.number()
            .precision(2)
            .min(0)
            .messages({
                "number.base": "Per-day price must be a number.",
                "number.min": "Per-day price cannot be negative.",
                "number.precision": "Per-day price can have a maximum of 2 decimal places."
            }),

        total_quantity: Joi.number()
            .integer()
            .min(1)
            .messages({
                "number.base": "Total quantity must be a number.",
                "number.integer": "Total quantity must be an integer.",
                "number.min": "Total quantity must be at least 1."
            }),

        description: optionalText
            .messages({
                "string.base": "Description must be a string."
            }),

        status: Joi.boolean()
            .messages({
                "boolean.base": "Status must be either true or false."
            })
    }),

    getEquipmentInventory: Joi.object({
        search: optionalText
            .max(150)
            .messages({
                "string.base": "Search must be a string.",
                "string.max": "Search cannot exceed 150 characters."
            }),

        category: optionalText
            .max(150)
            .messages({
                "string.base": "Category must be a string.",
                "string.max": "Category cannot exceed 150 characters."
            }),

        ownership_type: ownershipType
            .allow(null, ""),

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

    getEquipmentLifecycle: Joi.object({
        equipment_id: id
            .required()
            .messages({
                "any.required": "Equipment ID is required."
            })
    }),

    getEquipmentDashboard: Joi.object({
        start_date: Joi.date()
            .iso()
            .allow(null)
            .messages({
                "date.base": "Start date must be a valid date.",
                "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
            }),

        end_date: Joi.date()
            .iso()
            .min(Joi.ref("start_date"))
            .allow(null)
            .messages({
                "date.base": "End date must be a valid date.",
                "date.format": "End date must be in ISO format (YYYY-MM-DD).",
                "date.min": "End date must be greater than or equal to the start date."
            })
    })
};
