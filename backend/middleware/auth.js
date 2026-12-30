import jwt from "jsonwebtoken";
import  query  from "../util/db.js";

export const authenticate = async (req, res, next) => {
    try {
        const authorizationHeader = req.headers.authorization;

        if (!authorizationHeader) {
            return res.status(401).json({ status: false, message: "Token missing" });
        }

        const [scheme, jwtToken] = authorizationHeader.trim().split(/\s+/);

        if (!/^Bearer$/i.test(scheme) || !jwtToken) {
            return res.status(401).json({
                status: false,
                message: "Authorization header must use Bearer token"
            });
        }

        const decoded = jwt.verify(jwtToken, process.env.secret);
        const userId = decoded.user_id ?? decoded.id;

        if (!userId) {
            return res.status(401).json({ status: false, message: "Token does not contain a valid user id" });
        }

        const { rows } = await query(
            `SELECT ud.id, ud.user_name, ud.status, ur.role_id, rm.role_name, ur.department_id, dm.department_name
             FROM user_details ud
             LEFT JOIN user_relational ur ON ur.user_id = ud.id AND ur.status = true
             LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
             LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
             WHERE ud.id=$1`,
            [userId]
        );

        if (!rows[0] || !rows[0].status) {
            return res.status(401).json({ status: false, message: "Invalid or inactive user" });
        }

        req.authToken = jwtToken;
        req.user = {
            ...decoded,
            id: userId,
            user_id: userId,
            role_id: rows[0].role_id ?? decoded.role_id ?? decoded.user_role_id,
            role_name: rows[0].role_name ?? null,
            department_id: rows[0].department_id ?? null,
            department_name: rows[0].department_name ?? null
        };

        next();
    } catch (error) {
        console.error("Authentication error:", error.message);

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({ status: false, message: "Token has expired" });
        }

        return res.status(401).json({ status: false, message: "Invalid or expired token"});
    }
};

// Like authenticate, but never blocks the request: if a valid token is sent, req.user is filled;
// otherwise the request continues exactly as before. Used on routes that did not require login.
export const optionalAuthenticate = async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !/^Bearer\s+\S+/i.test(header.trim())) return next();
    try {
        const jwtToken = header.trim().split(/\s+/)[1];
        const decoded = jwt.verify(jwtToken, process.env.secret);
        const userId = decoded.user_id ?? decoded.id;
        if (userId) req.user = { ...decoded, id: userId, user_id: userId };
    } catch (error) {
        // Invalid/expired token: behave as if no token was sent
    }
    return next();
};
