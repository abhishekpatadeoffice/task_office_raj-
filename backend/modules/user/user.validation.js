import Joi from "joi";
import { phoneNumberField } from "../../util/phoneValidation.js";

const optionalText = (field, max) => Joi.string().trim().max(max).allow(null, "").messages({
  "string.base": `${field} must be text`,
  "string.max": `${field} must not exceed ${max} characters`
});

const requiredId = (field) => Joi.number().integer().positive().required().messages({
  "any.required": `${field} is required`,
  "number.base": `${field} must be a number`,
  "number.integer": `${field} must be an integer`,
  "number.positive": `${field} must be greater than zero`
});

const optionalId = (field) => Joi.number().integer().positive().allow(null).messages({
  "number.base": `${field} must be a number`,
  "number.integer": `${field} must be an integer`,
  "number.positive": `${field} must be greater than zero`
});

const skillsetId = Joi.number().integer().positive().messages({
  "number.base": "Each skillset id must be a number",
  "number.integer": "Each skillset id must be an integer",
  "number.positive": "Each skillset id must be greater than zero"
});

const userFields = {
  
  first_name: optionalText("First name", 100),
  middle_name: optionalText("Middle name", 100),
  last_name: optionalText("Last name", 100),
  email: Joi.string().trim().email().max(255).required().messages({
    "any.required": "Email is required",
    "string.empty": "Email cannot be empty",
    "string.base": "Email must be text",
    "string.email": "Please provide a valid email address",
    "string.max": "Email must not exceed 255 characters"
  }),
  phone_number: phoneNumberField("Phone number"),
  whatsapp_number: phoneNumberField("WhatsApp number"),
  employment_type: optionalText("Employment type", 100),
  user_name: Joi.string().trim().min(3).max(100).required().messages({
    "any.required": "User name is required",
    "string.empty": "User name cannot be empty",
    "string.base": "User name must be text",
    "string.min": "User name must contain at least 3 characters",
    "string.max": "User name must not exceed 100 characters"
  }),
  title: optionalText("Title", 100),
  joining_date: Joi.date().iso().allow(null).messages({
    "date.base": "Joining date must be a valid date",
    "date.format": "Joining date must use ISO date format"
  }),
  current_address: Joi.string().trim().allow(null, "").messages({
    "string.base": "Current address must be text"
  }),
  permanent_address: Joi.string().trim().allow(null, "").messages({
    "string.base": "Permanent address must be text"
  }),
  role_id: requiredId("Role id"),
  department_id: requiredId("Department id"),
  reporting_to: optionalId("Reporting user id"),
  skillsets: Joi.array().items(skillsetId).unique().default([]).messages({
    "array.base": "Skillsets must be an array",
    "array.unique": "Skillsets must not contain duplicate ids",
    "array.includes": "Skillsets contain an invalid id"
  })
};

export default {
  sendForgotPasswordOtp: Joi.object({
    email: Joi.string().trim().email().max(255).required().messages({
      "any.required": "Email is required",
      "string.empty": "Email cannot be empty",
      "string.base": "Email must be text",
      "string.email": "Please provide a valid email address",
      "string.max": "Email must not exceed 255 characters"
    })
  }),

  verifyForgotPasswordOtp: Joi.object({
    email: Joi.string().trim().email().max(255).required().messages({
      "any.required": "Email is required",
      "string.empty": "Email cannot be empty",
      "string.base": "Email must be text",
      "string.email": "Please provide a valid email address",
      "string.max": "Email must not exceed 255 characters"
    }),
    otp: Joi.string().trim().pattern(/^\d{6}$/).required().messages({
      "any.required": "OTP is required",
      "string.empty": "OTP cannot be empty",
      "string.base": "OTP must be text",
      "string.pattern.base": "OTP must be a 6 digit number"
    })
  }),

  resetForgotPassword: Joi.object({
    email: Joi.string().trim().email().max(255).required().messages({
      "any.required": "Email is required",
      "string.empty": "Email cannot be empty",
      "string.base": "Email must be text",
      "string.email": "Please provide a valid email address",
      "string.max": "Email must not exceed 255 characters"
    }),
    new_password: Joi.string().min(8).max(128).required().messages({
      "any.required": "New password is required",
      "string.empty": "New password cannot be empty",
      "string.base": "New password must be text",
      "string.min": "New password must contain at least 8 characters",
      "string.max": "New password must not exceed 128 characters"
    }),
    confirm_password: Joi.string().valid(Joi.ref("new_password")).required().messages({
      "any.required": "Confirm password is required",
      "any.only": "Confirm password must match new password",
      "string.empty": "Confirm password cannot be empty",
      "string.base": "Confirm password must be text"
    })
  }),

  createUser: Joi.object({
    ...userFields,
    password: Joi.string().min(8).max(128).required().messages({
      "any.required": "Password is required",
      "string.empty": "Password cannot be empty",
      "string.base": "Password must be text",
      "string.min": "Password must contain at least 8 characters",
      "string.max": "Password must not exceed 128 characters"
    })
  }),

  updateUser: Joi.object({
    id: requiredId("User id"),
    ...userFields
  }),

  getAllUsers: Joi.object({
    search: optionalText("Search", 255),
    page: Joi.number().integer().positive().default(1).messages({
      "number.base": "Page must be a number",
      "number.integer": "Page must be an integer",
      "number.positive": "Page must be greater than zero"
    }),
    limit: Joi.number().integer().positive().max(100).default(10).messages({
      "number.base": "Limit must be a number",
      "number.integer": "Limit must be an integer",
      "number.positive": "Limit must be greater than zero",
      "number.max": "Limit must not exceed 100"
    })
  }),

  getUserDetailsById: Joi.object({
    id: requiredId("User id")
  }),

  login: Joi.object({
    user_name: Joi.string().trim().min(3).max(100).required().messages({
      "any.required": "User name is required",
      "string.empty": "User name cannot be empty",
      "string.base": "User name must be text",
      "string.min": "User name must contain at least 3 characters",
      "string.max": "User name must not exceed 100 characters"
    }),
    password: Joi.string().min(1).max(128).required().messages({
      "any.required": "Password is required",
      "string.empty": "Password cannot be empty",
      "string.base": "Password must be text",
      "string.max": "Password must not exceed 128 characters"
    })
  }),

  logout: Joi.object({
    allDevices: Joi.boolean().default(false).messages({
      "boolean.base": "All devices must be true or false"
    })
  })
};
