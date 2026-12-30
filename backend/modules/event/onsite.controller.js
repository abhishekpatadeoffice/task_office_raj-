import query, { pool } from "../../util/db.js";

const actorId = (req) => req.user?.user_id ?? req.user?.id ?? null;
const attendanceBaseUrl = "/attendance";
const groupBaseUrl = "/events";
const equipmentPunchSequence = [
  "Office Check Out",
  "Site Check In",
  "Site Check Out",
  "Office Check In",
];
const dataTransferStages = ["SSD", "Client Hard Disk", "Internal Storage"];

const assignmentStatusByPunch = {
  "Office Check Out": "Assigned",
  "Site Check In": "Assigned",
  "Site Check Out": "Assigned",
  "Office Check In": "Returned",
};

const normalizeDataTransferStages = (stage) => {
  const completedStages = new Set(stage ? [stage] : []);
  return dataTransferStages.map((transfer_stage) => ({
    transfer_stage,
    stage_status: completedStages.has(transfer_stage) ? "Completed" : "Pending",
    transferred_by: null,
    completed_at: completedStages.has(transfer_stage) ? new Date() : null,
  }));
};

const completedDataTransferStages = (stages = []) =>
  (stages || [])
    .map((item) =>
      typeof item === "string" ? item : item.stage_name || item.transfer_stage,
    )
    .filter((stageName) => dataTransferStages.includes(stageName))
    .map((transfer_stage) => ({
      transfer_stage,
      stage_status: "Completed",
      transferred_by: null,
      completed_at: new Date(),
    }));

const dataTransferStatusFromStages = (stages = []) => {
  if (stages.some((item) => item.stage_status === "Rejected"))
    return "Rejected";
  if (
    stages.length &&
    stages.every((item) => item.stage_status === "Completed")
  )
    return "Completed";
  if (
    stages.some(
      (item) =>
        item.stage_status === "In Progress" ||
        item.stage_status === "Completed",
    )
  )
    return "In Progress";
  return "Pending";
};

const dataTransferWithStagesSelect = `
    SELECT dt.data_transfer_id, dt.event_equipment_assignment_id, dt.received_by, CONCAT_WS(' ', receiver.first_name, receiver.last_name) AS received_by_name, dt.data_type, dt.data_size_gb, dt.transfer_status, dt.remarks, dt.completed_at, dt.created_at, dt.updated_at, ea.equipment_id, eq.equipment_name, eq.serial_no, eq.barcode_value, ta.event_team_assignment_id, ta.user_id, CONCAT_WS(' ', assigned_user.first_name, assigned_user.last_name) AS assigned_user_name, t.event_team_id, t.team_name, s.event_schedule_id, s.tentative_date, s.venue, s.city, e.event_id, e.event_name, c.customer_id, c.customer_name, COALESCE(stages.stages, '[]'::json) AS stages
    FROM trn_data_transfer dt
    JOIN det_event_equipment_assignment ea ON ea.event_equipment_assignment_id = dt.event_equipment_assignment_id
    JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id
    JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = ea.event_team_assignment_id
    JOIN user_details assigned_user ON assigned_user.id = ta.user_id
    JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
    JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
    JOIN hdr_event e ON e.event_id = s.event_id
    JOIN mst_customer c ON c.customer_id = e.customer_id
    LEFT JOIN user_details receiver ON receiver.id = dt.received_by
    LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object('data_transfer_stage_id', st.data_transfer_stage_id, 'transfer_stage', st.transfer_stage, 'stage_status', st.stage_status, 'transferred_by', st.transferred_by, 'transferred_by_name', CONCAT_WS(' ', transferred_user.first_name, transferred_user.last_name), 'completed_at', st.completed_at, 'created_at', st.created_at, 'updated_at', st.updated_at) ORDER BY st.data_transfer_stage_id) AS stages
        FROM trn_data_transfer_stage st
        LEFT JOIN user_details transferred_user ON transferred_user.id = st.transferred_by
        WHERE st.data_transfer_id = dt.data_transfer_id
    ) stages ON TRUE
`;

