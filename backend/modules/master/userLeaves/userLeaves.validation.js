import Joi from "joi";

const id = Joi.number()
  .integer()
  .positive()
  .messages({
    "number.base": "{{#label}} must be a number.",
    "number.integer": "{{#label}} must be an integer.",
    "number.positive": "{{#label}} must be a positive number."
  });

const leaveStatus = Joi.string()
  .valid("Requested", "Approved", "Rejected")
  .messages({
    "string.base": "Leave status must be a string.",
    "any.only": "Leave status must be one of: Requested, Approved, Rejected."
  });

const leavePayload = {
  user_id: id
    .required()
    .messages({
      "any.required": "User ID is required."
    }),

  leave_type: Joi.string()
    .trim()
    .max(100)
    .allow(null, "")
    .messages({
      "string.base": "Leave type must be a string.",
      "string.max": "Leave type cannot exceed 100 characters."
    }),

  start_date: Joi.date()
    .iso()
    .required()
    .messages({
      "date.base": "Start date must be a valid date.",
      "date.format": "Start date must be in ISO format (YYYY-MM-DD).",
      "any.required": "Start date is required."
    }),

  end_date: Joi.date()
    .iso()
    .min(Joi.ref("start_date"))
    .required()
    .messages({
      "date.base": "End date must be a valid date.",
      "date.format": "End date must be in ISO format (YYYY-MM-DD).",
      "date.min": "End date must be greater than or equal to start date.",
      "any.required": "End date is required."
    }),

  leave_status: leaveStatus
    .default("Requested"),

  reason: Joi.string()
    .trim()
    .allow(null, "")
    .messages({
      "string.base": "Reason must be a string."
    })
};

export default {
  createUserLeaves: Joi.object(leavePayload),

  getAllLeaves: Joi.object({
    user_id: id
      .allow(null)
      .messages({
        "number.base": "User ID must be a number.",
        "number.integer": "User ID must be an integer.",
        "number.positive": "User ID must be a positive number."
      }),

    leave_status: leaveStatus
      .allow(null, ""),

    search: Joi.string()
      .trim()
      .max(255)
      .allow(null, "")
      .messages({
        "string.base": "Search must be a string.",
        "string.max": "Search cannot exceed 255 characters."
      }),

    page: Joi.number()
      .integer()
      .positive()
      .default(1)
      .messages({
        "number.base": "Page must be a number.",
        "number.integer": "Page must be an integer.",
        "number.positive": "Page must be a positive number."
      }),

    limit: Joi.number()
      .integer()
      .positive()
      .max(100)
      .default(10)
      .messages({
        "number.base": "Limit must be a number.",
        "number.integer": "Limit must be an integer.",
        "number.positive": "Limit must be a positive number.",
        "number.max": "Limit cannot exceed 100."
      })
  }),

  getLeaveDetailsById: Joi.object({
    user_leave_id: id
      .required()
      .messages({
        "any.required": "User leave ID is required."
      })
  }),

  updateUserLeaves: Joi.object({
    user_leave_id: id
      .required()
      .messages({
        "any.required": "User leave ID is required."
      }),

    ...leavePayload,

    
  })
};
