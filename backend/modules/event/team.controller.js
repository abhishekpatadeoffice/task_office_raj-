import PDFDocument from "pdfkit";
import XLSX from "xlsx-js-style";
import query, { pool } from "../../util/db.js";
import { sendTeamAssignmentEmails, sendTeamResponseEmail } from "./event.mail.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;
const formatDateInput = (value) => new Date(value).toISOString().slice(0, 10);
const formatDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";
const formatValue = (value) => value || "";

const fetchScheduledTeamDetails = async ({ event_schedule_id, scheduled_date }) => {
    const conditions = ["e.status = TRUE", "s.status = TRUE", "t.status = TRUE", "a.status = TRUE"];
    const values = [];
    let index = 1;

    if (event_schedule_id) {
        conditions.push(`s.event_schedule_id = $${index}`);
        values.push(event_schedule_id);
        index++;
    }

    if (scheduled_date) {
        conditions.push(`s.tentative_date = $${index}`);
        values.push(scheduled_date);
        index++;
    }

    const { rows } = await query(
        `SELECT e.event_id, e.event_name, e.occasion, e.event_type, s.event_schedule_id, s.tentative_date, s.venue, s.city, s.shift, s.start_time, s.end_time, t.event_team_id, t.team_name, t.departure_time, t.event_time, a.event_team_assignment_id, a.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS member_name, u.email, u.phone_number, a.assignment_status, a.is_group_photo
        FROM det_event_team_assignment a
        JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
        JOIN hdr_event e ON e.event_id = s.event_id
        JOIN user_details u ON u.id = a.user_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY e.event_name, s.tentative_date, t.team_name, CASE a.assignment_status WHEN 'accepted' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, u.first_name, u.last_name`,
        values
    );

    return rows;
};

const buildTeamExcelRows = (rows) => rows.map((row) => ({
    "Event Name": row.event_name,
    "Occasion": row.occasion,
    "Event Type": row.event_type,
    "Schedule Date": formatDate(row.tentative_date),
    "Venue": row.venue,
    "Shift": row.shift,
    "Schedule Start Time": row.start_time,
    "Schedule End Time": row.end_time,
    "Team Name": row.team_name,
    "Departure Time": row.departure_time,
    "Event Time": row.event_time,
    "Member Name": row.member_name,
    "Member Email": row.email,
    "Member Phone": row.phone_number,
    "Accepted Status": row.assignment_status,
    "Group Photo": row.is_group_photo ? "Yes" : "No"
}));

const buildGroupedTeamDetails = (rows) => {
    const eventMap = new Map();

    for (const row of rows) {
        const eventKey = `${row.event_id}-${row.event_schedule_id}`;
        if (!eventMap.has(eventKey)) {
            eventMap.set(eventKey, {
                event_name: row.event_name,
                occasion: row.occasion,
                event_type: row.event_type,
                tentative_date: row.tentative_date,
                venue: row.venue,
                city: row.city,
                shift: row.shift,
                start_time: row.start_time,
                end_time: row.end_time,
                teams: new Map()
            });
        }

        const event = eventMap.get(eventKey);
        if (!event.teams.has(row.event_team_id)) {
            event.teams.set(row.event_team_id, {
                team_name: row.team_name,
                departure_time: row.departure_time,
                event_time: row.event_time,
                members: []
            });
        }

        event.teams.get(row.event_team_id).members.push(row);
    }

    return Array.from(eventMap.values()).map((event) => ({
        ...event,
        teams: Array.from(event.teams.values())
    }));
};

