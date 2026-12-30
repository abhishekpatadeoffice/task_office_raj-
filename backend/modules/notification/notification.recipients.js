// Works out WHO receives each automatic email.
// A recipient is always { name, email }.
import query from "../../util/db.js";
import { getNotificationConfig } from "./notification.config.js";

const USER_NAME_SQL = "TRIM(CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name))";

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

// Remove empty / invalid emails and duplicates (case-insensitive)
export const uniqueRecipients = (...lists) => {
    const seen = new Set();
    const result = [];
    for (const recipient of lists.flat()) {
        if (!recipient || !isEmail(recipient.email)) continue;
        const key = String(recipient.email).trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ name: recipient.name || "Team", email: String(recipient.email).trim() });
    }
    return result;
};

const fromEmails = (emails = []) => emails.map((email) => ({ name: "Team", email }));

export const getUsersByIds = async (ids = []) => {
    const cleanIds = [...new Set(ids.filter((id) => id !== null && id !== undefined && id !== "").map(Number))].filter(Number.isFinite);
    if (!cleanIds.length) return [];
    const { rows } = await query(
        `SELECT u.id, ${USER_NAME_SQL} AS name, u.email
         FROM user_details u
         WHERE u.id = ANY($1::bigint[]) AND u.status = TRUE`,
        [cleanIds]
    );
    return rows;
};

export const getUserById = async (id) => (await getUsersByIds([id]))[0] || null;

export const getUserName = async (id, fallback = "System") => {
    if (!id) return fallback;
    const user = await getUserById(id);
    return user?.name || fallback;
};

// Heads of the given departments. A department with no head -> all its active members.
export const getDepartmentRecipients = async (departmentNames = []) => {
    if (!departmentNames.length) return [];
    const { rows } = await query(
        `WITH depts AS (
             SELECT department_id, department_head_id
             FROM mst_department
             WHERE status = TRUE AND LOWER(department_name::text) = ANY($1::text[])
         )
         SELECT ${USER_NAME_SQL} AS name, u.email
         FROM depts d
         JOIN user_details u ON u.id = d.department_head_id AND u.status = TRUE
         UNION
         SELECT ${USER_NAME_SQL} AS name, u.email
         FROM depts d
         JOIN user_relational ur ON ur.department_id = d.department_id AND ur.status = TRUE
         JOIN user_details u ON u.id = ur.user_id AND u.status = TRUE
         WHERE d.department_head_id IS NULL`,
        [departmentNames.map((name) => String(name).trim().toLowerCase())]
    );
    return rows;
};

const groupRecipients = async (groupKey) => {
    const config = getNotificationConfig();
    const departmentRecipients = await getDepartmentRecipients(config.departments[groupKey] || []);
    return uniqueRecipients(departmentRecipients, fromEmails(config.extraEmails[groupKey]));
};

export const getSalesOpsRecipients = () => groupRecipients("salesOps");
export const getOperationsRecipients = () => groupRecipients("operations");
export const getInventoryAdminRecipients = () => groupRecipients("inventory");
export const getEditingTeamRecipients = () => groupRecipients("editing");

export const getUpcomingEventsRecipients = () => uniqueRecipients(fromEmails(getNotificationConfig().extraEmails.upcomingEvents));

// "Administrator" = active users whose role is in MAIL_ROLE_ADMIN (default "Admin") + MAIL_TO_ADMIN
export const getAdminRecipients = async () => {
    const config = getNotificationConfig();
    const { rows } = await query(
        `SELECT DISTINCT ${USER_NAME_SQL} AS name, u.email
         FROM user_details u
         JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
         JOIN mst_role r ON r.role_id = ur.role_id
         WHERE u.status = TRUE AND LOWER(r.role_name::text) = ANY($1::text[])`,
        [config.adminRoles.map((name) => String(name).trim().toLowerCase())]
    );
    return uniqueRecipients(rows, fromEmails(config.extraEmails.admins));
};

// Event coordinator = user who created the event + operations team
export const getEventCoordinatorRecipients = async (event) => {
    const creator = event?.created_by ? await getUsersByIds([event.created_by]) : [];
    return uniqueRecipients(creator, await getOperationsRecipients());
};

// Users assigned (pending or accepted) to any schedule of the event
export const getEventTeamRecipients = async (eventId) => {
    const { rows } = await query(
        `SELECT DISTINCT ${USER_NAME_SQL} AS name, u.email
         FROM det_event_schedule s
         JOIN hdr_event_team t ON t.event_schedule_id = s.event_schedule_id AND t.status = TRUE
         JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id AND a.status = TRUE AND a.assignment_status IN ('pending', 'accepted')
         JOIN user_details u ON u.id = a.user_id AND u.status = TRUE
         WHERE s.event_id = $1 AND s.status = TRUE`,
        [eventId]
    );
    return rows;
};

// Leave approver = reporting manager; fallback head of the employee's department, then HR
export const getLeaveApproverRecipients = async (userId) => {
    const config = getNotificationConfig();
    const { rows } = await query(
        `SELECT ur.reporting_to, d.department_head_id
         FROM user_relational ur
         LEFT JOIN mst_department d ON d.department_id = ur.department_id
         WHERE ur.user_id = $1 AND ur.status = TRUE
         LIMIT 1`,
        [userId]
    );
    const relation = rows[0] || {};
    let approvers = [];
    if (relation.reporting_to && Number(relation.reporting_to) !== Number(userId)) {
        approvers = await getUsersByIds([relation.reporting_to]);
    }
    if (!approvers.length && relation.department_head_id && Number(relation.department_head_id) !== Number(userId)) {
        approvers = await getUsersByIds([relation.department_head_id]);
    }
    if (!approvers.length) {
        approvers = await getDepartmentRecipients(config.departments.hr);
    }
    return uniqueRecipients(approvers, fromEmails(config.extraEmails.leaveApprovers));
};
