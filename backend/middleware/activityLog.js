import query from "../util/db.js";
import { resolvePlatform } from "../util/platform.js";

export const activityLog = (req, res, next) => {
    res.on("finish", () => {
        const userId = req.user?.id ?? null;

        query(
            `INSERT INTO trn_user_activity_log (user_id, method, endpoint, status_code, ip_address, user_agent, platform)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [userId, req.method, req.originalUrl, res.statusCode, req.ip, req.headers["user-agent"] ?? null, resolvePlatform(req)]
        ).catch((error) => {
            console.error("Activity log insert failed:", error.message);
        });
    });

    next();
};
