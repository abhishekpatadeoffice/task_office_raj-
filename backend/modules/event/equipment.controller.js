import PDFDocument from "pdfkit";
import XLSX from "xlsx-js-style";
import query, { pool } from "../../util/db.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;
const formatDateInput = (value) => new Date(value).toISOString().slice(0, 10);
const formatDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";
const formatValue = (value) => value || "";

const fetchScheduledEquipmentDetails = async ({ event_schedule_id, scheduled_date }) => {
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
        `SELECT e.event_id, e.event_name, e.occasion, e.event_type, s.event_schedule_id, s.tentative_date, s.venue, s.city, s.shift, s.start_time AS schedule_start_time, s.end_time AS schedule_end_time, t.event_team_id, t.team_name, t.departure_time, t.event_time, a.event_team_assignment_id, a.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS member_name, u.email, u.phone_number, a.assignment_status AS team_assignment_status, a.is_group_photo, ea.event_equipment_assignment_id, ea.equipment_id, eq.equipment_name, eq.category AS equipment_category, eq.brand, eq.model, eq.serial_no, ea.qty, ea.start_date AS equipment_start_date, ea.start_time AS equipment_start_time, ea.end_date AS equipment_end_date, ea.end_time AS equipment_end_time, ea.assignment_status AS equipment_assignment_status, ea.assigned_at, ea.returned_at
        FROM det_event_team_assignment a
        JOIN hdr_event_team t ON t.event_team_id = a.event_team_id
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
        JOIN hdr_event e ON e.event_id = s.event_id
        JOIN user_details u ON u.id = a.user_id
        LEFT JOIN det_event_equipment_assignment ea ON ea.event_team_assignment_id = a.event_team_assignment_id AND ea.status = TRUE
        LEFT JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY e.event_name, s.tentative_date, t.team_name, u.first_name, u.last_name, eq.equipment_name`,
        values
    );

    return rows;
};

const buildEquipmentExcelRows = (rows) => rows.map((row) => ({
    "Event Name": row.event_name,
    "Occasion": row.occasion,
    "Event Type": row.event_type,
    "Schedule Date": formatDate(row.tentative_date),
    "Venue": row.venue,
    "City": row.city,
    "Shift": row.shift,
    "Schedule Start Time": row.schedule_start_time,
    "Schedule End Time": row.schedule_end_time,
    "Team Name": row.team_name,
    "Departure Time": row.departure_time,
    "Event Time": row.event_time,
    "Member Name": row.member_name,
    "Member Email": row.email,
    "Member Phone": row.phone_number,
    "Member Status": row.team_assignment_status,
    "Group Photo": row.is_group_photo ? "Yes" : "No",
    "Equipment Name": row.equipment_name,
    "Equipment Category": row.equipment_category,
    "Brand": row.brand,
    "Model": row.model,
    "Serial No": row.serial_no,
    "Qty": row.qty,
    "Equipment Start Date": formatDate(row.equipment_start_date),
    "Equipment Start Time": row.equipment_start_time,
    "Equipment End Date": formatDate(row.equipment_end_date),
    "Equipment End Time": row.equipment_end_time,
    "Equipment Status": row.equipment_assignment_status,
    "Assigned At": row.assigned_at ? new Date(row.assigned_at).toISOString().slice(0, 19).replace("T", " ") : "",
    "Returned At": row.returned_at ? new Date(row.returned_at).toISOString().slice(0, 19).replace("T", " ") : ""
}));

const buildGroupedEquipmentDetails = (rows) => {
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
                schedule_start_time: row.schedule_start_time,
                schedule_end_time: row.schedule_end_time,
                teams: new Map()
            });
        }

        const event = eventMap.get(eventKey);
        if (!event.teams.has(row.event_team_id)) {
            event.teams.set(row.event_team_id, {
                team_name: row.team_name,
                departure_time: row.departure_time,
                event_time: row.event_time,
                members: new Map()
            });
        }

        const team = event.teams.get(row.event_team_id);
        if (!team.members.has(row.event_team_assignment_id)) {
            team.members.set(row.event_team_assignment_id, {
                member_name: row.member_name,
                email: row.email,
                phone_number: row.phone_number,
                team_assignment_status: row.team_assignment_status,
                is_group_photo: row.is_group_photo,
                equipments: []
            });
        }

        if (row.event_equipment_assignment_id) {
            team.members.get(row.event_team_assignment_id).equipments.push(row);
        }
    }

    return Array.from(eventMap.values()).map((event) => ({
        ...event,
        teams: Array.from(event.teams.values()).map((team) => ({
            ...team,
            members: Array.from(team.members.values())
        }))
    }));
};

