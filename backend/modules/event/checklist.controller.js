
import query, { pool } from "../../util/db.js";

const prod_path = "attachment/";


const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;

const fileRecords = (files = [], bodyFiles = []) => [
    ...bodyFiles,
    ...files.map((file) => ({ file_name: file.filename, file_url: `${prod_path}/${file.filename}` }))
];

const itemAttachmentFiles = (req, index) => req.files?.[`item_attachments_${index}`] || req.files?.[`item_attachments[${index}]`] || req.files?.[`sub_attachments_${index}`] || req.files?.[`sub_attachments[${index}]`] || (req.files?.item_attachments?.[index] ? [req.files.item_attachments[index]] : []) || (req.files?.sub_attachments?.[index] ? [req.files.sub_attachments[index]] : []);

const addAttachments = async (client, { checklistId = null, checklistItemId = null, attachments = [], uploadedBy }) => {
    for (const attachment of attachments) {
        await client.query(
            `INSERT INTO det_checklist_attachment (checklist_id, checklist_item_id, file_name, file_url, uploaded_by) VALUES ($1,$2,$3,$4,$5)`,
            [checklistId, checklistItemId, attachment.file_name || null, attachment.file_url, uploadedBy]
        );
    }
};

const CHECKLIST = {
    async createChecklist(req, res) {
        let client;
        try {
            const { event_id, checklist_name, description, is_predefined = false, checklist_status = "Pending", items = [], attachments = [] } = req.body;
            const createdBy = actorId(req);

            const { rows: eventRows } = await query(`SELECT event_id FROM hdr_event WHERE event_id = $1 AND status = TRUE`, [event_id]);
            if (!eventRows.length) {
                return res.status(404).json({ status: false, message: "Event not found" });
            }

            client = await pool.connect();
            await client.query("BEGIN");

            const { rows } = await client.query(
                `INSERT INTO hdr_checklist (event_id, checklist_name, description, is_predefined, checklist_status, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING checklist_id, event_id, checklist_name, description, is_predefined, checklist_status, completed_at, status, created_by, created_at`,
                [event_id, checklist_name, description || null, is_predefined, checklist_status, createdBy]
            );
            const checklist = rows[0];

            await addAttachments(client, {
                checklistId: checklist.checklist_id,
                attachments: fileRecords(req.files?.attachments, attachments),
                uploadedBy: createdBy
            });
            for (const [index, item] of items.entries()) {
                const { rows: itemRows } = await client.query(
                    `INSERT INTO det_checklist_item (checklist_id, item_name, description, item_status, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING checklist_item_id`,
                    [checklist.checklist_id, item.item_name, item.description || null, item.item_status || "Pending", createdBy]
                );
                await addAttachments(client, {
                    checklistItemId: itemRows[0].checklist_item_id,
                    attachments: fileRecords(itemAttachmentFiles(req, index), item.attachments || []),
                    uploadedBy: createdBy
                });
            }

            await client.query("COMMIT");
            return res.status(201).json({ status: true, message: "Checklist created successfully", data: checklist });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to create checklist" });
        } finally {
            if (client) client.release();
        }
    },

    async getChecklistByEvent(req, res) {
        try {
            const { event_id } = req.params;
            const { page = 1, limit = 10, search = "" } = req.body;
            const offset = (page - 1) * limit;
            const searchValue = `%${search.trim()}%`;

            const { rows: countRows } = await query(
                `SELECT COUNT(*)::int AS total FROM hdr_checklist c WHERE c.event_id = $1 AND EXISTS (SELECT 1 FROM hdr_event ev WHERE ev.event_id = c.event_id AND ev.status = TRUE) AND ($2 = '%%' OR c.checklist_name ILIKE $2 OR c.description ILIKE $2 OR c.checklist_status ILIKE $2)`,
                [event_id, searchValue]
            );
            const total = countRows[0].total;
            const { rows } = await query(
                `SELECT c.checklist_id, c.event_id, c.checklist_name, c.description, c.is_predefined, c.checklist_status, c.completed_at, c.status, c.created_by, c.created_at, c.updated_by, c.updated_at, e.event_name, mc.customer_name, 
                COALESCE((SELECT json_agg(json_build_object('checklist_attachment_id', a.checklist_attachment_id, 'file_name', a.file_name, 'file_url', a.file_url, 'uploaded_by', a.uploaded_by, 'uploaded_at', a.uploaded_at)) FROM det_checklist_attachment a WHERE a.checklist_id = c.checklist_id AND a.status = TRUE), '[]'::json) AS attachments, 
                COALESCE((SELECT json_agg(json_build_object('checklist_item_id', i.checklist_item_id, 'item_name', i.item_name, 'description', i.description, 'item_status', i.item_status, 'completed_at', i.completed_at, 'status', i.status, 'attachments', 
                COALESCE((SELECT json_agg(json_build_object('checklist_attachment_id', ia.checklist_attachment_id, 'file_name', ia.file_name, 'file_url', ia.file_url, 'uploaded_by', ia.uploaded_by, 'uploaded_at', ia.uploaded_at)) FROM det_checklist_attachment ia WHERE ia.checklist_item_id = i.checklist_item_id AND ia.status = TRUE), '[]'::json)) ORDER BY i.checklist_item_id) FROM det_checklist_item i WHERE i.checklist_id = c.checklist_id AND i.status = TRUE), '[]'::json) AS items 
                FROM hdr_checklist c 
                LEFT JOIN hdr_event e ON e.event_id = c.event_id 
                LEFT JOIN mst_customer mc ON mc.customer_id = e.customer_id 
                WHERE c.event_id = $1 AND e.status = TRUE AND ($2 = '%%' OR c.checklist_name ILIKE $2 OR c.description ILIKE $2 OR c.checklist_status ILIKE $2) 
                ORDER BY c.checklist_id DESC LIMIT $3 OFFSET $4`,
                [event_id, searchValue, limit, offset]
            );

            return res.status(200).json({
                status: true,
                message: rows.length ? "Checklists fetched successfully" : "No checklist found",
                data: rows,
                pagination: { total, page, limit, total_pages: Math.ceil(total / limit), has_next_page: page * limit < total, has_previous_page: page > 1 }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch checklists" });
        }
    },

    async getChecklistByID(req, res) {
        try {
            const { checklist_id } = req.params;
            const { rows } = await query(
                `SELECT c.checklist_id, c.event_id, c.checklist_name, c.description, c.is_predefined, c.checklist_status, c.completed_at, c.status, c.created_by, c.created_at, c.updated_by, c.updated_at, COALESCE(ca.attachments, '[]'::json) AS attachments, COALESCE(ci.items, '[]'::json) AS items 
                FROM hdr_checklist c 
                LEFT JOIN LATERAL (SELECT json_agg(json_build_object('checklist_attachment_id', a.checklist_attachment_id, 'file_name', a.file_name, 'file_url', a.file_url, 'uploaded_by', a.uploaded_by, 'uploaded_at', a.uploaded_at) ORDER BY a.checklist_attachment_id) AS attachments FROM det_checklist_attachment a WHERE a.checklist_id = c.checklist_id AND COALESCE(a.status, TRUE) = TRUE) ca ON TRUE 
                LEFT JOIN LATERAL (SELECT json_agg(json_build_object('checklist_item_id', i.checklist_item_id, 'item_name', i.item_name, 'description', i.description, 'item_status', i.item_status, 'completed_at', i.completed_at, 'status', i.status, 'attachments', COALESCE(ia.attachments, '[]'::json)) ORDER BY i.checklist_item_id) AS items FROM det_checklist_item i LEFT JOIN LATERAL (SELECT json_agg(json_build_object('checklist_attachment_id', a.checklist_attachment_id, 'file_name', a.file_name, 'file_url', a.file_url, 'uploaded_by', a.uploaded_by, 'uploaded_at', a.uploaded_at) ORDER BY a.checklist_attachment_id) AS attachments FROM det_checklist_attachment a WHERE a.checklist_item_id = i.checklist_item_id AND COALESCE(a.status, TRUE) = TRUE) ia ON TRUE WHERE i.checklist_id = c.checklist_id AND COALESCE(i.status, TRUE) = TRUE) ci ON TRUE 
                WHERE c.checklist_id = $1`,
                [checklist_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Checklist not found" });
            }
            return res.status(200).json({ status: true, message: "Checklist fetched successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch checklist" });
        }
    },



    async getEventFullDetails(req, res) {
        try {
            const { event_id } = req.params;
            const { rows } = await query(
                `SELECT e.event_id, e.event_name, e.category, e.event_type, e.occasion, e.event_budget, e.event_status, e.created_at, c.customer_id, c.customer_name, c.phone_number, c.email, c.addresses, c.family_details FROM hdr_event e JOIN mst_customer c ON c.customer_id = e.customer_id WHERE e.event_id = $1 AND e.status = TRUE`,
                [event_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Event not found" });
            }
            const [scheduleResult, checklistResult] = await Promise.all([
                query(`SELECT event_schedule_id, venue, city, tentative_date, shift, start_time, end_time, dress_code, status FROM det_event_schedule WHERE event_id = $1 ORDER BY tentative_date, start_time`, [event_id]),
                query(`SELECT checklist_id, checklist_name, description, is_predefined, checklist_status, completed_at, status, created_at FROM hdr_checklist WHERE event_id = $1 ORDER BY created_at`, [event_id])
            ]);
            return res.status(200).json({
                status: true,
                message: "Event checklist details fetched successfully",
                data: { event: rows[0], schedules: scheduleResult.rows, checklists: checklistResult.rows }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch event checklist details" });
        }
    },

    async checklistAction(req, res) {
        try {
            const { checklist_id, checklist_item_id, item_status } = req.body;
            const updatedBy = actorId(req);

            if (checklist_item_id) {
                const { rows } = await query(
                    `UPDATE det_checklist_item SET item_status = $1::citext, completed_at = CASE WHEN $1::citext = 'Completed'::citext THEN NOW() ELSE NULL END, updated_by = $2, updated_at = NOW() WHERE checklist_item_id = $3 RETURNING checklist_item_id, checklist_id, item_name, item_status, completed_at`,
                    [item_status, updatedBy, checklist_item_id]
                );
                if (!rows.length) {
                    return res.status(404).json({ status: false, message: "Checklist item not found" });
                }
                await query(`UPDATE hdr_checklist SET checklist_status = CASE WHEN EXISTS (SELECT 1 FROM det_checklist_item WHERE checklist_id = $1 AND status = TRUE AND item_status != 'Pending') THEN 'In Progress' ELSE checklist_status END, updated_by = $2, updated_at = NOW() WHERE checklist_id = $1 AND checklist_status != 'Completed'`, [rows[0].checklist_id, updatedBy]);
                return res.status(200).json({ status: true, message: "Checklist item updated successfully", data: rows[0] });
            }

            const { rows: pendingItems } = await query(
                `SELECT checklist_item_id, item_name, item_status FROM det_checklist_item WHERE checklist_id = $1 AND status = TRUE AND item_status != 'Completed'`,
                [checklist_id]
            );
            if (pendingItems.length) {
                return res.status(400).json({ status: false, message: "Complete all checklist items first", pending_items: pendingItems });
            }
            const { rows } = await query(
                `UPDATE hdr_checklist SET checklist_status = 'Completed', completed_at = NOW(), updated_by = $1, updated_at = NOW() WHERE checklist_id = $2 RETURNING checklist_id, event_id, checklist_name, checklist_status, completed_at`,
                [updatedBy, checklist_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Checklist not found" });
            }
            return res.status(200).json({ status: true, message: "Checklist marked as completed", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to update checklist status" });
        }
    }
    ,
    async updateChecklist(req, res) {
        let client;
        try {
            const { checklist_id } = req.params;
            const data = req.body;
            const updatedBy = actorId(req);
            client = await pool.connect();
            await client.query("BEGIN");

            const { rows } = await client.query(
                `UPDATE hdr_checklist SET checklist_name = COALESCE($1, checklist_name), description = COALESCE($2, description), is_predefined = COALESCE($3, is_predefined), checklist_status = COALESCE($4, checklist_status), completed_at = CASE WHEN $4 = 'Completed' THEN COALESCE(completed_at, NOW()) WHEN $4 IS NOT NULL THEN NULL ELSE completed_at END, status = COALESCE($5, status), updated_by = $6, updated_at = NOW() WHERE checklist_id = $7 RETURNING checklist_id, event_id, checklist_name, description, is_predefined, checklist_status, completed_at, status, updated_by, updated_at`,
                [data.checklist_name ?? null, data.description ?? null, data.is_predefined ?? null, data.checklist_status ?? null, data.status ?? null, updatedBy, checklist_id]
            );
            if (!rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Checklist not found" });
            }

            if (data.removed_attachment_ids?.length) {
                await client.query(`UPDATE det_checklist_attachment SET status = FALSE WHERE checklist_attachment_id = ANY($1::bigint[]) AND (checklist_id = $2 OR checklist_item_id IN (SELECT checklist_item_id FROM det_checklist_item WHERE checklist_id = $2))`, [data.removed_attachment_ids, checklist_id]);
            }
            if (data.removed_item_ids?.length) {
                await client.query(`UPDATE det_checklist_item SET status = FALSE, updated_by = $1, updated_at = NOW() WHERE checklist_id = $2 AND checklist_item_id = ANY($3::bigint[])`, [updatedBy, checklist_id, data.removed_item_ids]);
            }

            await addAttachments(client, {
                checklistId: checklist_id,
                attachments: fileRecords(req.files?.attachments, data.attachments || []),
                uploadedBy: updatedBy
            });

            for (const [index, item] of (data.items || []).entries()) {
                let checklistItemId = item.checklist_item_id;
                if (checklistItemId) {
                    const itemResult = await client.query(
                        `UPDATE det_checklist_item SET item_name = COALESCE($1, item_name), description = COALESCE($2, description), item_status = COALESCE($3, item_status), completed_at = CASE WHEN $3 = 'Completed' THEN COALESCE(completed_at, NOW()) WHEN $3 IS NOT NULL THEN NULL ELSE completed_at END, status = COALESCE($4, status), updated_by = $5, updated_at = NOW() WHERE checklist_item_id = $6 AND checklist_id = $7 RETURNING checklist_item_id`,
                        [item.item_name ?? null, item.description ?? null, item.item_status ?? null, item.status ?? null, updatedBy, checklistItemId, checklist_id]
                    );
                    if (!itemResult.rows.length) {
                        await client.query("ROLLBACK");
                        return res.status(404).json({ status: false, message: `Checklist item ${checklistItemId} not found` });
                    }
                } else {
                    const itemResult = await client.query(
                        `INSERT INTO det_checklist_item (checklist_id, item_name, description, item_status, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING checklist_item_id`,
                        [checklist_id, item.item_name, item.description || null, item.item_status || "Pending", updatedBy]
                    );
                    checklistItemId = itemResult.rows[0].checklist_item_id;
                }
                await addAttachments(client, {
                    checklistItemId,
                    attachments: fileRecords(itemAttachmentFiles(req, index), item.attachments || []),
                    uploadedBy: updatedBy
                });
            }

            await client.query("COMMIT");
            return res.status(200).json({ status: true, message: "Checklist updated successfully", data: rows[0] });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to update checklist" });
        } finally {
            if (client) client.release();
        }
    },

};

export default CHECKLIST;