const renderTeamPdf = (rows) => new Promise((resolve) => {
    const doc = new PDFDocument({ margin: 40, size: "A4" });
    const chunks = [];
    const pageLeft = doc.page.margins.left;
    const pageRight = doc.page.width - doc.page.margins.right;
    const contentWidth = pageRight - pageLeft;
    const tableColumns = [
        { label: "#", key: "index", width: 26 },
        { label: "Member Name", key: "member_name", width: 132 },
        { label: "Status", key: "assignment_status", width: 72 },
        { label: "Group Photo", key: "group_photo", width: 78 },
        { label: "Phone", key: "phone_number", width: 82 },
        { label: "Email", key: "email", width: 125 }
    ];
    const addPageIfNeeded = (height = 40) => {
        if (doc.y + height > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
            doc.y = doc.page.margins.top;
        }
    };
    const keyValueLine = (pairs) => pairs
        .filter((item) => item.value !== undefined && item.value !== null && String(item.value) !== "")
        .map((item) => `${item.key} - ${item.value}`)
        .join(", ");
    const drawKeyValueLine = (pairs) => {
        addPageIfNeeded(24);
        doc.font("Helvetica").fontSize(10).fillColor("#263238").text(keyValueLine(pairs), pageLeft, doc.y, { width: contentWidth, align: "left" });
        doc.moveDown(0.45);
    };
    const drawSectionTitle = (title) => {
        addPageIfNeeded(32);
        doc.font("Helvetica-Bold").fontSize(12).fillColor("#172033").text(title, pageLeft, doc.y, { width: contentWidth, align: "left" });
        doc.moveDown(0.45);
    };
    const drawTableHeader = () => {
        addPageIfNeeded(42);
        let x = pageLeft;
        const y = doc.y;
        doc.rect(pageLeft, y, contentWidth, 22).fill("#EEF2F7");
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#172033");
        for (const column of tableColumns) {
            doc.text(column.label, x + 4, y + 7, { width: column.width - 8, align: "left" });
            x += column.width;
        }
        doc.y = y + 26;
    };
    const drawMemberRow = (member, index) => {
        addPageIfNeeded(30);
        let x = pageLeft;
        const y = doc.y;
        const groupPhoto = member.is_group_photo ? "Yes" : "No";
        const values = { index, member_name: formatValue(member.member_name), assignment_status: formatValue(member.assignment_status), group_photo: groupPhoto, phone_number: formatValue(member.phone_number), email: formatValue(member.email) };

        doc.rect(pageLeft, y - 2, contentWidth, 24).strokeColor("#E1E7EF").lineWidth(0.5).stroke();
        doc.font("Helvetica").fontSize(8).fillColor("#263238");
        for (const column of tableColumns) {
            doc.text(String(values[column.key] ?? ""), x + 4, y + 5, { width: column.width - 8, height: 14, ellipsis: true });
            x += column.width;
        }
        doc.y = y + 26;
    };

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    doc.font("Helvetica-Bold").fontSize(18).fillColor("#172033").text("Scheduled Team Details", pageLeft, doc.y, { width: contentWidth, align: "left" });
    doc.moveDown(0.35);
    doc.strokeColor("#D7DEE8").lineWidth(1).moveTo(pageLeft, doc.y).lineTo(pageRight, doc.y).stroke();
    doc.moveDown(0.8);

    const grouped = buildGroupedTeamDetails(rows);

    if (!grouped.length) {
        doc.font("Helvetica").fontSize(11).fillColor("#263238").text("No team details found for the selected schedule/date.", pageLeft, doc.y, { width: contentWidth });
        doc.end();
        return;
    }

    for (const [eventIndex, event] of grouped.entries()) {
        if (eventIndex > 0) {
            doc.moveDown(0.7);
            doc.strokeColor("#D7DEE8").lineWidth(0.8).moveTo(pageLeft, doc.y).lineTo(pageRight, doc.y).stroke();
            doc.moveDown(0.8);
        }

        drawSectionTitle("Event Details");
        drawKeyValueLine([{ key: "Event Name", value: formatValue(event.event_name) }, { key: "Occasion", value: formatValue(event.occasion) }, { key: "Event Type", value: formatValue(event.event_type) }]);
        drawKeyValueLine([{ key: "Schedule Date", value: formatDate(event.tentative_date) }, { key: "Venue", value: formatValue(event.venue) }, { key: "City", value: formatValue(event.city) }]);
        drawKeyValueLine([{ key: "Shift", value: formatValue(event.shift) }, { key: "Start Time", value: formatValue(event.start_time) }, { key: "End Time", value: formatValue(event.end_time) }]);
        doc.moveDown(0.45);

        for (const team of event.teams) {
            addPageIfNeeded(95);
            drawSectionTitle("Team Details");
            drawKeyValueLine([{ key: "Team Name", value: formatValue(team.team_name) }, { key: "Departure Time", value: formatValue(team.departure_time) }, { key: "Event Time", value: formatValue(team.event_time) }]);
            doc.moveDown(0.25);

            drawTableHeader();
            for (const [memberIndex, member] of team.members.entries()) {
                drawMemberRow(member, memberIndex + 1);
            }

            doc.moveDown(0.7);
        }
    }

    doc.end();
});