const ONSITE = {
  async getEquipmentTrackingWithTimeline(req, res) {
    try {
      const { event_id } = req.body;
      const { rows } = await query(
        `SELECT a.event_equipment_assignment_id, a.equipment_id, e.equipment_name, e.serial_no, e.barcode_value, a.qty, a.assignment_status, a.assigned_at, a.returned_at, ta.user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS assigned_user, t.event_team_id, t.team_name, s.event_schedule_id, s.tentative_date, COALESCE(json_agg(json_build_object('event_equipment_tracking_id', tr.event_equipment_tracking_id, 'punch_type', tr.punch_type, 'latitude', tr.latitude, 'longitude', tr.longitude, 'geo_location', tr.geo_location, 'punched_by', tr.punched_by, 'punched_at', tr.punched_at) ORDER BY tr.punched_at) FILTER (WHERE tr.event_equipment_tracking_id IS NOT NULL), '[]'::json) AS timeline FROM det_event_equipment_assignment a JOIN mst_equipment e ON e.equipment_id = a.equipment_id JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id JOIN user_details u ON u.id = ta.user_id JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id LEFT JOIN det_event_equipment_tracking tr ON tr.event_equipment_assignment_id = a.event_equipment_assignment_id AND tr.status = TRUE WHERE s.event_id = $1 GROUP BY a.event_equipment_assignment_id, e.equipment_id, ta.event_team_assignment_id, u.id, t.event_team_id, s.event_schedule_id ORDER BY a.assigned_at DESC`,
        [event_id],
      );
      const data = rows.map((row) => ({
        ...row,
        next_punch: equipmentPunchSequence[(row.timeline || []).length] || null,
      }));
      return res
        .status(200)
        .json({
          status: true,
          message: "Equipment tracking fetched successfully",
          data,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch equipment tracking" });
    }
  },

  async manualPunchEquipment(req, res) {
    let client;
    try {
      const {
        event_equipment_assignment_id,
        punch_type,
        latitude,
        longitude,
        geo_location,
      } = req.body;
      client = await pool.connect();
      await client.query("BEGIN");
      const result = await ONSITE.recordEquipmentPunch(client, {
        event_equipment_assignment_id,
        punch_type,
        latitude,
        longitude,
        geo_location,
        punched_by: actorId(req),
      });
      await client.query("COMMIT");
      return res
        .status(200)
        .json({
          status: true,
          message: `${result.equipment_name} - ${punch_type} recorded successfully`,
          data: result,
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      if (error.statusCode) {
        return res
          .status(error.statusCode)
          .json({ status: false, message: error.message, data: error.data });
      }
      return res
        .status(500)
        .json({ status: false, message: "Unable to record equipment punch" });
    } finally {
      if (client) client.release();
    }
  },

  async recordEquipmentPunch(
    client,
    {
      event_equipment_assignment_id,
      punch_type,
      latitude,
      longitude,
      geo_location,
      punched_by,
    },
  ) {
    const assignment = await client.query(
      `SELECT a.event_equipment_assignment_id, a.assignment_status, a.equipment_id, e.equipment_name, e.serial_no, e.barcode_value FROM det_event_equipment_assignment a JOIN mst_equipment e ON e.equipment_id = a.equipment_id WHERE a.event_equipment_assignment_id = $1 AND a.status = TRUE FOR UPDATE`,
      [event_equipment_assignment_id],
    );
    if (!assignment.rows.length) {
      const error = new Error("Equipment assignment not found");
      error.statusCode = 404;
      throw error;
    }

    const history = await client.query(
      `SELECT punch_type FROM det_event_equipment_tracking WHERE event_equipment_assignment_id = $1 AND status = TRUE ORDER BY punched_at, event_equipment_tracking_id`,
      [event_equipment_assignment_id],
    );
    const completedPunches = history.rows.map((row) => row.punch_type);
    const expectedPunch = equipmentPunchSequence[completedPunches.length];
    const finalPunchType = punch_type || expectedPunch;

    if (!finalPunchType) {
      const error = new Error("All equipment punches are already completed");
      error.statusCode = 400;
      error.data = {
        completed_punches: completedPunches,
        expected_punch: null,
      };
      throw error;
    }

    if (completedPunches.includes(finalPunchType)) {
      const error = new Error(`${finalPunchType} already recorded`);
      error.statusCode = 400;
      throw error;
    }

    if (finalPunchType !== expectedPunch) {
      const error = new Error(`Please record ${expectedPunch} first`);
      error.statusCode = 400;
      error.data = {
        completed_punches: completedPunches,
        expected_punch: expectedPunch,
      };
      throw error;
    }

    const tracking = await client.query(
      `INSERT INTO det_event_equipment_tracking (event_equipment_assignment_id, punch_type, latitude, longitude, geo_location, punched_by) VALUES ($1,$2::citext,$3,$4,$5,$6) RETURNING event_equipment_tracking_id, event_equipment_assignment_id, punch_type, latitude, longitude, geo_location, punched_by, punched_at`,
      [
        event_equipment_assignment_id,
        finalPunchType,
        latitude ?? null,
        longitude ?? null,
        geo_location || null,
        punched_by,
      ],
    );
    await client.query(
      `UPDATE det_event_equipment_assignment SET assignment_status = $1::citext, returned_at = CASE WHEN $1::citext = 'Returned'::citext THEN NOW() ELSE returned_at END WHERE event_equipment_assignment_id = $2`,
      [assignmentStatusByPunch[finalPunchType], event_equipment_assignment_id],
    );

    return {
      ...tracking.rows[0],
      equipment_id: assignment.rows[0].equipment_id,
      equipment_name: assignment.rows[0].equipment_name,
      serial_no: assignment.rows[0].serial_no,
      barcode_value: assignment.rows[0].barcode_value,
      next_punch: equipmentPunchSequence[completedPunches.length + 1] || null,
    };
  },

  async getAssignedEquipmentList(req, res) {
    try {
      const { event_team_assignment_id } = req.params;
      console.log(event_team_assignment_id);
      const { rows } = await query(
        `SELECT a.event_equipment_assignment_id, a.equipment_id, e.equipment_name, e.category, e.model, e.serial_no, e.barcode_value, e.brand, a.qty, a.assignment_status, a.assigned_at, a.returned_at, COALESCE((SELECT json_agg(json_build_object('event_equipment_tracking_id', tr.event_equipment_tracking_id, 'punch_type', tr.punch_type, 'punched_at', tr.punched_at) ORDER BY tr.punched_at) FROM det_event_equipment_tracking tr WHERE tr.event_equipment_assignment_id = a.event_equipment_assignment_id AND tr.status = TRUE), '[]'::json) AS punches FROM det_event_equipment_assignment a JOIN mst_equipment e ON e.equipment_id = a.equipment_id WHERE a.event_team_assignment_id = $1 AND a.status = TRUE ORDER BY e.equipment_name`,
        [event_team_assignment_id],
      );
      const data = rows.map((row) => ({
        ...row,
        next_punch: equipmentPunchSequence[(row.punches || []).length] || null,
      }));
      return res
        .status(200)
        .json({
          status: true,
          message: "Assigned equipment fetched successfully",
          data,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch assigned equipment" });
    }
  },

  async getEquipmentPunchHistory(req, res) {
    try {
      const { event_team_id, equipment_id } = req.body;
      const values = [event_team_id];
      let equipmentCondition = "";
      if (equipment_id) {
        values.push(equipment_id);
        equipmentCondition = `AND a.equipment_id = $2`;
      }
      const { rows } = await query(
        `SELECT a.event_equipment_assignment_id, a.equipment_id, e.equipment_name, e.model, e.serial_no, e.barcode_value, e.brand, tr.event_equipment_tracking_id, tr.punch_type, tr.latitude, tr.longitude, tr.geo_location, tr.punched_at, tr.punched_by, CONCAT_WS(' ', u.first_name, u.last_name) AS punched_by_name FROM det_event_equipment_assignment a JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id JOIN mst_equipment e ON e.equipment_id = a.equipment_id LEFT JOIN det_event_equipment_tracking tr ON tr.event_equipment_assignment_id = a.event_equipment_assignment_id AND tr.status = TRUE LEFT JOIN user_details u ON u.id = tr.punched_by WHERE ta.event_team_id = $1 ${equipmentCondition} ORDER BY a.equipment_id, tr.punched_at`,
        values,
      );
      const grouped = {};
      for (const row of rows) {
        grouped[row.event_equipment_assignment_id] ||= {
          event_equipment_assignment_id: row.event_equipment_assignment_id,
          equipment_id: row.equipment_id,
          equipment_name: row.equipment_name,
          model: row.model,
          serial_no: row.serial_no,
          barcode_value: row.barcode_value,
          brand: row.brand,
          punches: [],
          next_punch: "Office Check Out",
        };
        if (row.event_equipment_tracking_id)
          grouped[row.event_equipment_assignment_id].punches.push({
            event_equipment_tracking_id: row.event_equipment_tracking_id,
            punch_type: row.punch_type,
            latitude: row.latitude,
            longitude: row.longitude,
            geo_location: row.geo_location,
            punched_at: row.punched_at,
            punched_by: row.punched_by,
            punched_by_name: row.punched_by_name,
          });
      }
      for (const item of Object.values(grouped)) {
        item.next_punch = equipmentPunchSequence[item.punches.length] || null;
      }
      return res
        .status(200)
        .json({
          status: true,
          message: "Equipment punch history fetched successfully",
          data: Object.values(grouped),
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({
          status: false,
          message: "Unable to fetch equipment punch history",
        });
    }
  },

  async scanBarcodeAndPunchEquipment(req, res) {
    let client;
    try {
      const {
        event_equipment_assignment_id,
        barcode_value,
        punch_type,
        latitude,
        longitude,
        geo_location,
      } = req.body;
      client = await pool.connect();
      await client.query("BEGIN");
      const assignment = await client.query(
        `SELECT a.event_equipment_assignment_id
                FROM det_event_equipment_assignment a
                JOIN mst_equipment e ON e.equipment_id = a.equipment_id
                WHERE a.event_equipment_assignment_id = $1 AND e.barcode_value = $2 AND a.status = TRUE`,
        [event_equipment_assignment_id, barcode_value],
      );
      if (!assignment.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({
            status: false,
            message: "Scanned barcode does not match this equipment assignment",
          });
      }
      const result = await ONSITE.recordEquipmentPunch(client, {
        event_equipment_assignment_id:
          assignment.rows[0].event_equipment_assignment_id,
        punch_type,
        latitude,
        longitude,
        geo_location,
        punched_by: actorId(req),
      });
      await client.query("COMMIT");
      return res
        .status(200)
        .json({
          status: true,
          message: `${result.equipment_name} - ${result.punch_type} recorded successfully`,
          data: result,
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      if (error.statusCode) {
        return res
          .status(error.statusCode)
          .json({ status: false, message: error.message, data: error.data });
      }
      return res
        .status(500)
        .json({ status: false, message: "Unable to scan equipment barcode" });
    } finally {
      if (client) client.release();
    }
  },

  // group upload photo
  async uploadEventMedia(req, res) {
    let client;
    try {
      const {
        event_team_id,
        latitude,
        longitude,
        geo_location,
        captured_at,
        media_files = [],
      } = req.body || {};
      const uploadedBy = actorId(req);
      console.log(uploadedBy, "up");
      const uploadedFiles =
        req.files?.media_files || req.files?.["media_files[0]"] || [];
      const files = [
        ...media_files,
        ...uploadedFiles.map((file) => ({
          file_name: file.filename,
          file_url: `${groupBaseUrl}/${file.filename}`,
        })),
      ];
      if (!files.length) {
        return res
          .status(400)
          .json({ status: false, message: "Media files are required" });
      }
      const authorization = await query(
        `SELECT event_team_assignment_id FROM det_event_team_assignment WHERE event_team_id = $1 AND user_id = $2 AND is_group_photo = TRUE AND status = TRUE`,
        [event_team_id, uploadedBy],
      );
      if (!authorization.rows.length) {
        return res
          .status(403)
          .json({
            status: false,
            message: "User is not authorized to upload group media",
          });
      }
      client = await pool.connect();
      await client.query("BEGIN");
      const inserted = [];
      for (const file of files) {
        const result = await client.query(
          `INSERT INTO det_event_media (event_team_id, file_name, file_url, latitude, longitude, geo_location, captured_at, uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING event_media_id, event_team_id, file_name, file_url, captured_at, created_at`,
          [
            event_team_id,
            file.file_name || null,
            file.file_url,
            latitude ?? null,
            longitude ?? null,
            geo_location || null,
            captured_at || null,
            uploadedBy,
          ],
        );
        inserted.push(result.rows[0]);
      }
      await client.query("COMMIT");
      return res
        .status(201)
        .json({
          status: true,
          message: "Event media uploaded successfully",
          data: inserted,
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to upload event media" });
    } finally {
      if (client) client.release();
    }
  },

  async getEventMedia(req, res) {
    try {
      const { event_team_id } = req.params;
      const { rows } = await query(
        `SELECT event_media_id, event_team_id, file_name, file_url, latitude, longitude, geo_location, captured_at, uploaded_by, created_at, status FROM det_event_media WHERE event_team_id = $1 AND status = TRUE ORDER BY created_at DESC`,
        [event_team_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Event media fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch event media" });
    }
  },

  // attendance
  async eventCheckIn(req, res) {
    return ONSITE.recordAttendance(req, res, "check-in");
  },

  async eventCheckOut(req, res) {
    return ONSITE.recordAttendance(req, res, "check-out");
  },

  async recordAttendance(req, res, attendanceType) {
    let client;
    try {
      const {
        event_team_assignment_id,
        geo_location,
        city,
        latitude,
        longitude,
        attendance_date,
        attendance_time,
        file_url,
        file_name,
      } = req.body;
      const uploadedFile =
        req.files?.attendance?.[0] || req.files?.attandance?.[0];
      const finalFileName = uploadedFile?.filename || file_name || null;
      const finalFileUrl = uploadedFile
        ? `${attendanceBaseUrl}/${uploadedFile.filename}`
        : file_url || null;
      client = await pool.connect();
      await client.query("BEGIN");
      const assignment = await client.query(
        `SELECT event_team_assignment_id FROM det_event_team_assignment WHERE event_team_assignment_id = $1  AND assignment_status = 'accepted' AND status = TRUE`,
        [event_team_assignment_id],
      );
      if (!assignment.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({
            status: false,
            message: "User is not assigned to this event",
          });
      }
      if (attendanceType === "check-out") {
        const checkIn = await client.query(
          `SELECT event_attendance_id FROM trn_event_attendance WHERE event_team_assignment_id = $1 AND attendance_type = 'check-in' ORDER BY attendance_date DESC, attendance_time DESC LIMIT 1`,
          [event_team_assignment_id],
        );
        if (!checkIn.rows.length) {
          await client.query("ROLLBACK");
          return res
            .status(400)
            .json({
              status: false,
              message: "Check-in is required before check-out",
            });
        }
      }
      const duplicate = await client.query(
        `SELECT event_attendance_id FROM trn_event_attendance WHERE event_team_assignment_id = $1 AND attendance_type = $2 AND attendance_date = COALESCE($3, CURRENT_DATE)`,
        [event_team_assignment_id, attendanceType, attendance_date ?? null],
      );
      if (duplicate.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({
            status: false,
            message: `${attendanceType} already recorded for this date`,
          });
      }
      const { rows } = await client.query(
        `INSERT INTO trn_event_attendance (event_team_assignment_id, attendance_type, geo_location, city, latitude, longitude, file_url, file_name, attendance_date, attendance_time) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9,CURRENT_DATE),COALESCE($10,CURRENT_TIME)) RETURNING event_attendance_id, event_team_assignment_id, attendance_type, geo_location, city, latitude, longitude, file_url, file_name, attendance_date, attendance_time, created_at`,
        [
          event_team_assignment_id,
          attendanceType,
          geo_location || null,
          city || null,
          latitude ?? null,
          longitude ?? null,
          finalFileUrl,
          finalFileName,
          attendance_date ?? null,
          attendance_time ?? null,
        ],
      );
      await client.query("COMMIT");
      return res
        .status(201)
        .json({
          status: true,
          message:
            attendanceType === "check-in"
              ? "Checked in successfully"
              : "Checked out successfully",
          data: rows[0],
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to record attendance" });
    } finally {
      if (client) client.release();
    }
  },

  async getEventAttendance(req, res) {
    try {
      const { event_team_assignment_id } = req.params;
      const { rows } = await query(
        `SELECT event_attendance_id, event_team_assignment_id, attendance_type, geo_location, city, latitude, longitude, file_url, file_name, attendance_date, attendance_time, created_at FROM trn_event_attendance WHERE event_team_assignment_id = $1 ORDER BY attendance_date DESC, attendance_time DESC`,
        [event_team_assignment_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Attendance fetched successfully",
          data: {
            check_in:
              rows.find((item) => item.attendance_type === "check-in") || null,
            check_out:
              rows.find((item) => item.attendance_type === "check-out") || null,
            history: rows,
          },
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch attendance" });
    }
  },

  // feedback
  async getFeedbackQuestions(req, res) {
    try {
      const { rows } = await query(
        `SELECT feedback_question_id, question_title, question_type, COALESCE(options, '[]'::jsonb) AS options, status, created_at FROM mst_feedback_question WHERE status = TRUE ORDER BY feedback_question_id`,
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Feedback questions fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch feedback questions" });
    }
  },

  async getEventFeedbackResponses(req, res) {
    try {
      const user_id = req.user.id;
      const { event_schedule_id } = req.params;
      const values = [event_schedule_id];
      let userCondition = "";
      if (user_id) {
        values.push(user_id);
        userCondition = `AND r.user_id = $2`;
      }
      const { rows } = await query(
        `SELECT r.feedback_response_id, r.event_schedule_id, r.user_id, CONCAT_WS(' ', u.first_name, u.last_name) AS user_name, r.feedback_question_id, q.question_title, q.question_type, q.options, r.selected_option, r.answer_text, r.created_at FROM trn_feedback_response r JOIN mst_feedback_question q ON q.feedback_question_id = r.feedback_question_id LEFT JOIN user_details u ON u.id = r.user_id WHERE r.event_schedule_id = $1 ${userCondition} ORDER BY r.user_id, r.feedback_question_id`,
        values,
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Feedback responses fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch feedback responses" });
    }
  },
  async submitEventFeedback(req, res) {
    let client;
    try {
      const user_id = req.user.id;
      const { event_schedule_id, feedbacks } = req.body;
      const schedule = await query(
        `SELECT event_schedule_id FROM det_event_schedule WHERE event_schedule_id = $1 AND status = TRUE`,
        [event_schedule_id],
      );
      if (!schedule.rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "Event schedule not found" });
      }

      const user = await query(
        `SELECT id FROM user_details WHERE id = $1 AND status = TRUE`,
        [user_id],
      );
      if (!user.rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "User not found" });
      }

      client = await pool.connect();
      await client.query("BEGIN");
      const inserted = [];
      for (const feedback of feedbacks) {
        const question = await client.query(
          `SELECT feedback_question_id, question_type, options FROM mst_feedback_question WHERE feedback_question_id = $1 AND status = TRUE`,
          [feedback.feedback_question_id],
        );
        if (!question.rows.length) {
          await client.query("ROLLBACK");
          return res
            .status(404)
            .json({
              status: false,
              message: `Feedback question ${feedback.feedback_question_id} not found`,
            });
        }

        const questionType = question.rows[0].question_type;
        const selectedOption =
          questionType === "single_choice"
            ? feedback.selected_option?.trim() || null
            : null;
        const answerText =
          questionType === "text" ? feedback.answer_text?.trim() || null : null;
        if (question.rows[0].question_type === "single_choice") {
          const options = Array.isArray(question.rows[0].options)
            ? question.rows[0].options
            : [];
          if (!selectedOption) {
            await client.query("ROLLBACK");
            return res
              .status(400)
              .json({
                status: false,
                message: `Selected option is required for question ${feedback.feedback_question_id}`,
              });
          }
          if (!options.includes(selectedOption)) {
            await client.query("ROLLBACK");
            return res
              .status(400)
              .json({
                status: false,
                message: `Selected option is not valid for question ${feedback.feedback_question_id}`,
              });
          }
        }
        if (question.rows[0].question_type === "text" && !answerText?.trim()) {
          await client.query("ROLLBACK");
          return res
            .status(400)
            .json({
              status: false,
              message: `Answer text is required for question ${feedback.feedback_question_id}`,
            });
        }

        const result = await client.query(
          `INSERT INTO trn_feedback_response (event_schedule_id, user_id, feedback_question_id, selected_option, answer_text) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (event_schedule_id, user_id, feedback_question_id) DO UPDATE SET selected_option = EXCLUDED.selected_option, answer_text = EXCLUDED.answer_text, created_at = NOW() RETURNING feedback_response_id, event_schedule_id, user_id, feedback_question_id, selected_option, answer_text, created_at`,
          [
            event_schedule_id,
            user_id,
            feedback.feedback_question_id,
            selectedOption,
            answerText,
          ],
        );
        inserted.push(result.rows[0]);
      }
      await client.query("COMMIT");
      return res
        .status(201)
        .json({
          status: true,
          message: "Feedback submitted successfully",
          data: inserted,
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to submit feedback" });
    } finally {
      if (client) client.release();
    }
  },

  // chip data transfer
  async createDataTransfer(req, res) {
    let client;
    try {
      const {
        event_equipment_assignment_id,
        data_type,
        data_size_gb,
        transfer_status,
        remarks,
        stage,
      } = req.body;
      const normalizedStages = normalizeDataTransferStages(stage);
      const finalStatus =
        transfer_status || dataTransferStatusFromStages(normalizedStages);
      client = await pool.connect();
      await client.query("BEGIN");

      const assignment = await client.query(
        `SELECT event_equipment_assignment_id FROM det_event_equipment_assignment WHERE event_equipment_assignment_id = $1 AND status = TRUE FOR UPDATE`,
        [event_equipment_assignment_id],
      );
      if (!assignment.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({ status: false, message: "Equipment assignment not found" });
      }
      const { rows } = await client.query(
        `INSERT INTO trn_data_transfer (event_equipment_assignment_id, received_by, data_type, data_size_gb, transfer_status, remarks, completed_at) VALUES ($1,$2,$3,$4,$5::citext,$6,CASE WHEN $5::citext = 'Completed'::citext THEN NOW() ELSE NULL END) RETURNING data_transfer_id`,
        [
          event_equipment_assignment_id,
          actorId(req),
          data_type || null,
          data_size_gb ?? null,
          finalStatus,
          remarks || null,
        ],
      );
      const dataTransferId = rows[0].data_transfer_id;

      for (const stage of normalizedStages) {
        await client.query(
          `INSERT INTO trn_data_transfer_stage (data_transfer_id, transfer_stage, stage_status, transferred_by, completed_at, created_by) VALUES ($1,$2::citext,$3::citext,$4,CASE WHEN $3::citext = 'Completed'::citext THEN COALESCE($5::timestamp, NOW()) ELSE $5::timestamp END,$6)`,
          [
            dataTransferId,
            stage.transfer_stage,
            stage.stage_status,
            stage.transferred_by || actorId(req),
            stage.completed_at,
            actorId(req),
          ],
        );
      }

      const transfer = await client.query(
        `${dataTransferWithStagesSelect} WHERE dt.data_transfer_id = $1`,
        [dataTransferId],
      );
      await client.query("COMMIT");
      return res
        .status(201)
        .json({
          status: true,
          message: "Data transfer created successfully",
          data: transfer.rows[0],
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      if (error.code === "23505") {
        return res
          .status(400)
          .json({
            status: false,
            message:
              "Data transfer already exists for this equipment assignment",
          });
      }
      return res
        .status(500)
        .json({ status: false, message: "Unable to create data transfer" });
    } finally {
      if (client) client.release();
    }
  },

  async getDataTransfers(req, res) {
    try {
      const { event_schedule_id } = req.params;
      const { rows } = await query(
        `${dataTransferWithStagesSelect} WHERE s.event_schedule_id = $1 ORDER BY dt.created_at DESC`,
        [event_schedule_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Data transfers fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch data transfers" });
    }
  },

  async updateDataTransfer(req, res) {
    let client;
    try {
      const { data_transfer_id } = req.params;
      const { data_type, data_size_gb, transfer_status, remarks, stage } =
        req.body;
      client = await pool.connect();
      await client.query("BEGIN");

      const existing = await client.query(
        `SELECT data_transfer_id FROM trn_data_transfer WHERE data_transfer_id = $1 FOR UPDATE`,
        [data_transfer_id],
      );
      if (!existing.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({ status: false, message: "Data transfer not found" });
      }

      for (const stageItem of completedDataTransferStages(
        stage ? [stage] : [],
      )) {
        await client.query(
          `INSERT INTO trn_data_transfer_stage (data_transfer_id, transfer_stage, stage_status, transferred_by, completed_at, created_by, updated_by, updated_at) VALUES ($1,$2::citext,$3::citext,$4,CASE WHEN $3::citext = 'Completed'::citext THEN COALESCE($5::timestamp, NOW()) ELSE $5::timestamp END,$6,$6,NOW()) ON CONFLICT (data_transfer_id, transfer_stage) DO UPDATE SET stage_status = EXCLUDED.stage_status, transferred_by = COALESCE(EXCLUDED.transferred_by, trn_data_transfer_stage.transferred_by), completed_at = EXCLUDED.completed_at, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
          [
            data_transfer_id,
            stageItem.transfer_stage,
            stageItem.stage_status,
            stageItem.transferred_by || actorId(req),
            stageItem.completed_at ?? null,
            actorId(req),
          ],
        );
      }

      const currentStages = await client.query(
        `SELECT transfer_stage, stage_status FROM trn_data_transfer_stage WHERE data_transfer_id = $1`,
        [data_transfer_id],
      );
      const finalStatus =
        transfer_status || dataTransferStatusFromStages(currentStages.rows);

      await client.query(
        `UPDATE trn_data_transfer SET data_type = COALESCE($1, data_type), data_size_gb = COALESCE($2, data_size_gb), transfer_status = COALESCE($3::citext, transfer_status), remarks = COALESCE($4, remarks), completed_at = CASE WHEN COALESCE($3::citext, transfer_status) = 'Completed'::citext THEN COALESCE(completed_at, NOW()) WHEN $3::citext IS NOT NULL THEN NULL ELSE completed_at END, updated_at = NOW() WHERE data_transfer_id = $5`,
        [
          data_type ?? null,
          data_size_gb ?? null,
          finalStatus,
          remarks ?? null,
          data_transfer_id,
        ],
      );

      const transfer = await client.query(
        `${dataTransferWithStagesSelect} WHERE dt.data_transfer_id = $1`,
        [data_transfer_id],
      );
      await client.query("COMMIT");
      return res
        .status(200)
        .json({
          status: true,
          message: "Data transfer updated successfully",
          data: transfer.rows[0],
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to update data transfer" });
    } finally {
      if (client) client.release();
    }
  },

  async getScheduleUsersWithAssignedEquipment(req, res) {
    try {
      const { event_schedule_id } = req.params;
      const { rows } = await query(
        `SELECT ta.event_team_assignment_id, ta.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS user_name, u.email, u.phone_number, ta.assignment_status, t.event_team_id, t.team_name, COALESCE(json_agg(json_build_object('event_equipment_assignment_id', ea.event_equipment_assignment_id, 'equipment_id', eq.equipment_id, 'equipment_name', eq.equipment_name, 'category', eq.category, 'brand', eq.brand, 'model', eq.model, 'serial_no', eq.serial_no, 'barcode_value', eq.barcode_value, 'qty', ea.qty, 'assignment_status', ea.assignment_status, 'assigned_at', ea.assigned_at, 'returned_at', ea.returned_at, 'data_transfer_id', dt.data_transfer_id, 'transfer_status', dt.transfer_status)) FILTER (WHERE ea.event_equipment_assignment_id IS NOT NULL), '[]'::json) AS equipment
                FROM det_event_team_assignment ta
                JOIN user_details u ON u.id = ta.user_id
                JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
                LEFT JOIN det_event_equipment_assignment ea ON ea.event_team_assignment_id = ta.event_team_assignment_id AND ea.status = TRUE
                LEFT JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id
                LEFT JOIN trn_data_transfer dt ON dt.event_equipment_assignment_id = ea.event_equipment_assignment_id
                WHERE t.event_schedule_id = $1 AND ta.status = TRUE
                GROUP BY ta.event_team_assignment_id, u.id, t.event_team_id
                ORDER BY t.team_name, u.first_name, u.last_name`,
        [event_schedule_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message:
            "Schedule users with assigned equipment fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({
          status: false,
          message: "Unable to fetch schedule users with assigned equipment",
        });
    }
  },
  // deliverables
  async markDeliverableComplete(req, res) {
    try {
      const { event_deliverable_id, is_completed } = req.body;
      const deliverableStatus = is_completed ? "Completed" : "Pending";
      const completedBy = actorId(req);
      const { rows } = await query(
        `UPDATE det_event_deliverable SET deliverable_status = $1, completed_at = CASE WHEN $2 THEN NOW() ELSE NULL END, completed_by = CASE WHEN $2 THEN $3::bigint ELSE NULL::bigint END, updated_by = $3::bigint, updated_at = NOW() WHERE event_deliverable_id = $4 RETURNING event_deliverable_id, event_id, deliverable_name, deliverable_status, completed_at, completed_by`,
        [deliverableStatus, is_completed, completedBy, event_deliverable_id],
      );
      if (!rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "Deliverable not found" });
      }
      return res
        .status(200)
        .json({
          status: true,
          message: is_completed
            ? "Deliverable marked as completed"
            : "Deliverable marked as pending",
          data: rows[0],
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to update deliverable" });
    }
  },

  async getEventDeliverables(req, res) {
    try {
      const { event_id } = req.params;
      const { rows } = await query(
        `SELECT d.event_deliverable_id, d.event_id, d.deliverable_name, d.duration, d.deliverable_category, d.deliverable_status, d.completed_at, d.completed_by, CONCAT_WS(' ', u.first_name, u.last_name) AS completed_by_name, d.sent_to_client_date, d.client_approval_date FROM det_event_deliverable d LEFT JOIN user_details u ON u.id = d.completed_by WHERE d.event_id = $1 AND d.status = TRUE ORDER BY d.created_at`,
        [event_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Event deliverables fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch event deliverables" });
    }
  },

  // onsite details
  async getOnsiteOperationDetails(req, res) {
    try {
      const { event_schedule_id, event_team_id } = req.query;
      const team = await query(
        `SELECT t.event_team_id, t.team_name, t.departure_time, t.event_time, s.event_schedule_id, s.event_id, s.tentative_date, s.venue, s.city, s.start_time, s.end_time, e.event_name, e.event_type, e.event_status, c.customer_name 
                FROM hdr_event_team t 
                JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id 
                JOIN hdr_event e ON e.event_id = s.event_id 
                JOIN mst_customer c ON c.customer_id = e.customer_id 
                WHERE t.event_team_id = $1 AND t.event_schedule_id = $2 AND e.status = TRUE`,
        [event_team_id, event_schedule_id],
      );

      if (!team.rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "Onsite team not found" });
      }
      const [members, media, transfers, deliverables] = await Promise.all([
        query(
          `SELECT ta.event_team_assignment_id, ta.user_id, CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name) AS user_name, ta.assignment_status, ta.is_group_photo, COALESCE((SELECT json_agg(json_build_object('event_equipment_assignment_id', ea.event_equipment_assignment_id, 'equipment_id', ea.equipment_id, 'equipment_name', eq.equipment_name, 'serial_no', eq.serial_no, 'barcode_value', eq.barcode_value, 'qty', ea.qty, 'assignment_status', ea.assignment_status)) FROM det_event_equipment_assignment ea JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id WHERE ea.event_team_assignment_id = ta.event_team_assignment_id AND ea.status = TRUE), '[]'::json) AS equipment, COALESCE(att.attendance, '[]'::json) AS attendance
                FROM det_event_team_assignment ta
                JOIN user_details u ON u.id = ta.user_id
                LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('event_attendance_id', a.event_attendance_id, 'event_team_assignment_id', a.event_team_assignment_id, 'attendance_type', a.attendance_type, 'geo_location', a.geo_location, 'city', a.city, 'latitude', a.latitude, 'longitude', a.longitude, 'file_url', a.file_url, 'file_name', a.file_name, 'attendance_date', a.attendance_date, 'attendance_time', a.attendance_time, 'created_at', a.created_at) ORDER BY a.attendance_date DESC, a.attendance_time DESC, a.event_attendance_id DESC) AS attendance
                    FROM trn_event_attendance a
                    WHERE a.event_team_assignment_id = ta.event_team_assignment_id
                ) att ON TRUE
                WHERE ta.event_team_id = $1 AND ta.status = TRUE
                ORDER BY u.first_name`,
          [event_team_id],
        ),
        query(
          `SELECT event_media_id, file_name, file_url, latitude, longitude, geo_location, captured_at, uploaded_by, created_at FROM det_event_media WHERE event_team_id = $1 AND status = TRUE ORDER BY created_at DESC`,
          [event_team_id],
        ),
        query(
          `${dataTransferWithStagesSelect} WHERE t.event_team_id = $1 ORDER BY dt.created_at DESC`,
          [event_team_id],
        ),
        query(
          `SELECT event_deliverable_id, deliverable_name, deliverable_category, deliverable_status, completed_at FROM det_event_deliverable WHERE event_id = $1 AND status = TRUE ORDER BY created_at`,
          [team.rows[0].event_id],
        ),
      ]);
      return res
        .status(200)
        .json({
          status: true,
          message: "Onsite operation details fetched successfully",
          data: {
            ...team.rows[0],
            members: members.rows,
            media: media.rows,
            data_transfers: transfers.rows,
            deliverables: deliverables.rows,
          },
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({
          status: false,
          message: "Unable to fetch onsite operation details",
        });
    }
  },
  // mobile api for event list
  async getUserAssignedEvents(req, res) {
    try {
      const { filters = "all" } = req.params;
      const { user_id } = req.user;

      const conditions = [
        `ta.user_id = $1`,
        `ta.assignment_status = 'accepted'`,
        `e.status = TRUE`,
        `ta.status = TRUE`,
      ];
      if (filters === "today")
        conditions.push(`s.tentative_date = CURRENT_DATE`);
      if (filters === "completed")
        conditions.push(`s.tentative_date < CURRENT_DATE`);
      if (filters === "upcoming")
        conditions.push(`s.tentative_date > CURRENT_DATE`);
      const { rows } = await query(
        `SELECT e.event_id, e.customer_id, c.customer_name, e.category, e.event_status, e.event_name, s.event_schedule_id, s.tentative_date AS schedule_date, s.start_time, s.end_time, s.venue, s.city, s.dress_code, s.shift, t.event_team_id, t.team_name, t.departure_time, t.event_time, ta.event_team_assignment_id, ta.is_group_photo, COALESCE((SELECT json_agg(json_build_object('event_deliverable_id', d.event_deliverable_id, 'deliverable_name', d.deliverable_name, 'deliverable_status', d.deliverable_status)) FROM det_event_deliverable d WHERE d.event_id = e.event_id AND d.status = TRUE), '[]'::json) AS deliverables, COALESCE((SELECT json_agg(json_build_object('event_media_id', m.event_media_id, 'file_name', m.file_name, 'file_url', m.file_url, 'uploaded_by', m.uploaded_by, 'created_at', m.created_at) ORDER BY m.created_at DESC) FROM det_event_media m WHERE m.event_team_id = t.event_team_id AND m.status = TRUE), '[]'::json) AS group_photos FROM det_event_team_assignment ta JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id JOIN hdr_event e ON e.event_id = s.event_id JOIN mst_customer c ON c.customer_id = e.customer_id WHERE ${conditions.join(" AND ")} ORDER BY s.tentative_date, s.start_time, e.event_id DESC`,
        [user_id],
      );
      return res
        .status(200)
        .json({
          status: true,
          message: "Assigned events fetched successfully",
          data: rows,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch assigned events" });
    }
  },
};

export default ONSITE;
