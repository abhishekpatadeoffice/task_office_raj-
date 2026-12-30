import Joi from "joi";

export const E164_REGEX = /^\+[1-9]\d{7,14}$/;

export const phoneNumberField = (field, { required = false } = {}) => {
    const schema = Joi.string()
        .trim()
        .custom((value, helpers) => {
            if (value === null || value === undefined || value === "") {
                return required ? helpers.error("any.required") : value;
            }

            const normalized = String(value).replace(/[\s-]/g, "");
            if (!E164_REGEX.test(normalized)) return helpers.error("string.pattern.base");
            return normalized;
        })
        .messages({
            "string.base": `${field} must be text.`,
            "string.pattern.base": `${field} must include the country code in international format, e.g. +919876543210.`,
            "any.required": `${field} is required.`
        });

    return required ? schema.required() : schema.allow(null, "");
};
