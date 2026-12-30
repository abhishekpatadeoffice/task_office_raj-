const APPLICATION_AREA_MAPPING = [
    { area: "Dashboard", prefixes: ["/api/dashboard"] },
    { area: "User Management", prefixes: ["/api/users"] },
    { area: "Role Management", prefixes: ["/api/master/role"] },
    { area: "Department Management", prefixes: ["/api/master/department"] },
    { area: "Customer Management", prefixes: ["/api/master/customer"] },
    { area: "Skillset Management", prefixes: ["/api/master/skillSet"] },
    { area: "Payments", prefixes: ["/api/master/payment"] },
    { area: "Leave Management", prefixes: ["/api/master/userLeaves"] },
    { area: "Inventory Management", prefixes: ["/api/inventory"] },
    { area: "Enquiry Management", prefixes: ["/api/enquiry"] },
    { area: "Event Management", prefixes: ["/api/event"] },
    { area: "Checklist Management", prefixes: ["/api/checklist"] },
    { area: "Team Management", prefixes: ["/api/team"] },
    { area: "Equipment Assignment", prefixes: ["/api/equipment"] },
    { area: "Onsite Operations", prefixes: ["/api/onsite"] },
    { area: "Post Production", prefixes: ["/api/postProduction"] }
];

const UNMAPPED_AREA = "Other Application Activity";

export const LOW_USAGE_ACTIVITY_THRESHOLD = 5;
export const LOW_USAGE_USER_THRESHOLD = 2;

const seenUnmappedEndpoints = new Set();

export const resolveApplicationArea = (endpoint) => {
    const path = String(endpoint || "").split("?")[0];
    const match = APPLICATION_AREA_MAPPING.find((entry) => entry.prefixes.some((prefix) => path.startsWith(prefix)));

    if (match) return match.area;

    if (!seenUnmappedEndpoints.has(path)) {
        seenUnmappedEndpoints.add(path);
        console.warn(`[applicationAreaMapping] Unmapped endpoint, add it to APPLICATION_AREA_MAPPING: ${path}`);
    }

    return UNMAPPED_AREA;
};
