import Joi from "joi";
import { phoneNumberField } from "../../util/phoneValidation.js";

// -------------------- EVENT VALIDATION --------------------


// -------------------- COMMON VALIDATORS --------------------

const id = Joi.number()
  .integer()
  .positive()
  .messages({
    "number.base": "{{#label}} must be a number.",
    "number.integer": "{{#label}} must be an integer.",
    "number.positive": "{{#label}} must be greater than 0."
  });

const optionalText = Joi.string()
  .trim()
  .allow(null, "")
  .messages({
    "string.base": "{{#label}} must be text."
  });

const CATEGORIES = ["Corporate", "BTS", "Lens Poetry", "Weddings", "Interior Exterior", "Others"];

const EVENT_TYPES = [
  "Wedding Events", "Pre-Wedding Shoots", "Engagement Ceremonies", "Reception", "Corporate Events",
  "Birthday Celebrations", "Baby Showers", "Haldi & Mehendi Ceremonies", "Sangeet & Cocktail Events",
  "Award Functions", "Fashion & Portfolio Shoots", "Product & Brand Events", "School & College Events",
  "Social & Cultural Events", "Destination Weddings", "Naming Ceremony", "Anniversaries", "Bhumi Pujan",
  "Project Handover / Possession Event", "Corporate - Annual Day/ Foundation Day", "Drone Shoot", "BTS Shoot",
  "Tila/Roka", "Diwali Party/Laxmi Pujan", "Relgious / Festive Events", "Matrimonial Shoot", "Maternity Shoot",
  "Baby/Kids Photoshoot", "Family Photoshoot", "Interior Exterior Shoot", "Exhibitions", "Shok Sabha",
  "House Warming", "Puja", "Dandiya", "CP Meet", "Get-Together", "Inaugurations"
];

const category = Joi.string()
  .valid(...CATEGORIES)
  .messages({
    "string.base": "Category must be a string.",
    "any.only": `Category must be one of: ${CATEGORIES.join(", ")}.`
  });

const eventType = Joi.string()
  .valid(...EVENT_TYPES)
  .messages({
    "string.base": "Event type must be a string.",
    "any.only": `Event type must be one of: ${EVENT_TYPES.join(", ")}.`
  });

const source = Joi.string()
  .valid("Instagram", "Website", "Reference","WhatsApp", "Call", "Other")
  .allow(null, "")
  .messages({
    "string.base": "Source must be a string.",
    "any.only":
      "Source must be one of: Instagram, Website, Reference, WhatsApp, Call, Other"
  });

const eventStatus = Joi.string()
  .valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled", "Upcoming")
  .messages({
    "string.base": "Event status must be a string.",
    "any.only":
      "Event status must be one of: In Progress, Confirmed, Completed, Closed, Cancelled, Upcoming."
  });

const DELIVERABLE_CATEGORIES = [
  "Google Drive Link", "Face Detection Link", "Edited Photos Link", "Pen- Drive", "HDD",
  "Teaser", "Short Video", "Long Video", "Highlight", "Film", "Reel", "Album", "Frame",
  "Magazine", "Raw Data"
];

const deliverableCategory = Joi.string()
  .valid(...DELIVERABLE_CATEGORIES)
  .allow(null, "")
  .messages({
    "string.base": "Deliverable category must be a string.",
    "any.only": `Deliverable category must be one of: ${DELIVERABLE_CATEGORIES.join(", ")}.`
  });

const deliverableStatus = Joi.string()
  .valid("Pending", "In Progress", "Completed", "Delivered", "Approved")
  .messages({
    "string.base": "Deliverable status must be a string.",
    "any.only":
      "Deliverable status must be one of: Pending, In Progress, Completed, Delivered, Approved."
  });

const durationUnit = Joi.string()
  .valid("Hours", "Days")
  .allow(null, "")
  .messages({
    "string.base": "Duration unit must be a string.",
    "any.only": "Duration unit must be one of: Hours, Days."
  });

const deliverableType = Joi.string()
  .valid("Onsite", "Project")
  .allow(null, "")
  .messages({
    "string.base": "Deliverable type must be a string.",
    "any.only": "Deliverable type must be one of: Onsite, Project."
  });

const dataTransferStageName = Joi.string()
  .valid("SSD", "Client Hard Disk", "Internal Storage")
  .messages({
    "string.base": "Stage name must be a string.",
    "any.only": "Stage name must be one of: SSD, Client Hard Disk, Internal Storage."
  });

const dataTransferStagePayload = Joi.alternatives()
  .try(
    dataTransferStageName,
    Joi.object({
      stage_name: dataTransferStageName
        .required()
        .messages({
          "any.required": "Stage name is required."
        })
    })
  )
  .messages({
    "alternatives.match": "Each stage must be a stage name or an object with stage_name."
  });

const dataTransferStatus = Joi.string()
  .valid("Pending", "In Progress", "Completed", "Rejected")
  .messages({
    "string.base": "Transfer status must be a string.",
    "any.only": "Transfer status must be one of: Pending, In Progress, Completed, Rejected."
  });

// -------------------- SKILLSET VALIDATION --------------------

const skillset = Joi.object({
  skillset_id: id
    .required()
    .messages({
      "any.required": "Skillset ID is required."
    }),

  required_count: Joi.number()
    .integer()
    .min(1)
    .required()
    .messages({
      "number.base": "Required count must be a number.",
      "number.integer": "Required count must be an integer.",
      "number.min": "Required count must be at least 1.",
      "any.required": "Required count is required."
    })
});

// -------------------- EVENT SCHEDULE VALIDATION --------------------

const schedule = Joi.object({
  venue: optionalText
    .max(255)
    .messages({
      "string.max": "Venue cannot exceed 255 characters."
    }),

  city: optionalText
    .max(150)
    .messages({
      "string.max": "City cannot exceed 150 characters."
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
      "string.max": "Shift cannot exceed 100 characters."
    }),

  start_time: optionalText
    .max(20)
    .messages({
      "string.max": "Start time cannot exceed 20 characters."
    }),

  end_time: optionalText
    .max(20)
    .messages({
      "string.max": "End time cannot exceed 20 characters."
    }),

  dress_code: optionalText
    .max(150)
    .messages({
      "string.max": "Dress code cannot exceed 150 characters."
    }),

  skillsets: Joi.array()
    .items(skillset)
    .unique("skillset_id")
    .default([])
    .messages({
      "array.base": "Skillsets must be an array.",
      "array.unique": "Duplicate skillset IDs are not allowed."
    })
});

// -------------------- DELIVERABLE VALIDATION --------------------

