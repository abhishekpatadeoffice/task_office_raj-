import Joi from "joi";

const skillset_id = Joi.number()
  .integer()
  .positive()
  .messages({
    "number.base": "Skillset ID must be a number.",
    "number.integer": "Skillset ID must be an integer.",
    "number.positive": "Skillset ID must be a positive number."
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

const equipment_id = Joi.number()
  .integer()
  .positive()
  .messages({
    "number.base": "Equipment ID must be a number.",
    "number.integer": "Equipment ID must be an integer.",
    "number.positive": "Equipment ID must be a positive number."
  });

export default {
  createSkillset: Joi.object({
    skillset_name: Joi.string()
      .trim()
      .min(2)
      .max(100)
      .required()
      .messages({
        "string.base": "Skillset name must be a string.",
        "string.empty": "Skillset name is required.",
        "string.min": "Skillset name must be at least 2 characters long.",
        "string.max": "Skillset name cannot exceed 100 characters.",
        "any.required": "Skillset name is required."
      }),

    description: Joi.string()
      .trim()
      .allow(null, "")
      .messages({
        "string.base": "Description must be a string."
      }),

    equipment_ids: Joi.array()
      .items(equipment_id)
      .unique()
      .default([])
      .messages({
        "array.base": "Equipment IDs must be an array.",
        "array.unique": "Equipment IDs must be unique."
      })
  }),

  getAllSkillsets: listQuery,
  getSkillsetById: Joi.object({
    skillset_id: skillset_id.required().messages({
      "any.required": "Skillset ID is required."
    })
  }),

  updateSkillset: Joi.object({
    skillset_name: Joi.string()
      .trim()
      .min(2)
      .max(100)
      .required()
      .messages({
        "string.base": "Skillset name must be a string.",
        "string.empty": "Skillset name is required.",
        "string.min": "Skillset name must be at least 2 characters long.",
        "string.max": "Skillset name cannot exceed 100 characters.",
        "any.required": "Skillset name is required."
      }),

    description: Joi.string()
      .trim()
      .allow(null, "")
      .messages({
        "string.base": "Description must be a string."
      }),

    status: Joi.boolean()
      .required()
      .messages({
        "boolean.base": "Status must be either true or false.",
        "any.required": "Status is required."
      }),

    equipment_ids: Joi.array()
      .items(equipment_id)
      .unique()
      .default([])
      .messages({
        "array.base": "Equipment IDs must be an array.",
        "array.unique": "Equipment IDs must be unique."
      })
  })
};