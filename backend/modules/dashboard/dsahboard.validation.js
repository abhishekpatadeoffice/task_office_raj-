import Joi from "joi";

const optionalDate = (field) => Joi.date().iso().messages({
    "date.base": `${field} must be a valid date`,
    "date.format": `${field} must use ISO date format`
});

const optionalMonth = Joi.number().integer().min(1).max(12).messages({
    "number.base": "Upcoming month must be a number",
    "number.integer": "Upcoming month must be an integer",
    "number.min": "Upcoming month must be between 1 and 12",
    "number.max": "Upcoming month must be between 1 and 12"
});

const optionalYear = Joi.number().integer().min(2000).max(2100).messages({
    "number.base": "Upcoming year must be a number",
    "number.integer": "Upcoming year must be an integer",
    "number.min": "Upcoming year must be valid",
    "number.max": "Upcoming year must be valid"
});

export default {
    getDashboardData: Joi.object({
        fy_start: optionalDate("Financial year start"),
        fy_end: optionalDate("Financial year end"),
        upcoming_month: optionalMonth,
        upcoming_year: optionalYear
    }),

    getMDDashboard: Joi.object({
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        upcoming_days: Joi.number().integer().min(1).max(365).default(30).messages({
            "number.base": "Upcoming days must be a number",
            "number.integer": "Upcoming days must be an integer",
            "number.min": "Upcoming days must be at least 1",
            "number.max": "Upcoming days must be at most 365"
        }),
        event_status: Joi.string().valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled").messages({
            "any.only": "Event status must be one of In Progress, Confirmed, Completed, Closed, Cancelled"
        }),
        department_id: Joi.number().integer().positive().messages({
            "number.base": "Department id must be a number"
        }),
        customer_id: Joi.number().integer().positive().messages({
            "number.base": "Customer id must be a number"
        }),
        city: Joi.string().trim().messages({
            "string.base": "City must be text"
        })
    }),

    getHRDashboard: Joi.object({
        as_of_date: optionalDate("As of date"),
        window_days: Joi.number().integer().min(1).max(365).default(30).messages({
            "number.base": "Window days must be a number",
            "number.integer": "Window days must be an integer",
            "number.min": "Window days must be at least 1",
            "number.max": "Window days must be at most 365"
        }),
        department_id: Joi.number().integer().positive().messages({
            "number.base": "Department id must be a number"
        }),
        event_status: Joi.string().valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled").messages({
            "any.only": "Event status must be one of In Progress, Confirmed, Completed, Closed, Cancelled"
        }),
        city: Joi.string().trim().messages({
            "string.base": "City must be text"
        }),
        event_id: Joi.number().integer().positive().messages({
            "number.base": "Event id must be a number"
        })
    }),

    getAccountsDashboard: Joi.object({
        as_of_date: optionalDate("As of date"),
        event_status: Joi.string().valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled").messages({
            "any.only": "Event status must be one of In Progress, Confirmed, Completed, Closed, Cancelled"
        }),
        customer_id: Joi.number().integer().positive().messages({
            "number.base": "Customer id must be a number"
        }),
        city: Joi.string().trim().messages({
            "string.base": "City must be text"
        }),
        event_id: Joi.number().integer().positive().messages({
            "number.base": "Event id must be a number"
        })
    }),

    getSalesDashboard: Joi.object({
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        new_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "New days must be a number"
        }),
        upcoming_days: Joi.number().integer().min(1).max(365).default(14).messages({
            "number.base": "Upcoming days must be a number"
        }),
        event_status: Joi.string().valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled").messages({
            "any.only": "Event status must be one of In Progress, Confirmed, Completed, Closed, Cancelled"
        }),
        customer_id: Joi.number().integer().positive().messages({
            "number.base": "Customer id must be a number"
        }),
        city: Joi.string().trim().messages({
            "string.base": "City must be text"
        }),
        source: Joi.string().valid("Instagram", "Website", "Reference","WhatsApp", "Call", "Other").messages({
            "any.only": "Source must be one of Instagram, Website, Reference, WhatsApp, Call, Other"
        }),
        assigned_to: Joi.number().integer().positive().messages({
            "number.base": "Assigned to must be a number"
        }),
        priority: Joi.string().trim().messages({
            "string.base": "Priority must be text"
        })
    }),

    getStoreDashboard: Joi.object({
        as_of_date: optionalDate("As of date"),
        window_days: Joi.number().integer().min(1).max(365).default(14).messages({
            "number.base": "Window days must be a number"
        }),
        category: Joi.string().trim().messages({
            "string.base": "Category must be text"
        }),
        ownership_type: Joi.string().valid("Owned", "Rental").messages({
            "any.only": "Ownership type must be Owned or Rental"
        }),
        equipment_id: Joi.number().integer().positive().messages({
            "number.base": "Equipment id must be a number"
        })
    }),

    getEditingDashboard: Joi.object({
        as_of_date: optionalDate("As of date"),
        new_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "New days must be a number"
        }),
        editor_id: Joi.number().integer().positive().messages({
            "number.base": "Editor id must be a number"
        }),
        event_id: Joi.number().integer().positive().messages({
            "number.base": "Event id must be a number"
        })
    }),

    getSocialMediaDashboard: Joi.object({
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        upcoming_days: Joi.number().integer().min(1).max(365).default(30).messages({
            "number.base": "Upcoming days must be a number"
        }),
        source: Joi.string().valid("Instagram", "Website", "Reference").messages({
            "any.only": "Source must be one of Instagram, Website, Reference"
        })
    }),

    getAppUsageDashboard: Joi.object({
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        platform: Joi.string().valid("Web", "Android", "iOS", "Unknown").messages({
            "any.only": "Platform must be one of Web, Android, iOS, Unknown"
        }),
        user_id: Joi.number().integer().positive().messages({
            "number.base": "User id must be a number"
        }),
        session_validity_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "Session validity days must be a number"
        })
    }),

    getActiveSessions: Joi.object({
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        platform: Joi.string().valid("Web", "Android", "iOS", "Unknown").messages({
            "any.only": "Platform must be one of Web, Android, iOS, Unknown"
        }),
        user_id: Joi.number().integer().positive().messages({
            "number.base": "User id must be a number"
        }),
        session_validity_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "Session validity days must be a number"
        })
    }),

    getUserUsageDetail: Joi.object({
        user_id: Joi.number().integer().positive().required().messages({
            "number.base": "User id must be a number",
            "any.required": "User id is required"
        }),
        date_from: optionalDate("Date range start"),
        date_to: optionalDate("Date range end"),
        session_validity_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "Session validity days must be a number"
        })
    }),

    getOfficeAssistantDashboard: Joi.object({
        as_of_date: optionalDate("As of date"),
        window_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "Window days must be a number"
        }),
        department_id: Joi.number().integer().positive().messages({
            "number.base": "Department id must be a number"
        }),
        city: Joi.string().trim().messages({
            "string.base": "City must be text"
        }),
        completed_days: Joi.number().integer().min(1).max(90).default(7).messages({
            "number.base": "Completed days must be a number"
        })
    })
};
