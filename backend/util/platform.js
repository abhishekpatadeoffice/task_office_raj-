const VALID_PLATFORMS = ["web", "android", "ios"];

const fromUserAgent = (userAgent) => {
    if (!userAgent) return "Unknown";
    const ua = userAgent.toLowerCase();
    if (ua.includes("android")) return "Android";
    if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios") || ua.includes("cfnetwork")) return "iOS";
    return "Web";
};

export const resolvePlatform = (req) => {
    const header = req.headers["x-client-platform"];
    if (header && VALID_PLATFORMS.includes(String(header).toLowerCase())) {
        const normalized = String(header).toLowerCase();
        return normalized === "ios" ? "iOS" : normalized.charAt(0).toUpperCase() + normalized.slice(1);
    }
    return fromUserAgent(req.headers["user-agent"]);
};