const renderEquipmentPdf = (rows) => new Promise((resolve) => {
    const doc = new PDFDocument({ margin: 35, size: "A4", layout: "landscape" });
    const chunks = [];
    const pageLeft = doc.page.margins.left;
    const pageRight = doc.page.width - doc.page.margins.right;
    const contentWidth = pageRight - pageLeft;
    const tableColumns = [
        { label: "Member", key: "member_name", width: 115 },
        { label: "Status", key: "team_assignment_status", width: 58 },
        { label: "Photo", key: "group_photo", width: 42 },
        { label: "Equipment", key: "equipment_name", width: 130 },
        { label: "Serial", key: "serial_no", width: 85 },
        { label: "Qty", key: "qty", width: 35 },
        { label: "Start Date", key: "equipment_start_date", width: 75 },
        { label: "Start", key: "equipment_start_time", width: 55 },
        { label: "End Date", key: "equipment_end_date", width: 75 },
        { label: "End", key: "equipment_end_time", width: 55 },
        { label: "Eq Status", key: "equipment_assignment_status", width: 47 }
    ];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    const addPageIfNeeded = (height = 40) => {
        if (doc.y + height > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
            doc.y = doc.page.margins.top;
            return true;
        }
        return false;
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
        doc.font("Helvetica-Bold").fontSize(8).fillColor("#172033");
        for (const column of tableColumns) {
            doc.text(column.label, x + 4, y + 7, { width: column.width - 8, align: "left" });
            x += column.width;
        }
        doc.y = y + 26;
    };

    const drawTableRow = (row) => {
        if (addPageIfNeeded(32)) {
            drawTableHeader();
        }
        const data = {
            ...row,
            group_photo: row.is_group_photo ? "Yes" : "No",
            equipment_start_date: formatDate(row.equipment_start_date),
            equipment_end_date: formatDate(row.equipment_end_date)
        };
        const y = doc.y;
        let x = pageLeft;
        const rowHeight = 28;

        doc.rect(pageLeft, y - 2, contentWidth, rowHeight).strokeColor("#E1E7EF").lineWidth(0.5).stroke();
        doc.font("Helvetica").fontSize(7).fillColor("#263238");
        for (const column of tableColumns) {
            doc.text(formatValue(data[column.key]), x + 4, y + 8, { width: column.width - 8, height: 14, ellipsis: true });
            x += column.width;
            if (x < pageLeft + contentWidth) {
                doc.moveTo(x, y).lineTo(x, y + rowHeight).strokeColor("#D9E2EC").stroke();
            }
        }
        doc.y = y + rowHeight;
    };

    doc.font("Helvetica-Bold").fontSize(18).fillColor("#172033").text("Scheduled Equipment Details", pageLeft, doc.y, { width: contentWidth, align: "left" });
    doc.moveDown(0.35);
    doc.strokeColor("#D7DEE8").lineWidth(1).moveTo(pageLeft, doc.y).lineTo(pageRight, doc.y).stroke();
    doc.moveDown(0.8);

    const grouped = buildGroupedEquipmentDetails(rows);
    if (!grouped.length) {
        doc.font("Helvetica").fontSize(11).fillColor("#263238").text("No equipment details found for the selected schedule/date.", pageLeft, doc.y, { width: contentWidth });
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
        drawKeyValueLine([{ key: "Shift", value: formatValue(event.shift) }, { key: "Start Time", value: formatValue(event.schedule_start_time) }, { key: "End Time", value: formatValue(event.schedule_end_time) }]);
        doc.moveDown(0.45);

        for (const team of event.teams) {
            addPageIfNeeded(95);
            drawSectionTitle("Team Details");
            drawKeyValueLine([{ key: "Team Name", value: formatValue(team.team_name) }, { key: "Departure Time", value: formatValue(team.departure_time) }, { key: "Event Time", value: formatValue(team.event_time) }]);
            doc.moveDown(0.25);
            drawTableHeader();

            for (const member of team.members) {
                if (!member.equipments.length) {
                    drawTableRow({ ...member, equipment_name: "No equipment assigned" });
                    continue;
                }

                for (const equipment of member.equipments) {
                    drawTableRow({ ...equipment, member_name: member.member_name, team_assignment_status: member.team_assignment_status, is_group_photo: member.is_group_photo });
                }
            }

            doc.moveDown(0.8);
        }

        doc.moveDown(0.5);
    }

    doc.end();
});

