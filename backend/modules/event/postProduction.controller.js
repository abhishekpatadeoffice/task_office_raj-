import query, { pool } from "../../util/db.js";
import { notifyEditingAssignmentCreated, notifyEditingTasksAssigned, notifyEditingTaskStatusUpdated, notifyEditingAssignmentCompleted } from "../notification/notification.service.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;

const fetchEditingRows = (condition, values) => query(
    `SELECT a.event_editing_assignment_id, a.event_id, e.event_name, e.category, e.event_status, a.team_lead_id, CONCAT_WS(' ', lead.first_name, lead.last_name) AS team_lead_name, a.total_photos, a.total_videos, a.assignment_status, a.start_date, a.start_time, a.end_date, a.end_time, a.assigned_by, a.created_at AS assignment_created_at, t.event_editing_task_id, t.task_name, t.editor_id, CONCAT_WS(' ', editor.first_name, editor.last_name) AS editor_name, t.photos_count, t.videos_count, t.priority, t.task_status, t.weekly_deadline, t.deadline_time, t.started_at, t.completed_at, t.remarks
    FROM hdr_event_editing_assignment a
    JOIN hdr_event e ON e.event_id = a.event_id
    JOIN user_details lead ON lead.id = a.team_lead_id
    LEFT JOIN det_event_editing_task t ON t.event_editing_assignment_id = a.event_editing_assignment_id
    LEFT JOIN user_details editor ON editor.id = t.editor_id
    WHERE e.status = TRUE AND ${condition}
    ORDER BY a.event_editing_assignment_id, t.weekly_deadline, t.event_editing_task_id`,
    values
);

const groupEditingRows = (rows) => {
    const assignments = new Map();
    for (const row of rows) {
        if (!assignments.has(row.event_editing_assignment_id)) {
            assignments.set(row.event_editing_assignment_id, {
                event_editing_assignment_id: row.event_editing_assignment_id,
                event_id: row.event_id,
                event_name: row.event_name,
                category: row.category,
                event_status: row.event_status,
                team_lead_id: row.team_lead_id,
                team_lead_name: row.team_lead_name,
                total_photos: Number(row.total_photos || 0),
                total_videos: Number(row.total_videos || 0),
                assignment_status: row.assignment_status,
                start_date: row.start_date,
                start_time: row.start_time,
                end_date: row.end_date,
                end_time: row.end_time,
                tasks: []
            });
        }
        if (row.event_editing_task_id) {
            assignments.get(row.event_editing_assignment_id).tasks.push({
                event_editing_task_id: row.event_editing_task_id,
                task_name: row.task_name,
                editor_id: row.editor_id,
                editor_name: row.editor_name,
                photos_count: Number(row.photos_count || 0),
                videos_count: Number(row.videos_count || 0),
                priority: row.priority,
                task_status: row.task_status,
                weekly_deadline: row.weekly_deadline,
                deadline_time: row.deadline_time,
                started_at: row.started_at,
                completed_at: row.completed_at,
                remarks: row.remarks
            });
        }
    }
    return [...assignments.values()].map((assignment) => {
        const completed = assignment.tasks.filter((task) => task.task_status === "Completed");
        const distributedPhotos = assignment.tasks.reduce((sum, task) => sum + task.photos_count, 0);
        const distributedVideos = assignment.tasks.reduce((sum, task) => sum + task.videos_count, 0);
        const completedPhotos = completed.reduce((sum, task) => sum + task.photos_count, 0);
        const completedVideos = completed.reduce((sum, task) => sum + task.videos_count, 0);
        const progress = assignment.tasks.length ? Number(((completed.length / assignment.tasks.length) * 100).toFixed(2)) : 0;
        return {
            ...assignment,
            summary: {
                total_tasks: assignment.tasks.length,
                completed_tasks: completed.length,
                distributed_photos: distributedPhotos,
                completed_photos: completedPhotos,
                remaining_photos: Math.max(assignment.total_photos - completedPhotos, 0),
                undistributed_photos: Math.max(assignment.total_photos - distributedPhotos, 0),
                distributed_videos: distributedVideos,
                completed_videos: completedVideos,
                remaining_videos: Math.max(assignment.total_videos - completedVideos, 0),
                undistributed_videos: Math.max(assignment.total_videos - distributedVideos, 0),
                progress_percentage: progress
            }
        };
    });
};

