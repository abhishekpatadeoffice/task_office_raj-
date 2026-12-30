import query from "../../../util/db.js";
import { notifyLeaveCreated, notifyLeaveUpdated, getLeaveState } from "../../notification/notification.service.js";

const USER_LEAVES = {
  async createUserLeaves(req, res) {
    try {
      const { user_id, leave_type, start_date, end_date, leave_status = "Requested", reason } = req.body;
      const created_by = req.user?.id || null;

      const { rows: foundUser } = await query(
        `SELECT id
         FROM user_details
         WHERE id = $1 AND status = true`,
        [user_id]
      );

      if (!foundUser.length) {
        return res.status(404).json({
          status: false,
          message: "User not found"
        });
      }

      const { rows } = await query(
        `INSERT INTO trn_user_leave (user_id, leave_type, start_date, end_date, leave_status, reason, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING user_leave_id, user_id, leave_type, start_date, end_date, leave_status, reason, status, created_by, created_at, updated_by, updated_at`,
        [user_id, leave_type || null, start_date, end_date, leave_status, reason || null, created_by]
      );

      // Emails: 11A New Leave Request (approver), 11C clash with an event assignment
      notifyLeaveCreated({ leaveId: rows[0].user_leave_id, actorId: created_by });

      return res.status(201).json({
        status: true,
        message: "User leave created successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to create user leave"
      });
    }
  },

  async getAllLeaves(req, res) {
    try {
      const { user_id, leave_status, search = "", page = 1, limit = 10 } = req.body;
      const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
      const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
      const offset = (currentPage - 1) * perPage;
      const conditions = ["l.status = true"];
      const values = [];
      let index = 1;

      if (user_id) {
        conditions.push(`l.user_id = $${index}`);
        values.push(user_id);
        index++;
      }

      if (leave_status) {
        conditions.push(`l.leave_status = $${index}`);
        values.push(leave_status);
        index++;
      }

      if (search?.trim()) {
        conditions.push(`(l.leave_type ILIKE $${index} OR l.leave_status ILIKE $${index} OR l.reason ILIKE $${index} OR u.first_name ILIKE $${index} OR u.middle_name ILIKE $${index} OR u.last_name ILIKE $${index} OR u.email ILIKE $${index} OR u.user_name ILIKE $${index})`);
        values.push(`%${search.trim()}%`);
        index++;
      }

      const whereClause = `WHERE ${conditions.join(" AND ")}`;

      const { rows: countRows } = await query(
        `SELECT COUNT(DISTINCT l.user_leave_id)::int AS total
         FROM trn_user_leave l
         JOIN user_details u ON u.id = l.user_id
         ${whereClause}`,
        values
      );

      const total = countRows[0]?.total || 0;

      const { rows: kpiRows } = await query(
        `SELECT COUNT(*)::int AS total_leaves, COUNT(*) FILTER (WHERE leave_status = 'Requested')::int AS requested_leaves, COUNT(*) FILTER (WHERE leave_status = 'Approved')::int AS approved_leaves, COUNT(*) FILTER (WHERE leave_status = 'Rejected')::int AS rejected_leaves
         FROM trn_user_leave l
         JOIN user_details u ON u.id = l.user_id
         ${whereClause}`,
        values
      );

      const { rows } = await query(
        `SELECT l.user_leave_id, l.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS user_name, u.email, u.phone_number, l.leave_type, l.start_date, l.end_date, l.leave_status, l.reason, l.status, l.created_by, l.created_at, l.updated_by, l.updated_at
         FROM trn_user_leave l
         JOIN user_details u ON u.id = l.user_id
         ${whereClause}
         ORDER BY l.created_at DESC
         LIMIT $${index} OFFSET $${index + 1}`,
        [...values, perPage, offset]
      );

      return res.status(200).json({
        status: true,
        message: "User leaves loaded successfully",
        kpis: kpiRows[0],
        data: rows,
        pagination: {
          total,
          page: currentPage,
          limit: perPage,
          total_pages: Math.ceil(total / perPage),
          has_next_page: currentPage < Math.ceil(total / perPage),
          has_previous_page: currentPage > 1
        }
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to get user leaves"
      });
    }
  },

  async getLeaveDetailsById(req, res) {
    try {
      const { user_leave_id } = req.params;

      const { rows } = await query(
        `SELECT l.user_leave_id, l.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS user_name, u.email, u.phone_number, l.leave_type, l.start_date, l.end_date, l.leave_status, l.reason, l.status, l.created_by, l.created_at, l.updated_by, l.updated_at
         FROM trn_user_leave l
         JOIN user_details u ON u.id = l.user_id
         WHERE l.user_leave_id = $1 AND l.status = true`,
        [user_leave_id]
      );

      if (!rows.length) {
        return res.status(404).json({
          status: false,
          message: "User leave not found"
        });
      }

      return res.status(200).json({
        status: true,
        message: "User leave loaded successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to get user leave"
      });
    }
  },

  async updateUserLeaves(req, res) {
    try {
      const { user_leave_id } = req.params;
      const { user_id, leave_type, start_date, end_date, leave_status, reason } = req.body;
      const updated_by = req.user?.id || null;

      const { rows: foundLeave } = await query(
        `SELECT user_leave_id
         FROM trn_user_leave
         WHERE user_leave_id = $1`,
        [user_leave_id]
      );

      if (!foundLeave.length) {
        return res.status(404).json({
          status: false,
          message: "User leave not found"
        });
      }

      const { rows: foundUser } = await query(
        `SELECT id
         FROM user_details
         WHERE id = $1 AND status = true`,
        [user_id]
      );

      if (!foundUser.length) {
        return res.status(404).json({
          status: false,
          message: "User not found"
        });
      }

      // Snapshot for emails 11B / 11C
      const leaveBefore = await getLeaveState(user_leave_id);

      const { rows } = await query(
        `UPDATE trn_user_leave
         SET user_id = $1, leave_type = $2, start_date = $3, end_date = $4, leave_status = $5, reason = $6, updated_by = $7, updated_at = NOW()
         WHERE user_leave_id = $8
         RETURNING user_leave_id, user_id, leave_type, start_date, end_date, leave_status, reason, created_by, created_at, updated_by, updated_at`,
        [user_id, leave_type || null, start_date, end_date, leave_status, reason || null, updated_by, user_leave_id]
      );

      // Emails: 11B Leave Status Updated (employee), 11C clash with an event assignment
      notifyLeaveUpdated({ leaveId: user_leave_id, before: leaveBefore, actorId: updated_by });

      return res.status(200).json({
        status: true,
        message: "User leave updated successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to update user leave"
      });
    }
  }
};

export default USER_LEAVES;