const EQUIPMENT = {
    async assignEquipmentToUser(req, res) {
        let client;
        try {
            const { event_team_assignment_id, start_date, start_time, end_date, end_time, equipments } = req.body;
            const assignedBy = actorId(req);
            const assignment = await query(
                `SELECT event_team_assignment_id
                FROM det_event_team_assignment
                WHERE event_team_assignment_id = $1 AND status = TRUE`,
                [event_team_assignment_id]
            );
            if (!assignment.rows.length) {
                return res.status(404).json({ status: false, message: "Team assignment not found" });
            }

            client = await pool.connect();
            await client.query("BEGIN");
            for (const item of equipments) {
                const equipment = await client.query(
                    `SELECT equipment_id
                    FROM mst_equipment
                    WHERE equipment_id = $1 AND status = TRUE`,
                    [item.equipment_id]
                );
                if (!equipment.rows.length) {
                    await client.query("ROLLBACK");
                    return res.status(404).json({ status: false, message: `Equipment ${item.equipment_id} not found` });
                }
                await client.query(
                    `INSERT INTO det_event_equipment_assignment (event_team_assignment_id, equipment_id, qty, start_date, start_time, end_date, end_time, assignment_status, assigned_by)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,'Assigned',$8)
                    ON CONFLICT (event_team_assignment_id, equipment_id) DO UPDATE
                    SET qty = EXCLUDED.qty, start_date = EXCLUDED.start_date, start_time = EXCLUDED.start_time, end_date = EXCLUDED.end_date, end_time = EXCLUDED.end_time, assignment_status = 'Assigned', assigned_by = EXCLUDED.assigned_by, assigned_at = NOW(), returned_at = NULL, status = TRUE`,
                    [event_team_assignment_id, item.equipment_id, item.qty, item.start_date || start_date || null, item.start_time || start_time || null, item.end_date || end_date || null, item.end_time || end_time || null, assignedBy]
                );
            }
            await client.query("COMMIT");
            return res.status(200).json({ status: true, message: "Equipment assigned successfully", data: { event_team_assignment_id, assigned_equipment: equipments.length } });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to assign equipment" });
        } finally {
            if (client) client.release();
        }
    },

    async getUsersWithAssignedEquipment(req, res) {
        try {
            const { event_team_id } = req.params;
            const { rows } = await query(
                `SELECT a.event_team_assignment_id, a.user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, u.email, a.assignment_status AS team_assignment_status, COALESCE(json_agg(json_build_object('event_equipment_assignment_id', ea.event_equipment_assignment_id, 'equipment_id', ea.equipment_id, 'equipment', to_jsonb(e), 'qty', ea.qty, 'start_date', ea.start_date, 'start_time', ea.start_time, 'end_date', ea.end_date, 'end_time', ea.end_time, 'assignment_status', ea.assignment_status, 'assigned_at', ea.assigned_at, 'returned_at', ea.returned_at)) FILTER (WHERE ea.event_equipment_assignment_id IS NOT NULL), '[]'::json) AS equipments
                FROM det_event_team_assignment a
                JOIN user_details u ON u.id = a.user_id
                LEFT JOIN det_event_equipment_assignment ea ON ea.event_team_assignment_id = a.event_team_assignment_id AND ea.status = TRUE
                LEFT JOIN mst_equipment e ON e.equipment_id = ea.equipment_id
                WHERE a.event_team_id = $1 AND a.status = TRUE
                GROUP BY a.event_team_assignment_id, u.id
                ORDER BY u.first_name, u.last_name`,
                [event_team_id]
            );
            return res.status(200).json({ status: true, message: "Users with assigned equipment fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch assigned equipment" });
        }
    },

    async getAvailableEquipmentByUser(req, res) {
        try {
            
            const { start_date = null, start_time = null, end_date = null, end_time = null,user_id } = req.body ;
            const { rows } = await query(
                `SELECT DISTINCT e.*, COALESCE(assigned.assigned_qty, 0)::bigint AS assigned_qty, GREATEST(e.total_quantity - COALESCE(assigned.assigned_qty, 0), 0)::bigint AS available_qty, (COALESCE(assigned.assigned_qty, 0) < e.total_quantity) AS is_available, CASE WHEN COALESCE(assigned.assigned_qty, 0) >= e.total_quantity THEN assigned.unavailable_till_date ELSE NULL END AS unavailable_till_date, CASE WHEN COALESCE(assigned.assigned_qty, 0) >= e.total_quantity THEN assigned.unavailable_till_time ELSE NULL END AS unavailable_till_time
                FROM map_skillset_user su
                JOIN map_skillset_equipment se ON se.skillset_id = su.skillset_id AND se.status = TRUE
                JOIN mst_equipment e ON e.equipment_id = se.equipment_id AND e.status = TRUE
                LEFT JOIN LATERAL (
                    SELECT SUM(a.qty) AS assigned_qty, MAX(a.end_date) AS unavailable_till_date, (ARRAY_AGG(a.end_time ORDER BY a.end_date DESC NULLS LAST, a.end_time DESC NULLS LAST))[1] AS unavailable_till_time
                    FROM det_event_equipment_assignment a
                    WHERE a.equipment_id = e.equipment_id AND a.status = TRUE AND a.assignment_status = 'Assigned' AND a.returned_at IS NULL AND (
                        $2::date IS NULL OR $4::date IS NULL OR (
                            (COALESCE(a.start_date, DATE '1900-01-01') + COALESCE(a.start_time, TIME '00:00')) <= ($4::date + COALESCE($5::time, TIME '23:59:59'))
                            AND
                            (COALESCE(a.end_date, DATE '9999-12-31') + COALESCE(a.end_time, TIME '23:59:59')) >= ($2::date + COALESCE($3::time, TIME '00:00'))
                        )
                    )
                ) assigned ON TRUE
                WHERE su.user_id = $1 AND su.status = TRUE
                ORDER BY e.equipment_id`,
                [user_id, start_date || null, start_time || null, end_date || null, end_time || null]
            );
            return res.status(200).json({ status: true, message: "Available equipment fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch available equipment" });
        }
    },

    async downloadScheduledEquipmentDetailsExcel(req, res) {
        try {
            const { event_schedule_id, scheduled_date } = req.body;
            const rows = await fetchScheduledEquipmentDetails({ event_schedule_id, scheduled_date });
            const excelRows = buildEquipmentExcelRows(rows);
            const headers = [
                "Event Name",
                "Occasion",
                "Event Type",
                "Schedule Date",
                "Venue",
                "City",
                "Shift",
                "Schedule Start Time",
                "Schedule End Time",
                "Team Name",
                "Departure Time",
                "Event Time",
                "Member Name",
                "Member Email",
                "Member Phone",
                "Member Status",
                "Group Photo",
                "Equipment Name",
                "Equipment Category",
                "Brand",
                "Model",
                "Serial No",
                "Qty",
                "Equipment Start Date",
                "Equipment Start Time",
                "Equipment End Date",
                "Equipment End Time",
                "Equipment Status",
                "Assigned At",
                "Returned At"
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

            const cellBorder = {
                top: { style: "thin", color: { rgb: "D9E2EC" } },
                bottom: { style: "thin", color: { rgb: "D9E2EC" } },
                left: { style: "thin", color: { rgb: "D9E2EC" } },
                right: { style: "thin", color: { rgb: "D9E2EC" } }
            };
            const range = XLSX.utils.decode_range(worksheet["!ref"]);
            for (let rowIndex = 1; rowIndex <= range.e.r; rowIndex++) {
                for (let columnIndex = 0; columnIndex <= range.e.c; columnIndex++) {
                    const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
                    if (!worksheet[cellRef]) continue;
                    worksheet[cellRef].s = {
                        border: cellBorder,
                        alignment: { vertical: "center", wrapText: true },
                        fill: { fgColor: { rgb: rowIndex % 2 === 0 ? "F7FAFC" : "FFFFFF" } }
                    };
                }
            }

            worksheet["!cols"] = headers.map((header) => {
                const maxContentLength = excelRows.reduce((max, row) => Math.max(max, String(row[header] || "").length), header.length);
                return { wch: Math.min(Math.max(maxContentLength + 2, 14), 32) };
            });
            worksheet["!rows"] = [{ hpt: 24 }, ...excelRows.map(() => ({ hpt: 30 }))];

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Equipment Details");
            const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
            const fileDate = scheduled_date ? formatDateInput(scheduled_date) : `schedule_${event_schedule_id}`;

            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", `attachment; filename="scheduled_equipment_details_${fileDate}.xlsx"`);

            return res.status(200).send(buffer);
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to download equipment details excel" });
        }
    },

    async downloadScheduledEquipmentDetailsPdf(req, res) {
        try {
            const { event_schedule_id, scheduled_date } = req.body;
            const rows = await fetchScheduledEquipmentDetails({ event_schedule_id, scheduled_date });
            const buffer = await renderEquipmentPdf(rows);
            const fileDate = scheduled_date ? formatDateInput(scheduled_date) : `schedule_${event_schedule_id}`;

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="scheduled_equipment_details_${fileDate}.pdf"`);

            return res.status(200).send(buffer);
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to download equipment details pdf" });
        }
    }
};

export default EQUIPMENT;
