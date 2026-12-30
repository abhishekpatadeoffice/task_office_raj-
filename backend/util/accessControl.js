const COMMERCIAL_ACCESS_ROLES = new Set(["admin", "md", "managing director"]);

export const canViewCommercials = (req) => {
    const roleName = req.user?.role_name;
    return !!roleName && COMMERCIAL_ACCESS_ROLES.has(String(roleName).trim().toLowerCase());
};

const COMMERCIAL_FIELDS = [
    "event_budget",
    "numeric_budget",
    "total_paid",
    "pending_amount",
    "payment_status",
    "payments",
    "payment_terms",
    "total_received_amount",
    "total_pending_amount",
    "total_budget_amount",
    "upcoming_amount"
];

export const stripCommercialFields = (value) => {
    if (Array.isArray(value)) return value.map(stripCommercialFields);
    if (!value || typeof value !== "object") return value;

    const clone = { ...value };
    for (const field of COMMERCIAL_FIELDS) delete clone[field];
    return clone;
};
