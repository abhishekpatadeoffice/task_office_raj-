import Joi from "joi";

const department_id = Joi.number()
    .integer()
    .positive()
    .messages({
        "number.base": "Department ID must be a number.",
        "number.integer": "Department ID must be an integer.",
        "number.positive": "Department ID must be a positive number."
    });

const department_head_id = Joi.number()
    .integer()
    .positive()
    .allow(null)
    .messages({
        "number.base": "Department Head ID must be a number.",
        "number.integer": "Department Head ID must be an integer.",
        "number.positive": "Department Head ID must be a positive number."
    });

const listQuery = Joi.object({
    search: Joi.string().trim().max(255).allow(null, "").messages({
        "string.base": "Search must be a string.",
        "string.max": "Search cannot exceed 255 characters."
    }),
    page: Joi.number().integer().positive().default(1).messages({
        "number.base": "Page must be a number.",
        "number.integer": "Page must be an integer.",
        "number.positive": "Page must be a positive number."
    }),
    limit: Joi.number().integer().positive().max(100).default(10).messages({
        "number.base": "Limit must be a number.",
        "number.integer": "Limit must be an integer.",
        "number.positive": "Limit must be a positive number.",
        "number.max": "Limit cannot exceed 100."
    })
});

export default {


    createDepartment: Joi.object({
        department_name: Joi.string()
            .trim()
            .min(2)
            .max(100)
            .required()
            .messages({
                "string.base": "Department name must be a string.",
                "string.empty": "Department name is required.",
                "string.min": "Department name must be at least 2 characters long.",
                "string.max": "Department name cannot exceed 100 characters.",
                "any.required": "Department name is required."
            }),

        department_head_id
    }),

    getDepartmentList: listQuery,

    getDepartmentById: Joi.object({
        department_id: department_id.required().messages({
            "any.required": "Department ID is required."
        })
    }),

    updateDepartment: Joi.object({
        department_name: Joi.string()
            .trim()
            .min(2)
            .max(100)
            .required()
            .messages({
                "string.base": "Department name must be a string.",
                "string.empty": "Department name is required.",
                "string.min": "Department name must be at least 2 characters long.",
                "string.max": "Department name cannot exceed 100 characters.",
                "any.required": "Department name is required."
            }),

        department_head_id,

        status: Joi.boolean()
            .required()
            .messages({
                "boolean.base": "Status must be either true or false.",
                "any.required": "Status is required."
            })
    })
}