const POST_PRODUCTION = {

    async createEditingAssignment(req, res) {
        try {
            const { event_id, team_lead_id, total_photos = 0, total_videos = 0, assignment_status = "Assigned", start_date, start_time = null, end_date, end_time = null } = req.body;
            const [event, lead] = await Promise.all([
                query(
                    `SELECT event_id
                    FROM hdr_event
                    WHERE event_id = $1 AND status = TRUE`,
                    [event_id]
                ),
                query(
                    `SELECT id
                    FROM user_details
                    WHERE id = $1 AND status = TRUE`,
                    [team_lead_id]
                )
            ]);
            if (!event.rows.length) {
                return res.status(404).json({ status: false, message: "Event not found" });
            }
            if (!lead.rows.length) {
                return res.status(404).json({ status: false, message: "Team lead not found" });
            }
            const { rows } = await query(
                `INSERT INTO hdr_event_editing_assignment (event_id, team_lead_id, total_photos, total_videos, assignment_status, start_date, start_time, end_date, end_time, assigned_by)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                RETURNING event_editing_assignment_id, event_id, team_lead_id, total_photos, total_videos, assignment_status, start_date, start_time, end_date, end_time, assigned_by, created_at`,
                [event_id, team_lead_id, total_photos, total_videos, assignment_status, start_date, start_time, end_date, end_time, actorId(req)]
            );
            notifyEditingAssignmentCreated({ assignmentId: rows[0].event_editing_assignment_id, actorId: actorId(req) });
            return res.status(201).json({ status: true, message: "Editing assignment created successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to create editing assignment" });
        }
    },

    async createEditingTasks(req, res) {
        let client;
        try {
            const { event_editing_assignment_id, tasks } = req.body;
            const updatedBy = actorId(req);
            client = await pool.connect();
            await client.query("BEGIN");
            const assignment = await client.query(
                `SELECT event_editing_assignment_id, total_photos, total_videos, assignment_status
                FROM hdr_event_editing_assignment
                WHERE event_editing_assignment_id = $1
                FOR UPDATE`,
                [event_editing_assignment_id]
            );
            if (!assignment.rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Editing assignment not found" });
            }
            const allocated = await client.query(
                `SELECT COALESCE(SUM(photos_count), 0)::bigint AS photos, COALESCE(SUM(videos_count), 0)::bigint AS videos
                FROM det_event_editing_task
                WHERE event_editing_assignment_id = $1`,
                [event_editing_assignment_id]
            );
            const newPhotos = tasks.reduce((sum, task) => sum + Number(task.photos_count || 0), 0);
            const newVideos = tasks.reduce((sum, task) => sum + Number(task.videos_count || 0), 0);
            if (Number(allocated.rows[0].photos) + newPhotos > Number(assignment.rows[0].total_photos) || Number(allocated.rows[0].videos) + newVideos > Number(assignment.rows[0].total_videos)) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Task quantities exceed the editing assignment totals" });
            }
            const inserted = [];
            for (const task of tasks) {
                const result = await client.query(
                    `INSERT INTO det_event_editing_task (event_editing_assignment_id, task_name, editor_id, photos_count, videos_count, priority, task_status, weekly_deadline, deadline_time)
                    VALUES ($1,$2,$3,$4,$5,$6,'Assigned',$7,$8)
                    RETURNING event_editing_task_id, event_editing_assignment_id, task_name, editor_id, photos_count, videos_count, priority, task_status, weekly_deadline, deadline_time, created_at`,
                    [event_editing_assignment_id, task.task_name || null, task.editor_id ?? null, task.photos_count || 0, task.videos_count || 0, task.priority || "Medium", task.weekly_deadline || null, task.deadline_time || null]
                );
                await client.query(
                    `INSERT INTO trn_event_editing_task_log (event_editing_task_id, task_status, remarks, updated_by)
                    VALUES ($1,'Assigned',$2,$3)`,
                    [result.rows[0].event_editing_task_id, "Task created", updatedBy]
                );
                inserted.push(result.rows[0]);
            }
            await client.query(
                `UPDATE hdr_event_editing_assignment
                SET assignment_status = 'In Progress', updated_at = NOW()
                WHERE event_editing_assignment_id = $1 AND assignment_status IN ('Pending', 'Assigned')`,
                [event_editing_assignment_id]
            );
            await client.query("COMMIT");
            notifyEditingTasksAssigned({ assignmentId: event_editing_assignment_id, taskIds: inserted.map((task) => task.event_editing_task_id) });
            return res.status(201).json({ status: true, message: "Editing tasks created successfully", data: inserted });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to create editing tasks" });
        } finally {
            if (client) client.release();
        }
    },

    async updateEditingTaskStatus(req, res) {
        let client;
        try {
            const { event_editing_task_id, task_status, remarks } = req.body;
            const updatedBy = actorId(req);
            client = await pool.connect();
            await client.query("BEGIN");
            // "Before" values: for the status mails (7.3 / 7.5), the editor-change mail and the totals check
            const { rows: previous } = await client.query(
                `SELECT t.task_status, t.editor_id, t.photos_count, t.videos_count, t.event_editing_assignment_id,
                    a.assignment_status, a.total_photos, a.total_videos
                FROM det_event_editing_task t
                JOIN hdr_event_editing_assignment a ON a.event_editing_assignment_id = t.event_editing_assignment_id
                WHERE t.event_editing_task_id = $1
                FOR UPDATE OF t, a`,
                [event_editing_task_id]
            );
            if (!previous.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Editing task not found" });
            }
            const before = previous[0];

            // Optional task details from the Edit Task dialog: only fields that were sent are changed
            const sent = (key) => Object.prototype.hasOwnProperty.call(req.body, key) && req.body[key] !== undefined;
            const editable = ["task_name", "editor_id", "photos_count", "videos_count", "priority", "weekly_deadline", "deadline_time"];
            const values = [task_status, remarks || null, event_editing_task_id];
            const extraSets = [];
            for (const key of editable) {
                if (!sent(key)) continue;
                let value = req.body[key];
                if (key === "task_name" || key === "deadline_time") value = value === "" ? null : value;
                values.push(value);
                extraSets.push(`${key} = $${values.length}`);
            }

            // Same rule as createEditingTasks: all tasks together must stay within the assignment totals
            if (sent("photos_count") || sent("videos_count")) {
                const newPhotos = sent("photos_count") ? Number(req.body.photos_count || 0) : Number(before.photos_count || 0);
                const newVideos = sent("videos_count") ? Number(req.body.videos_count || 0) : Number(before.videos_count || 0);
                const others = await client.query(
                    `SELECT COALESCE(SUM(photos_count), 0)::bigint AS photos, COALESCE(SUM(videos_count), 0)::bigint AS videos
                    FROM det_event_editing_task
                    WHERE event_editing_assignment_id = $1 AND event_editing_task_id != $2`,
                    [before.event_editing_assignment_id, event_editing_task_id]
                );
                if (Number(others.rows[0].photos) + newPhotos > Number(before.total_photos || 0)
                    || Number(others.rows[0].videos) + newVideos > Number(before.total_videos || 0)) {
                    await client.query("ROLLBACK");
                    return res.status(400).json({ status: false, message: "Task quantities exceed the editing assignment totals" });
                }
            }

            const { rows } = await client.query(
                `UPDATE det_event_editing_task
                SET task_status = $1::citext, remarks = $2, started_at = CASE WHEN $1::citext = 'In Progress'::citext AND started_at IS NULL THEN NOW() ELSE started_at END, completed_at = CASE WHEN $1::citext = 'Completed'::citext THEN NOW() WHEN $1::citext != 'Completed'::citext THEN NULL ELSE completed_at END, updated_at = NOW()${extraSets.length ? ",\n                    " + extraSets.join(", ") : ""}
                WHERE event_editing_task_id = $3
                RETURNING event_editing_task_id, event_editing_assignment_id, task_name, editor_id, photos_count, videos_count, priority, task_status, weekly_deadline, deadline_time, started_at, completed_at, remarks, updated_at`,
                values
            );
            if (!rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Editing task not found" });
            }
            await client.query(
                `INSERT INTO trn_event_editing_task_log (event_editing_task_id, task_status, remarks, updated_by)
                VALUES ($1,$2::citext,$3,$4)`,
                [event_editing_task_id, task_status, remarks || null, updatedBy]
            );
            const pending = await client.query(
                `SELECT COUNT(*)::int AS count
                FROM det_event_editing_task
                WHERE event_editing_assignment_id = $1 AND task_status != 'Completed'`,
                [rows[0].event_editing_assignment_id]
            );
            await client.query(
                `UPDATE hdr_event_editing_assignment
                SET assignment_status = $1, updated_at = NOW()
                WHERE event_editing_assignment_id = $2`,
                [pending.rows[0].count === 0 ? "Completed" : "In Progress", rows[0].event_editing_assignment_id]
            );
            await client.query("COMMIT");
            notifyEditingTaskStatusUpdated({
                taskId: event_editing_task_id,
                previousStatus: before.task_status,
                actorId: updatedBy,
                assignmentJustCompleted: pending.rows[0].count === 0 && before.assignment_status !== "Completed"
            });
            // Task moved to a different editor -> the new editor gets "New Editing Task Assigned to You" (7.2)
            if (rows[0].editor_id && String(rows[0].editor_id) !== String(before.editor_id ?? "")) {
                notifyEditingTasksAssigned({ assignmentId: rows[0].event_editing_assignment_id, taskIds: [event_editing_task_id] });
            }
            return res.status(200).json({ status: true, message: "Editing task updated successfully", data: rows[0] });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to update editing task" });
        } finally {
            if (client) client.release();
        }
    },

    async getEditingDashboard(req, res) {
        try {
            const { event_id } = req.params;
            const result = await fetchEditingRows(`a.event_id = $1`, [event_id]);
            return res.status(200).json({ status: true, message: "Editing dashboard fetched successfully", data: groupEditingRows(result.rows) });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch editing dashboard" });
        }
    },

    async getMyEditingTasks(req, res) {
        try {
            const userId = actorId(req);
            if (!userId) {
                return res.status(400).json({ status: false, message: "User id is required" });
            }
            const { rows } = await query(
                `SELECT t.event_editing_task_id, t.event_editing_assignment_id, t.task_name, t.photos_count, t.videos_count, t.priority, t.task_status, t.weekly_deadline, t.started_at, t.completed_at, t.remarks, a.event_id, e.event_name, a.team_lead_id, CONCAT_WS(' ', lead.first_name, lead.last_name) AS team_lead_name
                FROM det_event_editing_task t
                JOIN hdr_event_editing_assignment a ON a.event_editing_assignment_id = t.event_editing_assignment_id
                JOIN hdr_event e ON e.event_id = a.event_id
                LEFT JOIN user_details lead ON lead.id = a.team_lead_id
                WHERE t.editor_id = $1 AND e.status = TRUE
                ORDER BY t.weekly_deadline, t.priority DESC`,
                [userId]
            );
            return res.status(200).json({ status: true, message: "Editing tasks fetched successfully", data: rows });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch editing tasks" });
        }
    },

    async completeEditingAssignment(req, res) {
        let client;
        try {
            const { event_editing_assignment_id } = req.params;
            client = await pool.connect();
            await client.query("BEGIN");
            const assignment = await client.query(
                `SELECT event_editing_assignment_id, assignment_status
                FROM hdr_event_editing_assignment
                WHERE event_editing_assignment_id = $1
                FOR UPDATE`,
                [event_editing_assignment_id]
            );
            if (!assignment.rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Editing assignment not found" });
            }
            const pending = await client.query(
                `SELECT event_editing_task_id, task_name, task_status
                FROM det_event_editing_task
                WHERE event_editing_assignment_id = $1 AND task_status != 'Completed'`,
                [event_editing_assignment_id]
            );
            if (pending.rows.length) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Complete all editing tasks first", pending_tasks: pending.rows });
            }
            const { rows } = await client.query(
                `UPDATE hdr_event_editing_assignment
                SET assignment_status = 'Completed', updated_at = NOW()
                WHERE event_editing_assignment_id = $1
                RETURNING event_editing_assignment_id, event_id, team_lead_id, assignment_status, updated_at`,
                [event_editing_assignment_id]
            );
            await client.query("COMMIT");
            // 7.5 only when this call is what completed the assignment (not already completed by the last task update)
            if (assignment.rows[0].assignment_status !== "Completed") notifyEditingAssignmentCompleted({ eventId: rows[0].event_id });
            return res.status(200).json({ status: true, message: "Editing assignment completed successfully", data: rows[0] });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to complete editing assignment" });
        } finally {
            if (client) client.release();
        }
    },

    async getTeamLeadTaskSummary(req, res) {
        try {
            const { event_id, team_lead_id } = req.query;
            const values = [event_id];
            let leadCondition = "";
            if (team_lead_id) { values.push(team_lead_id); leadCondition = `AND a.team_lead_id = $2`; }
            const result = await fetchEditingRows(`a.event_id = $1 ${leadCondition}`, values);
            const assignments = groupEditingRows(result.rows).map((assignment) => {
                const today = new Date();
                const start = assignment.start_date ? new Date(assignment.start_date) : null;
                const end = assignment.end_date ? new Date(assignment.end_date) : null;
                const timelineStatus = start && today < start ? "upcoming" : end && today > end && assignment.assignment_status !== "Completed" ? "overdue" : assignment.assignment_status === "Completed" ? "completed" : "in_progress";
                return { ...assignment, timeline_status: timelineStatus };
            });
            return res.status(200).json({ status: true, message: "Team lead task summary fetched successfully", data: assignments });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch team lead task summary" });
        }
    },

    async getEditingDashboardByTeamLead(req, res) {
        try {
            const { team_lead_id } = req.params;
            const result = await fetchEditingRows(`a.team_lead_id = $1`, [team_lead_id]);
            return res.status(200).json({ status: true, message: "Team lead editing dashboard fetched successfully", data: groupEditingRows(result.rows) });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch team lead editing dashboard" });
        }
    }
};

export default POST_PRODUCTION;