const deliverable = Joi.object({
  deliverable_name: Joi.string()
    .trim()
    .min(2)
    .max(255)
    .required()
    .messages({
      "string.base": "Deliverable name must be a string.",
      "string.empty": "Deliverable name is required.",
      "string.min":
        "Deliverable name must be at least 2 characters long.",
      "string.max":
        "Deliverable name cannot exceed 255 characters.",
      "any.required": "Deliverable name is required."
    }),

  duration: Joi.alternatives()
    .try(
      Joi.number()
        .integer()
        .min(0)
        .messages({
          "number.base": "Duration must be a number.",
          "number.integer": "Duration must be an integer.",
          "number.min": "Duration cannot be negative."
        }),

      Joi.string()
        .trim()
        .allow(null, "")
        .messages({
          "string.base": "Duration must be text."
        })
    )
    .messages({
      "alternatives.match":
        "Duration must be either a non-negative integer or text."
    }),

  duration_unit: durationUnit,

  deliverable_type: deliverableType,

  remark: optionalText
    .messages({
      "string.base": "Remark must be text."
    }),

  deliverable_category: deliverableCategory,

  ed_category: deliverableCategory,

  deliverable_status: deliverableStatus
    .default("Pending"),

  sent_to_client_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base":
        "Sent to client date must be a valid date.",
      "date.format":
        "Sent to client date must be in ISO format (YYYY-MM-DD)."
    }),

  client_approval_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base":
        "Client approval date must be a valid date.",
      "date.format":
        "Client approval date must be in ISO format (YYYY-MM-DD)."
    })
});

// -------------------- PAYMENT TERM VALIDATION --------------------

const paymentTerm = Joi.object({
  percentage: Joi.number()
    .precision(2)
    .min(0)
    .max(100)
    .allow(null)
    .messages({
      "number.base": "Payment percentage must be a number.",
      "number.min":
        "Payment percentage cannot be less than 0.",
      "number.max":
        "Payment percentage cannot be greater than 100.",
      "number.precision":
        "Payment percentage can have a maximum of 2 decimal places."
    }),

  description: optionalText
    .max(255)
    .messages({
      "string.max":
        "Payment description cannot exceed 255 characters."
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
});

// -------------------- COMMON EVENT PAYLOAD --------------------

const eventPayload = {
  customer_id: id
    .required()
    .messages({
      "any.required": "Customer ID is required."
    }),

  enquiry_id: id
    .allow(null)
    .messages({
      "number.base": "Enquiry ID must be a number.",
      "number.integer": "Enquiry ID must be an integer.",
      "number.positive":
        "Enquiry ID must be greater than 0."
    }),

  event_name: Joi.string()
    .trim()
    .min(2)
    .max(255)
    .required()
    .messages({
      "string.base": "Event name must be a string.",
      "string.empty": "Event name is required.",
      "string.min":
        "Event name must be at least 2 characters long.",
      "string.max":
        "Event name cannot exceed 255 characters.",
      "any.required": "Event name is required."
    }),

  category: category
    .required()
    .messages({
      "any.required": "Category is required."
    }),

  event_type: eventType
    .required()
    .messages({
      "any.required": "Event type is required."
    }),

  occasion: optionalText
    .max(255)
    .messages({
      "string.max": "Occasion cannot exceed 255 characters."
    }),

  source,

  source_details: optionalText
    .messages({
      "string.base": "Source details must be text."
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

  source_mobilno: optionalText
    .max(20)
    .messages({
      "string.base": "Source mobile number must be a string.",
      "string.max": "Source mobile number cannot exceed 20 characters."
    }),

  event_budget: Joi.alternatives()
    .try(
      Joi.number()
        .min(0)
        .messages({
          "number.base": "Event budget must be a number.",
          "number.min": "Event budget cannot be negative."
        }),

      optionalText
        .max(100)
        .messages({
          "string.max":
            "Event budget cannot exceed 100 characters."
        })
    )
    .allow(null, "")
    .messages({
      "alternatives.match":
        "Event budget must be either a non-negative number or text."
    }),

  event_status: eventStatus
    .default("In Progress"),

  event_schedules: Joi.array()
    .items(schedule)
    .default([])
    .messages({
      "array.base": "Event schedules must be an array."
    }),

  deliverables: Joi.array()
    .items(deliverable)
    .default([])
    .messages({
      "array.base": "Deliverables must be an array."
    }),

  payment_terms: Joi.array()
    .items(paymentTerm)
    .default([])
    .messages({
      "array.base": "Payment terms must be an array."
    })
};

// -------------------- UPDATE SKILLSET VALIDATION --------------------

const updateSkillset = Joi.object({
  event_skillset_id: id
    .allow(null)
    .messages({
      "number.base": "Event skillset ID must be a number.",
      "number.integer": "Event skillset ID must be an integer.",
      "number.positive": "Event skillset ID must be greater than 0."
    }),

  skillset_id: id
    .required()
    .messages({
      "any.required": "Skillset ID is required."
    }),

  required_count: Joi.number()
    .integer()
    .min(1)
    .required()
    .messages({
      "number.base": "Required count must be a number.",
      "number.integer": "Required count must be an integer.",
      "number.min": "Required count must be at least 1.",
      "any.required": "Required count is required."
    })
});

// -------------------- UPDATE SCHEDULE VALIDATION --------------------

const updateSchedule = Joi.object({
  event_schedule_id: id
    .allow(null)
    .messages({
      "number.base": "Event schedule ID must be a number.",
      "number.integer": "Event schedule ID must be an integer.",
      "number.positive": "Event schedule ID must be greater than 0."
    }),

  venue: optionalText
    .max(255)
    .messages({
      "string.max": "Venue cannot exceed 255 characters."
    }),

  city: optionalText
    .max(150)
    .messages({
      "string.max": "City cannot exceed 150 characters."
    }),

  tentative_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Tentative date must be a valid date.",
      "date.format": "Tentative date must be in ISO format (YYYY-MM-DD)."
    }),

  shift: optionalText
    .max(100)
    .messages({
      "string.max": "Shift cannot exceed 100 characters."
    }),

  start_time: optionalText
    .max(20)
    .messages({
      "string.max": "Start time cannot exceed 20 characters."
    }),

  end_time: optionalText
    .max(20)
    .messages({
      "string.max": "End time cannot exceed 20 characters."
    }),

  dress_code: optionalText
    .max(150)
    .messages({
      "string.max": "Dress code cannot exceed 150 characters."
    }),

  skillsets: Joi.array()
    .items(updateSkillset)
    .unique("skillset_id")
    .default([])
    .messages({
      "array.base": "Skillsets must be an array.",
      "array.unique": "Duplicate skillset IDs are not allowed."
    })
});

// -------------------- UPDATE DELIVERABLE VALIDATION --------------------

const updateDeliverable = Joi.object({
  event_deliverable_id: id
    .allow(null)
    .messages({
      "number.base": "Event deliverable ID must be a number.",
      "number.integer": "Event deliverable ID must be an integer.",
      "number.positive": "Event deliverable ID must be greater than 0."
    }),

  deliverable_name: Joi.string()
    .trim()
    .min(2)
    .max(255)
    .required()
    .messages({
      "string.base": "Deliverable name must be a string.",
      "string.empty": "Deliverable name is required.",
      "string.min": "Deliverable name must be at least 2 characters long.",
      "string.max": "Deliverable name cannot exceed 255 characters.",
      "any.required": "Deliverable name is required."
    }),

  duration: Joi.alternatives()
    .try(
      Joi.number()
        .integer()
        .min(0)
        .messages({
          "number.base": "Duration must be a number.",
          "number.integer": "Duration must be an integer.",
          "number.min": "Duration cannot be negative."
        }),

      Joi.string()
        .trim()
        .allow(null, "")
        .messages({
          "string.base": "Duration must be text."
        })
    )
    .messages({
      "alternatives.match":
        "Duration must be either a non-negative integer or text."
    }),

  duration_unit: durationUnit,

  deliverable_type: deliverableType,

  remark: optionalText
    .messages({
      "string.base": "Remark must be text."
    }),

  deliverable_category: deliverableCategory,

  ed_category: deliverableCategory,

  deliverable_status: deliverableStatus
    .default("Pending"),

  sent_to_client_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Sent to client date must be a valid date.",
      "date.format":
        "Sent to client date must be in ISO format (YYYY-MM-DD)."
    }),

  client_approval_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Client approval date must be a valid date.",
      "date.format":
        "Client approval date must be in ISO format (YYYY-MM-DD)."
    })
});

