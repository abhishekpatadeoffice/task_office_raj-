// Central settings for all automatic emails.
// Every value can be overridden from .env.development without touching code.

const list = (value, fallback = []) => {
    if (value === undefined || value === null || String(value).trim() === "") return fallback;
    return String(value).split(",").map((item) => item.trim()).filter(Boolean);
};

const flag = (value, fallback) => {
    if (value === undefined || value === null || String(value).trim() === "") return fallback;
    return ["true", "1", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const number = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

// Read lazily so values loaded by dotenv after import are still picked up.
export const getNotificationConfig = () => ({
    // Master switch for every automatic email
    enabled: flag(process.env.MAIL_NOTIFICATIONS_ENABLED, true),
    // Emails that go to customers (enquiry/event status, confirmation, deliverables)
    customerEmailsEnabled: flag(process.env.MAIL_TO_CUSTOMERS_ENABLED, true),
    // "App Mail File 3.0" customer mails marked (Optional) in the document. Each can be switched off.
    customerWelcomeEnabled: flag(process.env.MAIL_CUSTOMER_WELCOME_ENABLED, true),
    customerBirthdayEnabled: flag(process.env.MAIL_CUSTOMER_BIRTHDAY_ENABLED, true),
    customerAnniversaryEnabled: flag(process.env.MAIL_CUSTOMER_ANNIVERSARY_ENABLED, true),
    // Shown as "Website:" under the customer mails' signature (left out when empty)
    websiteUrl: process.env.MAIL_WEBSITE_URL || "",

    appLoginUrl: process.env.APP_LOGIN_URL || "https://app.rajpalproductions.com:5087",
    timeZone: process.env.MAIL_TIMEZONE || "Asia/Kolkata",

    // Departments (mst_department.department_name) for each recipient group.
    // The department head receives the mail; if a department has no head, all its active members do.
    departments: {
        salesOps: list(process.env.MAIL_DEPT_SALES_OPS, ["Sales and Client Servicing", "Sales/Admin Department"]),
        operations: list(process.env.MAIL_DEPT_OPERATIONS, ["Admin", "Sales/Admin Department"]),
        inventory: list(process.env.MAIL_DEPT_INVENTORY, ["Store Department"]),
        editing: list(process.env.MAIL_DEPT_EDITING, ["Photo Editing Department", "Video Editing Department"]),
        hr: list(process.env.MAIL_DEPT_HR, ["HR Department"])
    },

    // Roles (mst_role.role_name) treated as "Administrator" in the editing mails
    adminRoles: list(process.env.MAIL_ROLE_ADMIN, ["Admin"]),

    // Extra fixed email addresses added to each group (comma separated)
    extraEmails: {
        salesOps: list(process.env.MAIL_TO_SALES_OPS),
        operations: list(process.env.MAIL_TO_OPERATIONS),
        inventory: list(process.env.MAIL_TO_INVENTORY_ADMIN),
        editing: list(process.env.MAIL_TO_EDITING_TEAM),
        leaveApprovers: list(process.env.MAIL_TO_LEAVE_APPROVERS),
        admins: list(process.env.MAIL_TO_ADMIN),
        // "Upcoming events" summary recipients are "To Be Confirmed" in the template document,
        // so the summary is only sent when this list is filled in.
        upcomingEvents: list(process.env.MAIL_TO_UPCOMING_EVENTS)
    },

    scheduler: {
        enabled: flag(process.env.MAIL_SCHEDULER_ENABLED, true),
        // How often follow-up reminders are checked (minutes)
        followupCheckMinutes: number(process.env.MAIL_FOLLOWUP_CHECK_MINUTES, 15),
        // Daily time (24h, MAIL_TIMEZONE) for the overdue-equipment reminder
        overdueEquipmentHour: number(process.env.MAIL_OVERDUE_EQUIPMENT_HOUR, 10),
        // Daily time (24h, MAIL_TIMEZONE) and look-ahead days for the upcoming events summary
        upcomingEventsHour: number(process.env.MAIL_UPCOMING_EVENTS_HOUR, 9),
        upcomingEventsDays: number(process.env.MAIL_UPCOMING_EVENTS_DAYS, 7),
        // Daily time (24h, MAIL_TIMEZONE) for the editing-task-overdue reminder
        editingOverdueHour: number(process.env.MAIL_EDITING_OVERDUE_HOUR, 10),
        // Daily time (24h, MAIL_TIMEZONE) for customer birthday / anniversary greetings
        customerGreetingsHour: number(process.env.MAIL_CUSTOMER_GREETINGS_HOUR, 9)
    }
});

export default getNotificationConfig;
