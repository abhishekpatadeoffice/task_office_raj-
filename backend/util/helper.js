import jwt from "jsonwebtoken";

export const generateToken = async (req) => {
    const userId = req.user_id ?? req.id;
    const roleId = req.role_id ?? req.user_role_id;

    const token = jwt.sign(
        {
            id: userId,
            user_id: userId,
            role_id: roleId,
            user_role_id: roleId,
            user_name: req.user_name,
        },
        process.env.secret,
        { expiresIn: "3d" }
    );
    return token;
};
