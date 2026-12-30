import Joi from "joi";

const role_id = Joi.number()
  .integer()
  .positive()
  .messages({
    "number.base": "Role ID must be a number.",
    "number.integer": "Role ID must be an integer.",
    "number.positive": "Role ID must be a positive number."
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
  // Create Role
  createRole: Joi.object({
    role_name: Joi.string()
      .trim()
      .min(2)
      .max(100)
      .required()
      .messages({
        "string.base": "Role name must be a string.",
        "string.empty": "Role name is required.",
        "string.min": "Role name must be at least 2 characters long.",
        "string.max": "Role name cannot exceed 100 characters.",
        "any.required": "Role name is required."
      })
  }),

  getRoleList: listQuery,

  // Get Role By ID
  getRoleById: Joi.object({
    role_id: role_id.required().messages({
      "any.required": "Role ID is required."
    })
  }),

  // Update Role
  updateRole: Joi.object({
    role_name: Joi.string()
      .trim()
      .min(2)
      .max(100)
      .required()
      .messages({
        "string.base": "Role name must be a string.",
        "string.empty": "Role name is required.",
        "string.min": "Role name must be at least 2 characters long.",
        "string.max": "Role name cannot exceed 100 characters.",
        "any.required": "Role name is required."
      }),

    status: Joi.boolean()
      .required()
      .messages({
        "boolean.base": "Status must be either true or false.",
        "any.required": "Status is required."
      })
  })
};