const TEAM = {

    async createTeamAndAssignUsers(req, res) {
        let client;
        try {
            const { event_id, event_schedule_id, team_name, departure_time, event_time, users } = req.body;
            const createdBy = actorId(req);
            const schedule = await query(
                `SELECT event_schedule_id
                FROM det_event_schedule
                WHERE event_schedule_id = $1 AND event_id = $2 AND status = TRUE`,
                [event_schedule_id, event_id]
            );
            if (!schedule.rows.length) {
                return res.status(404).json({ status: false, message: "Event schedule not found" });
            }

            client = await pool.connect();
            await client.query("BEGIN");
            const { rows } = await client.query(
                `INSERT INTO hdr_event_team (team_name, event_schedule_id, departure_time, event_time, created_by)
                VALUES ($1,$2,$3,$4,$5)
                RETURNING event_team_id, team_name, event_schedule_id, departure_time, event_time, status, created_at`,
                [team_name, event_schedule_id, departure_time || null, event_time || null, createdBy]
            );
            for (const userId of users) {
                await client.query(
                    `INSERT INTO det_event_team_assignment (event_team_id, user_id, assigned_by)
                    VALUES ($1,$2,$3)`,
                    [rows[0].event_team_id, userId, createdBy]
                );
            }

            const { rows: mailRows } = await client.query(
                `SELECT u.id AS user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS user_name, u.email, t.event_team_id, t.team_name, t.departure_time, t.event_time, s.event_schedule_id, s.tentative_date, s.venue, s.city, s.shift, s.start_time, s.end_time, s.dress_code, e.event_id, e.event_name, e.event_type, e.occasion
                FROM det_event_team_assignment a
                JOIN user_details u ON u.id = a.user_id
                JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                JOIN hdr_event e ON e.event_id = s.event_id
                WHERE a.event_team_id = $1 AND a.status = TRUE`,
                [rows[0].event_team_id]
            );
            await client.query("COMMIT");

            let mailStatus = null;
            try {
                mailStatus = await sendTeamAssignmentEmails({ users: mailRows, team: mailRows[0] || rows[0] });
            } catch (mailError) {
                console.error("Team assignment mail failed:", mailError);
                mailStatus = { sent: 0, failed: users.length, skipped: 0, errors: [mailError.message] };
            }

            return res.status(201).json({ status: true, message: "Team created and users assigned successfully", data: { ...rows[0], mail_status: mailStatus } });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to create team" });
        } finally {
            if (client) client.release();
        }
    },
   

    async getTeamById(req, res) {
        try {
            const { event_team_id } = req.params;
            const { rows } = await query(
                `SELECT t.event_team_id, t.team_name, t.event_schedule_id, t.departure_time, t.event_time, t.status, t.created_by, t.created_at, s.event_id, s.tentative_date, s.venue, s.city, COALESCE(json_agg(json_build_object('event_team_assignment_id', a.event_team_assignment_id, 'user_id', a.user_id, 'user_name', CONCAT_WS(' ', u.first_name, u.last_name), 'email', u.email, 'assignment_status', a.assignment_status, 'rejection_reason', a.rejection_reason, 'is_group_photo', a.is_group_photo, 'assigned_at', a.assigned_at, 'responded_at', a.responded_at)) FILTER (WHERE a.event_team_assignment_id IS NOT NULL), '[]'::json) AS users
                FROM hdr_event_team t
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id AND a.status = TRUE
                LEFT JOIN user_details u ON u.id = a.user_id
                WHERE t.event_team_id = $1
                GROUP BY t.event_team_id, s.event_schedule_id`,
                [event_team_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Team not found" });
            }
            return res.status(200).json({ status: true, message: "Team fetched successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch team" });
        }
    },

    async getUserAssignedToTeamByTeamId(req, res) {
        try {
            const { event_team_id } = req.params;
            const { rows } = await query(
                `SELECT t.event_team_id, t.team_name, t.departure_time, t.event_time, a.event_team_assignment_id, a.user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, u.email, a.assignment_status, a.rejection_reason, a.is_group_photo, a.assigned_at, a.responded_at
                FROM hdr_event_team t
                LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id AND a.status = TRUE
                LEFT JOIN user_details u ON u.id = a.user_id
                WHERE t.event_team_id = $1
                ORDER BY u.first_name, u.last_name`,
                [event_team_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Team not found" });
            }
            const team = { event_team_id: rows[0].event_team_id, team_name: rows[0].team_name, departure_time: rows[0].departure_time, event_time: rows[0].event_time, users: [] };
            for (const row of rows) {
                if (row.user_id) {
                    team.users.push({ event_team_assignment_id: row.event_team_assignment_id, user_id: row.user_id, user_name: row.user_name, email: row.email, assignment_status: row.assignment_status, rejection_reason: row.rejection_reason, is_group_photo: row.is_group_photo, assigned_at: row.assigned_at, responded_at: row.responded_at });
                }
            }
            return res.status(200).json({ status: true, message: "Assigned users fetched successfully", data: team });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch assigned users" });
        }
    },

    async getTeamsListByScheduledDates(req, res) {
        try {
            const { event_id, event_schedule_id } = req.query;
            const { rows } = await query(
                `SELECT t.event_team_id, t.team_name, t.event_schedule_id, t.departure_time, t.event_time, t.status, COUNT(a.event_team_assignment_id) FILTER (WHERE a.status = TRUE)::int AS assigned_users
                FROM hdr_event_team t
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id
                WHERE s.event_id = $1 AND s.event_schedule_id = $2
                GROUP BY t.event_team_id
                ORDER BY t.event_team_id`,
                [event_id, event_schedule_id]
            );
            return res.status(200).json({ status: true, message: "Teams fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch teams" });
        }
    },

    async downloadScheduledTeamDetailsExcel(req, res) {
        try {
            const { event_schedule_id, scheduled_date } = req.body;
            const rows = await fetchScheduledTeamDetails({ event_schedule_id, scheduled_date });
            const excelRows = buildTeamExcelRows(rows);
            const headers = [
                "Event Name",
                "Occasion",
                "Event Type",
                "Schedule Date",
                "Venue",
                "Shift",
                "Schedule Start Time",
                "Schedule End Time",
                "Team Name",
                "Departure Time",
                "Event Time",
                "Member Name",
                "Member Email",
                "Member Phone",
                "Accepted Status",
                "Group Photo"
            ];
            const worksheet = XLSX.utils.json_to_sheet(excelRows.length ? excelRows : [Object.fromEntries(headers.map((header) => [header, ""]))], { header: headers });
            const headerStyle = {
                font: { bold: true, color: { rgb: "FFFFFF" } },
                fill: { fgColor: { rgb: "1F4E78" } },
                alignment: { horizontal: "center", vertical: "center" },
                border: {
                    top: { style: "thin", color: { rgb: "D9EAF7" } },
                    bottom: { style: "thin", color: { rgb: "D9EAF7" } },
                    left: { style: "thin", color: { rgb: "D9EAF7" } },
                    right: { style: "thin", color: { rgb: "D9EAF7" } }
                }
            };

            headers.forEach((_, index) => {
                const cellRef = XLSX.utils.encode_cell({ r: 0, c: index });
                worksheet[cellRef].s = headerStyle;
            });

            worksheet["!cols"] = headers.map((header) => ({ wch: Math.max(header.length + 2, 16) }));
            worksheet["!rows"] = [{ hpt: 24 }];

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Scheduled Teams");
            const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
            const fileDate = scheduled_date ? formatDateInput(scheduled_date) : `schedule_${event_schedule_id}`;

            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", `attachment; filename="scheduled_team_details_${fileDate}.xlsx"`);

            return res.status(200).send(buffer);
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to download team details excel" });
        }
    },

    async downloadScheduledTeamDetailsPdf(req, res) {
        try {
            const { event_schedule_id, scheduled_date } = req.body;
            const rows = await fetchScheduledTeamDetails({ event_schedule_id, scheduled_date });
            const buffer = await renderTeamPdf(rows);
            const fileDate = scheduled_date ? formatDateInput(scheduled_date) : `schedule_${event_schedule_id}`;

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="scheduled_team_details_${fileDate}.pdf"`);

            return res.status(200).send(buffer);
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to download team details pdf" });
        }
    },

    async getEventScheduleWithSkillsets(req, res) {
        try {
            const { event_id } = req.params;
            const { rows } = await query(
                `SELECT s.event_schedule_id, s.tentative_date, s.shift, s.start_time, s.end_time, s.venue, s.city, COALESCE(json_agg(json_build_object('event_skillset_id', m.event_skillset_id, 'skillset_id', m.skillset_id, 'skillset_name', ms.skillset_name, 'required_count', m.required_count)) FILTER (WHERE m.event_skillset_id IS NOT NULL), '[]'::json) AS skillsets
                FROM det_event_schedule s
                LEFT JOIN map_event_skillset m ON m.event_schedule_id = s.event_schedule_id AND m.status = TRUE
                LEFT JOIN mst_skillset ms ON ms.skillset_id = m.skillset_id
                WHERE s.event_id = $1 AND s.status = TRUE
                GROUP BY s.event_schedule_id
                ORDER BY s.tentative_date, s.start_time`,
                [event_id]
            );
            return res.status(200).json({ status: true, message: "Event schedules fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch event schedules" });
        }
    },

    async respondToEventRequest(req, res) {
        try {
            const { event_team_assignment_id, assignment_status, rejection_reason } = req.body;
            const existing = await query(
                `SELECT event_team_assignment_id, assignment_status
                FROM det_event_team_assignment
                WHERE event_team_assignment_id = $1 AND status = TRUE`,
                [event_team_assignment_id]
            );
            if (!existing.rows.length) {
                return res.status(404).json({ status: false, message: "Assignment not found" });
            }
            if (existing.rows[0].assignment_status !== "pending") {
                return res.status(400).json({ status: false, message: "Request already responded" });
            }
            const { rows } = await query(
                `UPDATE det_event_team_assignment
                SET assignment_status = $1, rejection_reason = $2, responded_at = NOW()
                WHERE event_team_assignment_id = $3
                RETURNING event_team_assignment_id, event_team_id, user_id, assignment_status, rejection_reason, responded_at`,
                [assignment_status, assignment_status === "rejected" ? rejection_reason : null, event_team_assignment_id]
            );

            const { rows: mailRows } = await query(
                `SELECT a.event_team_assignment_id, a.assignment_status, a.rejection_reason, a.responded_at, CONCAT_WS(' ', member.first_name, member.middle_name, member.last_name) AS user_name, assigner.email AS assigned_by_email, CONCAT_WS(' ', assigner.first_name, assigner.middle_name, assigner.last_name) AS assigned_by_name, t.team_name, t.departure_time, t.event_time, s.tentative_date, s.venue, s.city, s.shift, s.start_time, s.end_time, e.event_name, e.event_type, e.occasion
                FROM det_event_team_assignment a
                JOIN user_details member ON member.id = a.user_id
                LEFT JOIN user_details assigner ON assigner.id = a.assigned_by
                JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                JOIN hdr_event e ON e.event_id = s.event_id
                WHERE a.event_team_assignment_id = $1`,
                [event_team_assignment_id]
            );

            let mailStatus = null;
            // try {
            //     mailStatus = await sendTeamResponseEmail({ assignment: mailRows[0] });
            // } catch (mailError) {
            //     console.error("Team response mail failed:", mailError);
            //     mailStatus = { sent: false, error: mailError.message };
            // }

            return res.status(200).json({ status: true, message: `Request ${assignment_status} successfully`, data: { ...rows[0], mail_status: mailStatus } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to respond to event request" });
        }
    },

    async getUserEventRequests(req, res) {
        try {
            const { user_id } = req.user
            const { rows } = await query(
                `SELECT a.event_team_assignment_id, a.assignment_status, a.rejection_reason, a.is_group_photo, a.assigned_at, a.responded_at, t.event_team_id, t.team_name, t.departure_time, t.event_time, s.event_schedule_id, s.venue, s.city, s.shift, s.start_time, s.end_time, s.tentative_date, e.event_id, e.event_name, e.event_type, e.event_status
                FROM det_event_team_assignment a
                JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                JOIN hdr_event e ON e.event_id = s.event_id
                WHERE a.user_id = $1 AND a.status = TRUE AND e.status = TRUE
                ORDER BY s.tentative_date DESC, a.assigned_at DESC`,
                [user_id]
            );
            return res.status(200).json({ status: true, message: "User event requests fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch user event requests" });
        }
    },

    async getAllTeamMembers(req, res) {
        try {
            const { rows } = await query(
                `SELECT u.id AS user_id, u.first_name, u.last_name, u.email, u.phone_number, u.whatsapp_number, u.employment_type, u.title, u.joining_date, r.role_name, d.department_name, EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.joining_date))::int AS experience, COUNT(DISTINCT a.event_team_assignment_id) FILTER (WHERE a.assignment_status = 'accepted')::int AS total_accepted_events, CASE WHEN COUNT(DISTINCT a.event_team_assignment_id) FILTER (WHERE a.assignment_status = 'accepted' AND s.tentative_date = CURRENT_DATE) > 0 THEN 'On Event' ELSE 'Available' END AS availability_status, COALESCE(array_agg(DISTINCT ms.skillset_name) FILTER (WHERE ms.skillset_name IS NOT NULL), ARRAY[]::citext[]) AS skillsets
                FROM user_details u
                LEFT JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
                LEFT JOIN mst_role r ON r.role_id = ur.role_id
                LEFT JOIN mst_department d ON d.department_id = ur.department_id
                LEFT JOIN map_skillset_user su ON su.user_id = u.id AND su.status = TRUE
                LEFT JOIN mst_skillset ms ON ms.skillset_id = su.skillset_id
                LEFT JOIN det_event_team_assignment a ON a.user_id = u.id AND a.status = TRUE
                LEFT JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                LEFT JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                WHERE u.status = TRUE
                GROUP BY u.id, r.role_name, d.department_name
                ORDER BY u.created_at DESC`,
            );
            return res.status(200).json({ status: true, message: "Team members fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch team members" });
        }
    },

    async getAvailableTeamMembers(req, res) {
        try {
            const { event_id, event_schedule_id } = req.query;
            const { rows: scheduleRows } = await query(
                `SELECT event_schedule_id, tentative_date
                FROM det_event_schedule
                WHERE event_id = $1 AND event_schedule_id = $2 AND status = TRUE`,
                [event_id, event_schedule_id]
            );
            if (!scheduleRows.length) {
                return res.status(404).json({ status: false, message: "Event schedule not found" });
            }

            const { rows } = await query(
                `WITH target AS (
                    SELECT event_schedule_id, event_id, tentative_date
                    FROM det_event_schedule
                    WHERE event_id = $1 AND event_schedule_id = $2 AND status = TRUE
                )
                SELECT u.id AS user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, u.email, r.role_name, COALESCE(array_agg(DISTINCT ms.skillset_name) FILTER (WHERE ms.skillset_name IS NOT NULL), ARRAY[]::citext[]) AS skillsets
                FROM user_details u
                JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
                JOIN mst_role r ON r.role_id = ur.role_id
                LEFT JOIN map_skillset_user su ON su.user_id = u.id AND su.status = TRUE
                LEFT JOIN mst_skillset ms ON ms.skillset_id = su.skillset_id
                CROSS JOIN target
                WHERE u.status = TRUE AND (
                    LOWER(r.role_name) = 'assistant' OR EXISTS (
                        SELECT 1
                        FROM map_event_skillset em
                        WHERE em.event_id = target.event_id AND em.event_schedule_id = target.event_schedule_id AND em.skillset_id = su.skillset_id AND em.status = TRUE
                    )
                ) AND NOT EXISTS (
                    SELECT 1
                    FROM det_event_team_assignment a
                    JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                    JOIN det_event_schedule busy ON busy.event_schedule_id = t.event_schedule_id
                    WHERE a.user_id = u.id AND a.status = TRUE AND a.assignment_status IN ('pending', 'accepted') AND busy.tentative_date::date = target.tentative_date::date
                ) AND NOT EXISTS (
                    SELECT 1
                    FROM trn_user_leave ul
                    WHERE ul.user_id = u.id AND COALESCE(ul.status, TRUE) = TRUE AND LOWER(TRIM(ul.leave_status::text)) = 'approved' AND target.tentative_date::date BETWEEN ul.start_date::date AND ul.end_date::date
                )
                GROUP BY u.id, r.role_name
                ORDER BY u.first_name, u.last_name`,
                [event_id, event_schedule_id]
            );
            return res.status(200).json({ status: true, message: "Available team members fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch available team members" });
        }
    },

    async getAssignedTeamMembers(req, res) {
        try {
            const { event_id } = req.params;
            const { rows } = await query(
                `SELECT a.event_team_assignment_id, a.user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, u.employment_type, a.assignment_status, a.rejection_reason, a.is_group_photo, t.event_team_id, t.team_name, s.event_schedule_id, s.tentative_date
                FROM det_event_team_assignment a
                JOIN user_details u ON u.id = a.user_id
                JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
                WHERE s.event_id = $1 AND a.status = TRUE
                ORDER BY CASE a.assignment_status WHEN 'accepted' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, u.first_name`,
                [event_id]
            );
            return res.status(200).json({ status: true, message: "Assigned team members fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch assigned team members" });
        }
    },

    async markGroupPhoto(req, res) {
        try {
            const { event_team_assignment_id } = req.body;
            const { rows } = await query(
                `UPDATE det_event_team_assignment
                SET is_group_photo = TRUE, responded_at = COALESCE(responded_at, NOW())
                WHERE event_team_assignment_id = $1
                RETURNING event_team_assignment_id, event_team_id, user_id, is_group_photo`,
                [event_team_assignment_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Team assignment not found" });
            }
            return res.status(200).json({ status: true, message: "Group photo marked successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to mark group photo" });
        }
    },

    async updateTeamAndAssignUsers(req, res) {
        let client;
        try {
            const { event_team_id } = req.params;
            const { team_name, departure_time, event_time, status, users = [] } = req.body;
            const updatedBy = actorId(req);
            client = await pool.connect();
            await client.query("BEGIN");

            const { rows } = await client.query(
                `UPDATE hdr_event_team
                SET team_name = COALESCE($1, team_name), departure_time = COALESCE($2, departure_time), event_time = COALESCE($3, event_time), status = COALESCE($4, status), updated_by = $5, updated_at = NOW()
                WHERE event_team_id = $6
                RETURNING event_team_id, team_name, event_schedule_id, departure_time, event_time, status, updated_at`,
                [team_name ?? null, departure_time ?? null, event_time ?? null, status ?? null, updatedBy, event_team_id]
            );
            if (!rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Team not found" });
            }

            await client.query(
                `UPDATE det_event_team_assignment
                SET status = FALSE
                WHERE event_team_id = $1 AND NOT (user_id = ANY($2::bigint[]))`,
                [event_team_id, users]
            );
            for (const userId of users) {
                await client.query(
                    `INSERT INTO det_event_team_assignment (event_team_id, user_id, assigned_by)
                    VALUES ($1,$2,$3)
                    ON CONFLICT (event_team_id, user_id) DO UPDATE
                    SET status = TRUE, assigned_by = EXCLUDED.assigned_by, assigned_at = NOW(), assignment_status = CASE WHEN det_event_team_assignment.status = FALSE THEN 'pending' ELSE det_event_team_assignment.assignment_status END`,
                    [event_team_id, userId, updatedBy]
                );
            }

            await client.query("COMMIT");
            return res.status(200).json({ status: true, message: "Team updated successfully", data: rows[0] });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to update team" });
        } finally {
            if (client) client.release();
        }
    },
};

export default TEAM;