// -------------------- UPDATE PAYMENT TERM VALIDATION --------------------

const updatePaymentTerm = Joi.object({
  payment_milestone_id: id
    .allow(null)
    .messages({
      "number.base": "Payment milestone ID must be a number.",
      "number.integer": "Payment milestone ID must be an integer.",
      "number.positive": "Payment milestone ID must be greater than 0."
    }),

  percentage: Joi.number()
    .precision(2)
    .min(0)
    .max(100)
    .allow(null)
    .messages({
      "number.base": "Payment percentage must be a number.",
      "number.min": "Payment percentage cannot be less than 0.",
      "number.max": "Payment percentage cannot be greater than 100.",
      "number.precision":
        "Payment percentage can have a maximum of 2 decimal places."
    }),

  description: optionalText
    .max(255)
    .messages({
      "string.max": "Payment description cannot exceed 255 characters."
    }),

  tentative_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Payment tentative date must be a valid date.",
      "date.format":
        "Payment tentative date must be in ISO format (YYYY-MM-DD)."
    })
});

const getEventById = Joi.object({
  event_id: id
    .required()
    .messages({
      "any.required": "Event ID is required."
    })
});


// -------------------- CHECKLIST VALIDATION --------------------



const checklistStatus = Joi.string()
  .valid("Pending", "In Progress", "Completed")
  .messages({
    "string.base": "Checklist status must be a string.",
    "any.only":
      "Checklist status must be one of: Pending, In Progress, Completed."
  });

const checklistAttachment = Joi.object({
  file_name: optionalText
    .max(255)
    .messages({
      "string.base": "File name must be a string.",
      "string.max": "File name cannot exceed 255 characters."
    }),

  file_url: Joi.string()
    .trim()
    .max(1000)
    .required()
    .messages({
      "string.base": "File URL must be a string.",
      "string.empty": "File URL is required.",
      "string.max": "File URL cannot exceed 1000 characters.",
      "any.required": "File URL is required."
    })
});

const createChecklistItem = Joi.object({
  item_name: Joi.string()
    .trim()
    .min(2)
    .max(255)
    .required()
    .messages({
      "string.base": "Checklist item name must be a string.",
      "string.empty": "Checklist item name is required.",
      "string.min":
        "Checklist item name must be at least 2 characters long.",
      "string.max":
        "Checklist item name cannot exceed 255 characters.",
      "any.required": "Checklist item name is required."
    }),

  description: optionalText
    .messages({
      "string.base": "Checklist item description must be a string."
    }),

  item_status: checklistStatus
    .default("Pending"),

  attachments: Joi.array()
    .items(checklistAttachment)
    .default([])
    .messages({
      "array.base":
        "Checklist item attachments must be an array."
    })
});

const updateChecklistItem = Joi.object({
  checklist_item_id: id
    .messages({
      "number.base": "Checklist item ID must be a number.",
      "number.integer": "Checklist item ID must be an integer.",
      "number.positive":
        "Checklist item ID must be greater than 0."
    }),

  item_name: Joi.string()
    .trim()
    .min(2)
    .max(255)
    .when("checklist_item_id", {
      is: Joi.exist(),
      then: Joi.optional(),
      otherwise: Joi.required()
    })
    .messages({
      "string.base": "Checklist item name must be a string.",
      "string.empty": "Checklist item name is required.",
      "string.min":
        "Checklist item name must be at least 2 characters long.",
      "string.max":
        "Checklist item name cannot exceed 255 characters.",
      "any.required":
        "Checklist item name is required for a new checklist item."
    }),

  description: optionalText
    .messages({
      "string.base": "Checklist item description must be a string."
    }),

  item_status: checklistStatus,

  status: Joi.boolean()
    .messages({
      "boolean.base": "Checklist item status must be true or false."
    }),

  attachments: Joi.array()
    .items(checklistAttachment)
    .default([])
    .messages({
      "array.base":
        "Checklist item attachments must be an array."
    })
});


// -------------------- EQUIPMENT VALIDATION --------------------

const equipmentAssignment = Joi.object({
  equipment_id: id
    .required()
    .messages({
      "any.required": "Equipment ID is required."
    }),

  qty: Joi.number()
    .integer()
    .min(1)
    .required()
    .messages({
      "number.base": "Quantity must be a number.",
      "number.integer": "Quantity must be an integer.",
      "number.min": "Quantity must be at least 1.",
      "any.required": "Quantity is required."
    }),

  start_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Equipment start date must be a valid date.",
      "date.format": "Equipment start date must be in ISO format (YYYY-MM-DD)."
    }),

  start_time: optionalText
    .max(20)
    .messages({
      "string.base": "Equipment start time must be a string.",
      "string.max": "Equipment start time cannot exceed 20 characters."
    }),

  end_date: Joi.date()
    .iso()
    .allow(null, "")
    .messages({
      "date.base": "Equipment end date must be a valid date.",
      "date.format": "Equipment end date must be in ISO format (YYYY-MM-DD)."
    }),

  end_time: optionalText
    .max(20)
    .messages({
      "string.base": "Equipment end time must be a string.",
      "string.max": "Equipment end time cannot exceed 20 characters."
    })
});

// -------------------- ONSITE VALIDATION --------------------


const geoFields = {
  latitude: Joi.number()
    .min(-90)
    .max(90)
    .allow(null)
    .messages({
      "number.base": "Latitude must be a number.",
      "number.min": "Latitude cannot be less than -90.",
      "number.max": "Latitude cannot be greater than 90."
    }),

  longitude: Joi.number()
    .min(-180)
    .max(180)
    .allow(null)
    .messages({
      "number.base": "Longitude must be a number.",
      "number.min": "Longitude cannot be less than -180.",
      "number.max": "Longitude cannot be greater than 180."
    }),

  geo_location: optionalText
    .max(500)
    .messages({
      "string.base": "Geo location must be a string.",
      "string.max": "Geo location cannot exceed 500 characters."
    })
};

const equipmentPunch = {
  punch_type: Joi.string()
    .valid("Office Check Out", "Site Check In", "Site Check Out", "Office Check In")
    .required()
    .messages({
      "string.base": "Punch type must be a string.",
      "string.empty": "Punch type is required.",
      "any.only": "Punch type must be one of: Office Check Out, Site Check In, Site Check Out, Office Check In.",
      "any.required": "Punch type is required."
    }),

  ...geoFields
};

const onsiteMediaFile = Joi.object({
  file_name: optionalText
    .max(255)
    .messages({
      "string.base": "File name must be a string.",
      "string.max": "File name cannot exceed 255 characters."
    }),

  file_url: Joi.string()
    .trim()
    .max(1000)
    .required()
    .messages({
      "string.base": "File URL must be a string.",
      "string.empty": "File URL is required.",
      "string.max": "File URL cannot exceed 1000 characters.",
      "any.required": "File URL is required."
    })
});
const attendancePayload = Joi.object({
  event_team_assignment_id: id
    .required()
    .messages({
      "any.required": "Event team assignment ID is required."
    }),

  ...geoFields,

  city: optionalText
    .max(150)
    .messages({
      "string.base": "City must be a string.",
      "string.max": "City cannot exceed 150 characters."
    }),

  attendance_date: Joi.date()
    .iso()
    .allow(null)
    .messages({
      "date.base": "Attendance date must be a valid date.",
      "date.format":
        "Attendance date must be in ISO format (YYYY-MM-DD)."
    }),

  attendance_time: optionalText
    .max(20)
    .messages({
      "string.base": "Attendance time must be a string.",
      "string.max": "Attendance time cannot exceed 20 characters."
    }),

  file_url: optionalText
    .max(1000)
    .messages({
      "string.base": "File URL must be a string.",
      "string.max": "File URL cannot exceed 1000 characters."
    }),

  file_name: optionalText
    .max(255)
    .messages({
      "string.base": "File name must be a string.",
      "string.max": "File name cannot exceed 255 characters."
    })
});

const feedbackResponse = Joi.object({
  feedback_question_id: id
    .required()
    .messages({
      "any.required": "Feedback question ID is required."
    }),

    selected_option: Joi.string()
    .trim()
    .max(255)
    .allow(null, "")
    .messages({
      "string.base": "Selected option must be a string.",
      "string.max": "Selected option cannot exceed 255 characters."
    }),

  answer_text: Joi.string()
    .trim()
    .allow(null, "")
    .messages({
      "string.base": "Answer text must be a string."
    })
})
  .custom((value, helpers) => {
    const hasOption = typeof value.selected_option === "string" && value.selected_option.trim() !== "";
    const hasText = typeof value.answer_text === "string" && value.answer_text.trim() !== "";
    if (!hasOption && !hasText) {
      return helpers.error("object.missing");
    }
    return value;
  })
  .messages({
    "object.missing": "Either selected option or answer text is required."
  });


// -------------------- POST PRODUCTION VALIDATION --------------------



const editingAssignmentStatus = Joi.string()
  .valid("Pending", "Assigned", "In Progress", "Completed", "Cancelled")
  .messages({
    "string.base": "Assignment status must be a string.",
    "any.only":
      "Assignment status must be one of: Pending, Assigned, In Progress, Completed, Cancelled."
  });

const editingTaskStatus = Joi.string()
  .valid("Pending", "Assigned", "In Progress", "Completed", "Rejected")
  .messages({
    "string.base": "Task status must be a string.",
    "any.only":
      "Task status must be one of: Pending, Assigned, In Progress, Completed, Rejected."
  });

const editingPriority = Joi.string()
  .valid("Low", "Medium", "High")
  .messages({
    "string.base": "Priority must be a string.",
    "any.only": "Priority must be one of: Low, Medium, High."
  });

const editingTask = Joi.object({
  task_name: optionalText
    .max(255)
    .messages({
      "string.base": "Task name must be a string.",
      "string.max": "Task name cannot exceed 255 characters."
    }),

  editor_id: id
    .allow(null)
    .messages({
      "number.base": "Editor ID must be a number.",
      "number.integer": "Editor ID must be an integer.",
      "number.positive": "Editor ID must be greater than 0."
    }),

  photos_count: Joi.number()
    .integer()
    .min(0)
    .default(0)
    .messages({
      "number.base": "Photos count must be a number.",
      "number.integer": "Photos count must be an integer.",
      "number.min": "Photos count cannot be negative."
    }),

  videos_count: Joi.number()
    .integer()
    .min(0)
    .default(0)
    .messages({
      "number.base": "Videos count must be a number.",
      "number.integer": "Videos count must be an integer.",
      "number.min": "Videos count cannot be negative."
    }),

  priority: editingPriority
    .default("Medium"),

  weekly_deadline: Joi.date()
    .iso()
    .allow(null)
    .messages({
      "date.base": "Weekly deadline must be a valid date.",
      "date.format":
        "Weekly deadline must be in ISO format (YYYY-MM-DD)."
    }),

  deadline_time: Joi.string()
    .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
    .allow(null, "")
    .messages({
      "string.base": "Deadline time must be a valid time.",
      "string.pattern.base": "Deadline time must be in HH:mm or HH:mm:ss format."
    })
});

export default {

  // -------------------- CREATE EVENT VALIDATION --------------------
    deleteEvent: Joi.object({
    event_id: id.required().messages({ "any.required": "Event ID is required." })
  }),


  createEvent: Joi.object(eventPayload),

  // -------------------- GET EVENT LIST VALIDATION --------------------

  getEventList: Joi.object({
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

    category: category
      .allow(null, ""),

    event_status: eventStatus
      .valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled", "Upcoming", "All")
      .allow(null, "")
      .messages({
        "any.only":
          "Event status must be one of: In Progress, Confirmed, Completed, Closed, Cancelled, Upcoming, All."
      }),

    customer_id: id
      .allow(null)
      .messages({
        "number.base": "Customer ID must be a number.",
        "number.integer": "Customer ID must be an integer.",
        "number.positive": "Customer ID must be greater than 0."
      }),

    search: optionalText
      .max(150)
      .messages({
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
        "number.max": "Limit cannot be greater than 100."
      })
  }),

  downloadEventExcel: Joi.object({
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
        "date.min": "End date must be greater than or equal to the start date.",
        "any.required": "End date is required."
      })
  }),

  // -------------------- GET EVENT BY ID VALIDATION --------------------



  getEventFullDetails: getEventById,

  // -------------------- UPLOAD QUOTATION FILE VALIDATION --------------------

  uploadQuotationFile: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    file_name: optionalText
      .max(255)
      .messages({
        "string.max": "File name cannot exceed 255 characters."
      }),

    file_path: optionalText
      .max(1000)
      .messages({
        "string.max": "File path cannot exceed 1000 characters."
      })
  })
    .and("file_name", "file_path")
    .messages({
      "object.and":
        "File name and file path must both be provided together."
    }),

  // -------------------- UPDATE DELIVERABLE DATES VALIDATION --------------------

  updateEventDeliverableDatesForAdmin: Joi.object({
    sent_to_client_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base":
          "Sent to client date must be a valid date.",
        "date.format":
          "Sent to client date must be in ISO format (YYYY-MM-DD)."
      }),

    client_approval_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base":
          "Client approval date must be a valid date.",
        "date.format":
          "Client approval date must be in ISO format (YYYY-MM-DD)."
      }),

    deliverable_status: deliverableStatus
  })
    .or(
      "sent_to_client_date",
      "client_approval_date",
      "deliverable_status"
    )
    .messages({
      "object.missing":
        "At least one field is required to update the deliverable."
    }),

  // -------------------- MONTHLY SCHEDULE VALIDATION --------------------

  getMonthlySchedule: Joi.object({
    month: Joi.number()
      .integer()
      .min(1)
      .max(12)
      .required()
      .messages({
        "number.base": "Month must be a number.",
        "number.integer": "Month must be an integer.",
        "number.min": "Month must be between 1 and 12.",
        "number.max": "Month must be between 1 and 12.",
        "any.required": "Month is required."
      }),

    year: Joi.number()
      .integer()
      .min(2000)
      .max(2100)
      .required()
      .messages({
        "number.base": "Year must be a number.",
        "number.integer": "Year must be an integer.",
        "number.min": "Year must be between 2000 and 2100.",
        "number.max": "Year must be between 2000 and 2100.",
        "any.required": "Year is required."
      }),

    type: Joi.string()
      .valid("all", "event", "enquiry")
      .default("all")
      .messages({
        "string.base": "Type must be a string.",
        "any.only": "Type must be one of: all, event, enquiry."
      })
  }),

  // -------------------- UPDATE EVENT VALIDATION --------------------

  updateEvent: Joi.object({
    customer_id: id
      .required()
      .messages({
        "any.required": "Customer ID is required."
      }),

    enquiry_id: id
      .allow(null)
      .messages({
        "number.base": "Enquiry ID must be a number.",
        "number.integer": "Enquiry ID must be an integer.",
        "number.positive": "Enquiry ID must be greater than 0."
      }),

    event_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .required()
      .messages({
        "string.base": "Event name must be a string.",
        "string.empty": "Event name is required.",
        "string.min": "Event name must be at least 2 characters long.",
        "string.max": "Event name cannot exceed 255 characters.",
        "any.required": "Event name is required."
      }),

    category: category
      .required()
      .messages({
        "any.required": "Category is required."
      }),

    event_type: eventType
      .required()
      .messages({
        "any.required": "Event type is required."
      }),

    occasion: optionalText
      .max(255)
      .messages({
        "string.max": "Occasion cannot exceed 255 characters."
      }),

    source,

    source_details: optionalText
      .messages({
        "string.base": "Source details must be text."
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

    source_mobilno: optionalText
      .max(20)
      .messages({
        "string.base": "Source mobile number must be a string.",
        "string.max": "Source mobile number cannot exceed 20 characters."
      }),

    event_budget: Joi.alternatives()
      .try(
        Joi.number()
          .min(0)
          .messages({
            "number.base": "Event budget must be a number.",
            "number.min": "Event budget cannot be negative."
          }),

        optionalText
          .max(100)
          .messages({
            "string.max": "Event budget cannot exceed 100 characters."
          })
      )
      .allow(null, "")
      .messages({
        "alternatives.match":
          "Event budget must be either a non-negative number or text."
      }),


    event_status: eventStatus
      .required()
      .messages({
        "any.required": "Event status is required."
      }),

    event_schedules: Joi.array()
      .items(updateSchedule)
      .messages({
        "array.base": "Event schedules must be an array."
      }),

    deliverables: Joi.array()
      .items(updateDeliverable)
      .messages({
        "array.base": "Deliverables must be an array."
      }),

    payment_terms: Joi.array()
      .items(updatePaymentTerm)
      .messages({
        "array.base": "Payment terms must be an array."
      })
  }),

  // -------------------- CHECKLIST VALIDATION --------------------


  createChecklist: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    checklist_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .required()
      .messages({
        "string.base": "Checklist name must be a string.",
        "string.empty": "Checklist name is required.",
        "string.min":
          "Checklist name must be at least 2 characters long.",
        "string.max":
          "Checklist name cannot exceed 255 characters.",
        "any.required": "Checklist name is required."
      }),

    description: optionalText
      .messages({
        "string.base": "Checklist description must be a string."
      }),

    is_predefined: Joi.boolean()
      .default(false)
      .messages({
        "boolean.base":
          "Is predefined must be either true or false."
      }),

    checklist_status: checklistStatus
      .default("Pending"),

    attachments: Joi.array()
      .items(checklistAttachment)
      .default([])
      .messages({
        "array.base": "Checklist attachments must be an array."
      }),

    items: Joi.array()
      .items(createChecklistItem)
      .default([])
      .messages({
        "array.base": "Checklist items must be an array."
      })
  }),

  getChecklistByEvent: Joi.object({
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

  getChecklistByID: Joi.object({
    checklist_id: id
      .required()
      .messages({
        "any.required": "Checklist ID is required."
      })
  }),

  updateChecklist: Joi.object({
    checklist_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .messages({
        "string.base": "Checklist name must be a string.",
        "string.empty": "Checklist name cannot be empty.",
        "string.min":
          "Checklist name must be at least 2 characters long.",
        "string.max":
          "Checklist name cannot exceed 255 characters."
      }),

    description: optionalText
      .messages({
        "string.base": "Checklist description must be a string."
      }),

    is_predefined: Joi.boolean()
      .messages({
        "boolean.base":
          "Is predefined must be either true or false."
      }),

    checklist_status: checklistStatus,

    status: Joi.boolean()
      .messages({
        "boolean.base": "Status must be either true or false."
      }),

    attachments: Joi.array()
      .items(checklistAttachment)
      .messages({
        "array.base": "Checklist attachments must be an array."
      }),

    items: Joi.array()
      .items(updateChecklistItem)
      .messages({
        "array.base": "Checklist items must be an array."
      }),

    removed_item_ids: Joi.array()
      .items(id)
      .unique()
      .messages({
        "array.base": "Removed item IDs must be an array.",
        "array.unique":
          "Removed item IDs must not contain duplicate values."
      }),

    removed_attachment_ids: Joi.array()
      .items(id)
      .unique()
      .messages({
        "array.base":
          "Removed attachment IDs must be an array.",
        "array.unique":
          "Removed attachment IDs must not contain duplicate values."
      })
  })
    .min(1)
    .messages({
      "object.min":
        "At least one field is required to update the checklist."
    }),

  getEventsByStageWithKPIs: Joi.object({
    stage_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .required()
      .messages({
        "string.base": "Stage name must be a string.",
        "string.empty": "Stage name is required.",
        "string.min":
          "Stage name must be at least 2 characters long.",
        "string.max":
          "Stage name cannot exceed 255 characters.",
        "any.required": "Stage name is required."
      }),

    start_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "Start date must be a valid date.",
        "date.format":
          "Start date must be in ISO format (YYYY-MM-DD)."
      }),

    end_date: Joi.date()
      .iso()
      .min(Joi.ref("start_date"))
      .allow(null, "")
      .messages({
        "date.base": "End date must be a valid date.",
        "date.format":
          "End date must be in ISO format (YYYY-MM-DD).",
        "date.min":
          "End date must be greater than or equal to the start date."
      }),

    category: category
      .allow(null, ""),

    event_status: eventStatus
      .valid("In Progress", "Confirmed", "Completed", "Closed", "Cancelled", "Upcoming", "All")
      .allow(null, "")
      .messages({
        "any.only":
          "Event status must be one of: In Progress, Confirmed, Completed, Closed, Cancelled, Upcoming, All."
      }),

    customer_id: id
      .allow(null)
      .messages({
        "number.base": "Customer ID must be a number.",
        "number.integer": "Customer ID must be an integer.",
        "number.positive":
          "Customer ID must be greater than 0."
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

  getChecklistEventFullDetails: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  checklistAction: Joi.object({
    checklist_id: id
      .allow(null)
      .messages({
        "number.base": "Checklist ID must be a number.",
        "number.integer": "Checklist ID must be an integer.",
        "number.positive": "Checklist ID must be greater than 0."
      }),

    checklist_item_id: id
      .allow(null)
      .messages({
        "number.base": "Checklist item ID must be a number.",
        "number.integer": "Checklist item ID must be an integer.",
        "number.positive": "Checklist item ID must be greater than 0."
      }),

    item_status: checklistStatus
      .allow(null, "")
  })
    .custom((value, helpers) => {
      if (!value.checklist_id && !value.checklist_item_id) {
        return helpers.message("Checklist ID or checklist item ID is required.");
      }

      if (value.checklist_item_id && !value.item_status) {
        return helpers.message("Item status is required when checklist item ID is provided.");
      }

      if (!value.checklist_item_id && value.item_status) {
        return helpers.message("Checklist item ID is required when item status is provided.");
      }

      return value;
    }),



  // -------------------- TEAM VALIDATION --------------------

  markGroupPhoto: Joi.object({
    event_team_assignment_id: id
      .required()
      .messages({
        "any.required": "Event team assignment ID is required."
      }),

    group_photos: Joi.array()
      .items(onsiteMediaFile)
      .messages({
        "array.base": "Group photos must be an array."
      })
  }),

  getTeamById: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      })
  }),

  getUserAssignedToTeamByTeamId: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      })
  }),

  updateTeamAndAssignUsers: Joi.object({
    team_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .messages({
        "string.base": "Team name must be a string.",
        "string.empty": "Team name cannot be empty.",
        "string.min": "Team name must be at least 2 characters long.",
        "string.max": "Team name cannot exceed 255 characters."
      }),

    departure_time: optionalText
      .max(20)
      .messages({
        "string.base": "Departure time must be a string.",
        "string.max": "Departure time cannot exceed 20 characters."
      }),

    event_time: optionalText
      .max(20)
      .messages({
        "string.base": "Event time must be a string.",
        "string.max": "Event time cannot exceed 20 characters."
      }),

    status: Joi.boolean()
      .messages({
        "boolean.base": "Status must be either true or false."
      }),

    users: Joi.array()
      .items(
        id.messages({
          "number.base": "Each user ID must be a number.",
          "number.integer": "Each user ID must be an integer.",
          "number.positive": "Each user ID must be greater than 0."
        })
      )
      .unique()
      .required()
      .messages({
        "array.base": "Users must be an array.",
        "array.unique": "Duplicate user IDs are not allowed.",
        "any.required": "Users are required."
      })
  })
    .min(1)
    .messages({
      "object.min": "At least one field is required to update the team."
    }),

  getTeamsListByScheduledDates: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      })
  }),

  downloadScheduledTeamDetails: Joi.object({
    event_schedule_id: id
      .allow(null)
      .messages({
        "number.base": "Event schedule ID must be a number.",
        "number.integer": "Event schedule ID must be an integer.",
        "number.positive": "Event schedule ID must be greater than 0."
      }),

    scheduled_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "Scheduled date must be a valid date.",
        "date.format": "Scheduled date must be in ISO format (YYYY-MM-DD)."
      })
  })
    .or("event_schedule_id", "scheduled_date")
    .messages({
      "object.missing": "Event schedule ID or scheduled date is required."
    }),

  createTeamAndAssignUsers: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      }),

    team_name: Joi.string()
      .trim()
      .min(2)
      .max(255)
      .required()
      .messages({
        "string.base": "Team name must be a string.",
        "string.empty": "Team name is required.",
        "string.min": "Team name must be at least 2 characters long.",
        "string.max": "Team name cannot exceed 255 characters.",
        "any.required": "Team name is required."
      }),

    departure_time: optionalText
      .max(20)
      .messages({
        "string.base": "Departure time must be a string.",
        "string.max": "Departure time cannot exceed 20 characters."
      }),

    event_time: optionalText
      .max(20)
      .messages({
        "string.base": "Event time must be a string.",
        "string.max": "Event time cannot exceed 20 characters."
      }),

    users: Joi.array()
      .items(
        id.messages({
          "number.base": "Each user ID must be a number.",
          "number.integer": "Each user ID must be an integer.",
          "number.positive": "Each user ID must be greater than 0."
        })
      )
      .min(1)
      .unique()
      .required()
      .messages({
        "array.base": "Users must be an array.",
        "array.min": "At least one user must be assigned to the team.",
        "array.unique": "Duplicate user IDs are not allowed.",
        "any.required": "Users are required."
      })
  }),

  getEventScheduleWithSkillsets: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  respondToEventRequest: Joi.object({
    event_team_assignment_id: id
      .required()
      .messages({
        "any.required": "Event team assignment ID is required."
      }),

    assignment_status: Joi.string()
      .valid("accepted", "rejected")
      .required()
      .messages({
        "string.base": "Assignment status must be a string.",
        "string.empty": "Assignment status is required.",
        "any.only": "Assignment status must be either accepted or rejected.",
        "any.required": "Assignment status is required."
      }),

    rejection_reason: Joi.when("assignment_status", {
      is: "rejected",
      then: Joi.string()
        .trim()
        .min(2)
        .required()
        .messages({
          "string.base": "Rejection reason must be a string.",
          "string.empty": "Rejection reason is required when rejecting the request.",
          "string.min": "Rejection reason must be at least 2 characters long.",
          "any.required": "Rejection reason is required when rejecting the request."
        }),

      otherwise: Joi.valid(null, "")
        .messages({
          "any.only":
            "Rejection reason is only allowed when assignment status is rejected."
        })
    })
  }),

  getUserEventRequests: Joi.object({
    user_id: id
      .required()
      .messages({
        "any.required": "User ID is required."
      })
  }),



  getAvailableTeamMembers: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      })
  }),

  getAssignedTeamMembers: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  assignTeamToEvent: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      }),

    user_ids: Joi.array()
      .items(
        id.messages({
          "number.base": "Each user ID must be a number.",
          "number.integer": "Each user ID must be an integer.",
          "number.positive": "Each user ID must be greater than 0."
        })
      )
      .min(1)
      .unique()
      .required()
      .messages({
        "array.base": "User IDs must be an array.",
        "array.min": "At least one user ID is required.",
        "array.unique": "Duplicate user IDs are not allowed.",
        "any.required": "User IDs are required."
      })
  }),

  // -------------------- EQUIPMENT VALIDATION --------------------


  assignEquipmentToUser: Joi.object({
    event_team_assignment_id: id
      .required()
      .messages({
        "any.required": "Event team assignment ID is required."
      }),

    start_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "Start date must be a valid date.",
        "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
      }),

    start_time: optionalText
      .max(20)
      .messages({
        "string.base": "Start time must be a string.",
        "string.max": "Start time cannot exceed 20 characters."
      }),

    end_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "End date must be a valid date.",
        "date.format": "End date must be in ISO format (YYYY-MM-DD)."
      }),

    end_time: optionalText
      .max(20)
      .messages({
        "string.base": "End time must be a string.",
        "string.max": "End time cannot exceed 20 characters."
      }),

    equipments: Joi.array()
      .items(equipmentAssignment)
      .min(1)
      .unique("equipment_id")
      .required()
      .messages({
        "array.base": "Equipments must be an array.",
        "array.min": "At least one equipment must be assigned.",
        "array.unique": "Duplicate equipment IDs are not allowed.",
        "any.required": "Equipments are required."
      })
  }),

  getUsersWithAssignedEquipment: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      })
  }),

  getAvailableEquipmentByUser: Joi.object({
    user_id: id
      .required()
      .messages({
        "any.required": "User ID is required."
      }),

    start_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "Start date must be a valid date.",
        "date.format": "Start date must be in ISO format (YYYY-MM-DD)."
      }),

    start_time: optionalText
      .max(20)
      .messages({
        "string.base": "Start time must be a string.",
        "string.max": "Start time cannot exceed 20 characters."
      }),

    end_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "End date must be a valid date.",
        "date.format": "End date must be in ISO format (YYYY-MM-DD)."
      }),

    end_time: optionalText
      .max(20)
      .messages({
        "string.base": "End time must be a string.",
        "string.max": "End time cannot exceed 20 characters."
      })
  }),

  downloadScheduledEquipmentDetails: Joi.object({
    event_schedule_id: id
      .allow(null)
      .messages({
        "number.base": "Event schedule ID must be a number.",
        "number.integer": "Event schedule ID must be an integer.",
        "number.positive": "Event schedule ID must be greater than 0."
      }),

    scheduled_date: Joi.date()
      .iso()
      .allow(null, "")
      .messages({
        "date.base": "Scheduled date must be a valid date.",
        "date.format": "Scheduled date must be in ISO format (YYYY-MM-DD)."
      })
  })
    .or("event_schedule_id", "scheduled_date")
    .messages({
      "object.missing": "Event schedule ID or scheduled date is required."
    }),


  getAssignedEquipmentStatus: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  // -------------------- ONSITE VALIDATION --------------------



  getEquipmentAndUserForChipDataTransfer: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      }),

    category: optionalText
      .max(150)
      .default("batteries_storage")
      .messages({
        "string.base": "Category must be a string.",
        "string.max": "Category cannot exceed 150 characters."
      })
  }),

  manualPunchEquipment: Joi.object({
    event_equipment_assignment_id: id
      .required()
      .messages({
        "any.required": "Event equipment assignment ID is required."
      }),

    ...equipmentPunch
  }),

  getUserAssignedEvents: Joi.object({

    filters: Joi.string()
      .valid("all", "today", "completed", "upcoming")
      .default("all")
      .messages({
        "string.base": "Filter must be a string.",
        "any.only":
          "Filter must be one of: all, today, completed, upcoming."
      })
  }),


  uploadEventMedia: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      }),

    ...geoFields,

    captured_at: Joi.date()
      .iso()
      .allow(null)
      .messages({
        "date.base": "Captured date and time must be a valid date.",
        "date.format": "Captured date and time must be in ISO format."
      }),

    media_files: Joi.array()
      .items(onsiteMediaFile)
      .default([])
      .messages({
        "array.base": "Media files must be an array."
      })
  }),

  getAssignedEquipmentList: Joi.object({
    event_team_assignment_id: id
      .required()
      .messages({
        "any.required": "Event team assignment ID is required."
      })
  }),

  getEquipmentPunchHistory: Joi.object({
    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      }),

    equipment_id: id
      .allow(null)
      .messages({
        "number.base": "Equipment ID must be a number.",
        "number.integer": "Equipment ID must be an integer.",
        "number.positive": "Equipment ID must be greater than 0."
      })
  }),



  submitEventFeedback: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      }),

    user_id: id
      .required()
      .messages({
        "any.required": "User ID is required."
      }),

    feedbacks: Joi.array()
      .items(feedbackResponse)
      .min(1)
      .required()
      .messages({
        "array.base": "Feedbacks must be an array.",
        "array.min": "At least one feedback response is required.",
        "any.required": "Feedbacks are required."
      })
  }),



  eventCheckIn: attendancePayload,

  eventCheckOut: attendancePayload,

  getEventAttendance: Joi.object({
    event_team_assignment_id: id
      .required()
      .messages({
        "any.required": "Event team assignment ID is required."
      })
  }),



  getEventFeedbackResponses: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      }),

    user_id: id
      .allow(null)
      .messages({
        "number.base": "User ID must be a number.",
        "number.integer": "User ID must be an integer.",
        "number.positive": "User ID must be greater than 0."
      })
  }),

  scanAndPunchEquipment: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    serial_no: Joi.string()
      .trim()
      .max(255)
      .required()
      .messages({
        "string.base": "Serial number must be a string.",
        "string.empty": "Serial number is required.",
        "string.max": "Serial number cannot exceed 255 characters.",
        "any.required": "Serial number is required."
      }),

    ...equipmentPunch
  }),

  scanBarcodeAndPunchEquipment: Joi.object({
    event_equipment_assignment_id: id
      .required()
      .messages({
        "any.required": "Event equipment assignment ID is required."
      }),

    barcode_value: Joi.string()
      .trim()
      .max(255)
      .required()
      .messages({
        "string.base": "Barcode value must be a string.",
        "string.empty": "Barcode value is required.",
        "string.max": "Barcode value cannot exceed 255 characters.",
        "any.required": "Barcode value is required."
      }),

    punch_type: Joi.string()
      .valid("Office Check Out", "Site Check In", "Site Check Out", "Office Check In")
      .allow(null, "")
      .messages({
        "string.base": "Punch type must be a string.",
        "any.only": "Punch type must be one of: Office Check Out, Site Check In, Site Check Out, Office Check In."
      }),

    ...geoFields
  }),

  createDataTransfer: Joi.object({
    event_equipment_assignment_id: id
      .required()
      .messages({
        "any.required": "Event equipment assignment ID is required."
      }),

    data_type: optionalText
      .max(150)
      .messages({
        "string.base": "Data type must be a string.",
        "string.max": "Data type cannot exceed 150 characters."
      }),

    data_size_gb: Joi.number()
      .precision(2)
      .min(0)
      .required()
      .messages({
        "number.base": "Data size must be a number.",
        "number.min": "Data size cannot be negative.",
        "number.precision":
          "Data size can have a maximum of 2 decimal places.",
        "any.required": "Data size is required."
      }),

    transfer_status: dataTransferStatus
      .allow(null, ""),

    remarks: optionalText
      .messages({
        "string.base": "Remarks must be a string."
      }),

    stage: dataTransferStageName
      .required()
      .messages({
        "any.required": "Stage is required."
      })
  }),

  updateDataTransfer: Joi.object({
    data_transfer_id: id
      .required()
      .messages({
        "any.required": "Data transfer ID is required."
      }),

    data_type: optionalText
      .max(150)
      .messages({
        "string.base": "Data type must be a string.",
        "string.max": "Data type cannot exceed 150 characters."
      }),

    data_size_gb: Joi.number()
      .precision(2)
      .min(0)
      .allow(null)
      .messages({
        "number.base": "Data size must be a number.",
        "number.min": "Data size cannot be negative.",
        "number.precision": "Data size can have a maximum of 2 decimal places."
      }),

    transfer_status: dataTransferStatus
      .allow(null, ""),

    remarks: optionalText
      .messages({
        "string.base": "Remarks must be a string."
      }),

    stage: dataTransferStageName
      .allow(null, "")
      .messages({
        "string.base": "Stage must be a string."
      })
  }).or("data_type", "data_size_gb", "transfer_status", "remarks", "stage"),

  getDataTransfers: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      })
  }),

  getScheduleUsersWithAssignedEquipment: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      })
  }),

  markDeliverableComplete: Joi.object({
    event_deliverable_id: id
      .required()
      .messages({
        "any.required": "Event deliverable ID is required."
      }),

    is_completed: Joi.boolean()
      .required()
      .messages({
        "boolean.base": "Is completed must be either true or false.",
        "any.required": "Is completed is required."
      })
  }),

  getEventDeliverables: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  getOnsiteOperationDetails: Joi.object({
    event_schedule_id: id
      .required()
      .messages({
        "any.required": "Event schedule ID is required."
      }),

    event_team_id: id
      .required()
      .messages({
        "any.required": "Event team ID is required."
      })
  }),

  getEquipmentTrackingWithTimeline: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  // -------------------- POST PRODUCTION VALIDATION --------------------


  getEditingDashboardByEvent: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  createEditingAssignment: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    team_lead_id: id
      .required()
      .messages({
        "any.required": "Team lead ID is required."
      }),

    total_photos: Joi.number()
      .integer()
      .min(0)
      .default(0)
      .messages({
        "number.base": "Total photos must be a number.",
        "number.integer": "Total photos must be an integer.",
        "number.min": "Total photos cannot be negative."
      }),

    total_videos: Joi.number()
      .integer()
      .min(0)
      .default(0)
      .messages({
        "number.base": "Total videos must be a number.",
        "number.integer": "Total videos must be an integer.",
        "number.min": "Total videos cannot be negative."
      }),

    assignment_status: editingAssignmentStatus
      .default("Assigned"),

    start_date: Joi.date()
      .iso()
      .required()
      .messages({
        "date.base": "Start date must be a valid date.",
        "date.format": "Start date must be in ISO format (YYYY-MM-DD).",
        "any.required": "Start date is required."
      }),

    start_time: Joi.string()
      .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
      .allow(null, "")
      .messages({
        "string.base": "Start time must be a valid time.",
        "string.pattern.base": "Start time must be in HH:mm or HH:mm:ss format."
      }),

    end_date: Joi.date()
      .iso()
      .min(Joi.ref("start_date"))
      .required()
      .messages({
        "date.base": "End date must be a valid date.",
        "date.format": "End date must be in ISO format (YYYY-MM-DD).",
        "date.min":
          "End date must be greater than or equal to the start date.",
        "any.required": "End date is required."
      }),

    end_time: Joi.string()
      .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
      .allow(null, "")
      .messages({
        "string.base": "End time must be a valid time.",
        "string.pattern.base": "End time must be in HH:mm or HH:mm:ss format."
      })
  }),



  createEditingTasks: Joi.object({
    event_editing_assignment_id: id
      .required()
      .messages({
        "any.required": "Event editing assignment ID is required."
      }),

    tasks: Joi.array()
      .items(editingTask)
      .min(1)
      .required()
      .messages({
        "array.base": "Tasks must be an array.",
        "array.min": "At least one editing task is required.",
        "any.required": "Tasks are required."
      })
  }),

  updateEditingTaskStatus: Joi.object({
    event_editing_task_id: id
      .required()
      .messages({
        "any.required": "Event editing task ID is required."
      }),

    task_status: editingTaskStatus
      .required()
      .messages({
        "any.required": "Task status is required."
      }),

    remarks: optionalText
      .messages({
        "string.base": "Remarks must be a string."
      }),

    // Optional task details (Edit Task dialog). Fields that are not sent keep their current value.
    task_name: optionalText
      .max(255)
      .messages({
        "string.base": "Task name must be a string.",
        "string.max": "Task name cannot exceed 255 characters."
      }),

    editor_id: id
      .allow(null)
      .messages({
        "number.base": "Editor ID must be a number.",
        "number.integer": "Editor ID must be an integer.",
        "number.positive": "Editor ID must be greater than 0."
      }),

    photos_count: Joi.number()
      .integer()
      .min(0)
      .messages({
        "number.base": "Photos count must be a number.",
        "number.integer": "Photos count must be an integer.",
        "number.min": "Photos count cannot be negative."
      }),

    videos_count: Joi.number()
      .integer()
      .min(0)
      .messages({
        "number.base": "Videos count must be a number.",
        "number.integer": "Videos count must be an integer.",
        "number.min": "Videos count cannot be negative."
      }),

    priority: editingPriority,

    weekly_deadline: Joi.date()
      .iso()
      .allow(null)
      .messages({
        "date.base": "Weekly deadline must be a valid date.",
        "date.format": "Weekly deadline must be in ISO format (YYYY-MM-DD)."
      }),

    deadline_time: Joi.string()
      .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
      .allow(null, "")
      .messages({
        "string.base": "Deadline time must be a valid time.",
        "string.pattern.base": "Deadline time must be in HH:mm or HH:mm:ss format."
      })
  }),

  getEditingDashboard: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      })
  }),

  getMyEditingTasks: Joi.object({
    user_id: id
      .allow(null)
      .messages({
        "number.base": "User ID must be a number.",
        "number.integer": "User ID must be an integer.",
        "number.positive": "User ID must be greater than 0."
      })
  }),

  completeEditingAssignment: Joi.object({
    event_editing_assignment_id: id
      .required()
      .messages({
        "any.required": "Event editing assignment ID is required."
      })
  }),

  getTeamLeadTaskSummary: Joi.object({
    event_id: id
      .required()
      .messages({
        "any.required": "Event ID is required."
      }),

    team_lead_id: id
      .allow(null)
      .messages({
        "number.base": "Team lead ID must be a number.",
        "number.integer": "Team lead ID must be an integer.",
        "number.positive": "Team lead ID must be greater than 0."
      })
  }),

  getEditingDashboardByTeamLead: Joi.object({
    team_lead_id: id
      .required()
      .messages({
        "any.required": "Team lead ID is required."
      })
  }),

}
