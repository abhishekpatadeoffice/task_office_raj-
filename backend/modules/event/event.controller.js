import XLSX from "xlsx-js-style";
import query, { pool } from "../../util/db.js";
import { notifyEventCreated, notifyEventUpdated, notifyDeliverableUpdated, getEventState, getDeliverableState } from "../notification/notification.service.js";
import {
  canViewCommercials,
  stripCommercialFields,
} from "../../util/accessControl.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;
const formatDateInput = (value) => new Date(value).toISOString().slice(0, 10);

const eventCategories = new Set([
  "Corporate",
  "BTS",
  "Lens Poetry",
  "Weddings",
  "Interior Exterior",
  "Others",
]);
const eventTypes = new Set([
  "Wedding Events",
  "Pre-Wedding Shoots",
  "Engagement Ceremonies",
  "Reception",
  "Corporate Events",
  "Birthday Celebrations",
  "Baby Showers",
  "Haldi & Mehendi Ceremonies",
  "Sangeet & Cocktail Events",
  "Award Functions",
  "Fashion & Portfolio Shoots",
  "Product & Brand Events",
  "School & College Events",
  "Social & Cultural Events",
  "Destination Weddings",
  "Naming Ceremony",
  "Anniversaries",
  "Bhumi Pujan",
  "Project Handover / Possession Event",
  "Corporate - Annual Day/ Foundation Day",
  "Drone Shoot",
  "BTS Shoot",
  "Tila/Roka",
  "Diwali Party/Laxmi Pujan",
  "Relgious / Festive Events",
  "Matrimonial Shoot",
  "Maternity Shoot",
  "Baby/Kids Photoshoot",
  "Family Photoshoot",
  "Interior Exterior Shoot",
  "Exhibitions",
  "Shok Sabha",
  "House Warming",
  "Puja",
  "Dandiya",
  "CP Meet",
  "Get-Together",
  "Inaugurations",
]);
const numericBudget = (alias) =>
  `CASE WHEN ${alias}.event_budget::text ~ '^\\s*[0-9]+(\\.[0-9]+)?\\s*$' THEN ${alias}.event_budget::numeric ELSE 0 END`;

const stageType = (stageName = "") => {
  const value = stageName.toLowerCase();
  if (value.includes("check")) return "checklist";
  if (value.includes("team")) return "team";
  if (value.includes("equip")) return "equipment";
  if (
    value.includes("onsite") ||
    value.includes("operation") ||
    value.includes("shoot")
  )
    return "onsite";
  if (
    value.includes("post") ||
    value.includes("production") ||
    value.includes("edit")
  )
    return "post_production";
  if (value.includes("payment")) return "payment";
  return "event";
};

const stageDataConfig = (type) => {
  const configs = {
    checklist: {
      select: `, COUNT(DISTINCT cl.checklist_id)::int AS total_checklists, COUNT(DISTINCT cl.checklist_id) FILTER (WHERE cl.checklist_status = 'Completed')::int AS completed_checklists`,
      joins: `LEFT JOIN hdr_checklist cl ON cl.event_id = e.event_id AND cl.status = TRUE`,
      groupBy: "",
      orderBy: "s.tentative_date NULLS LAST, e.event_id DESC",
      message: "Checklist stage data fetched successfully",
      kpi: `SELECT COUNT(DISTINCT e.event_id)::int AS total_events, COUNT(DISTINCT e.event_id) FILTER (WHERE counts.total_checklists > 0)::int AS active_events, COUNT(DISTINCT e.event_id) FILTER (WHERE counts.total_checklists > 0 AND counts.completed_checklists = counts.total_checklists)::int AS completed_events, COUNT(DISTINCT e.event_id) FILTER (WHERE counts.completed_checklists > 0 AND counts.completed_checklists < counts.total_checklists)::int AS incomplete_events, COUNT(DISTINCT e.event_id) FILTER (WHERE COALESCE(counts.total_checklists, 0) = 0)::int AS not_started_events
            FROM det_event_stage_tracking tr
            JOIN hdr_event e ON e.event_id = tr.event_id
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            LEFT JOIN LATERAL (
                SELECT COUNT(*)::int AS total_checklists, COUNT(*) FILTER (WHERE checklist_status = 'Completed')::int AS completed_checklists
                FROM hdr_checklist
                WHERE event_id = e.event_id AND status = TRUE
            ) counts ON TRUE
            WHERE e.status = TRUE AND st.stage_name = $1`,
    },
    team: {
      select: `, COUNT(DISTINCT t.event_team_id)::int AS total_teams, COUNT(DISTINCT a.event_team_assignment_id) FILTER (WHERE a.assignment_status = 'accepted' AND a.status = TRUE)::int AS accepted_members, COUNT(DISTINCT a.event_team_assignment_id) FILTER (WHERE a.assignment_status = 'pending' AND a.status = TRUE)::int AS pending_members`,
      joins: `LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
            LEFT JOIN hdr_event_team t ON t.event_schedule_id = ds.event_schedule_id AND t.status = TRUE
            LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id`,
      groupBy: "",
      orderBy: "s.tentative_date NULLS LAST, e.event_id DESC",
      message: "Team allocation stage data fetched successfully",
      kpi: `SELECT COUNT(*)::int AS total_events, COUNT(*) FILTER (WHERE total_teams > 0 AND pending_members = 0)::int AS fully_assigned_events, COUNT(*) FILTER (WHERE total_teams > 0 AND pending_members > 0)::int AS partially_assigned_events, COUNT(*) FILTER (WHERE total_teams = 0)::int AS not_assigned_events
            FROM (
                SELECT e.event_id, COUNT(DISTINCT t.event_team_id)::int AS total_teams, COUNT(DISTINCT a.event_team_assignment_id) FILTER (WHERE a.assignment_status = 'pending' AND a.status = TRUE)::int AS pending_members
                FROM det_event_stage_tracking tr
                JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
                JOIN hdr_event e ON e.event_id = tr.event_id
                LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
                LEFT JOIN hdr_event_team t ON t.event_schedule_id = ds.event_schedule_id AND t.status = TRUE
                LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id
                WHERE e.status = TRUE AND st.stage_name = $1
                GROUP BY e.event_id
            ) allocation`,
    },
    equipment: {
      select: `, COALESCE(jsonb_agg(DISTINCT jsonb_build_object('event_schedule_id', ds.event_schedule_id, 'tentative_date', ds.tentative_date, 'venue', ds.venue, 'city', ds.city)) FILTER (WHERE ds.event_schedule_id IS NOT NULL), '[]'::jsonb) AS schedules, COUNT(DISTINCT ea.event_equipment_assignment_id) FILTER (WHERE ea.status = TRUE)::int AS equipment_assignments, COALESCE(SUM(ea.qty) FILTER (WHERE ea.status = TRUE AND ea.assignment_status = 'Assigned'), 0)::bigint AS assigned_qty`,
      joins: `LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
            LEFT JOIN hdr_event_team t ON t.event_schedule_id = ds.event_schedule_id
            LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id
            LEFT JOIN det_event_equipment_assignment ea ON ea.event_team_assignment_id = ta.event_team_assignment_id`,
      groupBy: "",
      orderBy: "e.event_id DESC",
      message: "Equipment allocation stage data fetched successfully",
      kpi: `SELECT COUNT(DISTINCT e.event_id)::int AS total_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ds.tentative_date > CURRENT_DATE)::int AS upcoming_events, COUNT(DISTINCT ea.event_equipment_assignment_id) FILTER (WHERE ds.tentative_date = CURRENT_DATE AND ea.returned_at IS NULL AND ea.status = TRUE)::int AS releasing_today, COUNT(DISTINCT eq.equipment_id)::int AS total_equipment_types, COALESCE(SUM(ea.qty) FILTER (WHERE ea.assignment_status = 'Assigned' AND ea.status = TRUE), 0)::bigint AS assigned_inventory
            FROM det_event_stage_tracking tr
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            JOIN hdr_event e ON e.event_id = tr.event_id
            LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
            LEFT JOIN hdr_event_team t ON t.event_schedule_id = ds.event_schedule_id
            LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id
            LEFT JOIN det_event_equipment_assignment ea ON ea.event_team_assignment_id = ta.event_team_assignment_id
            LEFT JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id
            WHERE e.status = TRUE AND st.stage_name = $1 AND tr.stage_status != 'completed'`,
    },
    onsite: {
      select: `, COALESCE(jsonb_agg(DISTINCT jsonb_build_object('event_schedule_id', ds.event_schedule_id, 'tentative_date', ds.tentative_date, 'venue', ds.venue, 'city', ds.city, 'start_time', ds.start_time, 'end_time', ds.end_time)) FILTER (WHERE ds.event_schedule_id IS NOT NULL), '[]'::jsonb) AS schedules`,
      joins: `LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE`,
      groupBy: "",
      orderBy: "e.event_id DESC",
      message: "Onsite operation stage data fetched successfully",
      kpi: `SELECT COUNT(DISTINCT e.event_id)::int AS total_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ds.tentative_date > CURRENT_DATE)::int AS upcoming, COUNT(DISTINCT e.event_id) FILTER (WHERE tr.stage_status = 'completed' AND tr.completed_at::date = CURRENT_DATE)::int AS completed_today, COUNT(DISTINCT att.event_team_assignment_id) FILTER (WHERE att.attendance_type = 'check-in' AND att.attendance_date = CURRENT_DATE)::int AS checked_in
            FROM det_event_stage_tracking tr
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            JOIN hdr_event e ON e.event_id = tr.event_id
            LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
            LEFT JOIN hdr_event_team t ON t.event_schedule_id = ds.event_schedule_id
            LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id
            LEFT JOIN trn_event_attendance att ON att.event_team_assignment_id = ta.event_team_assignment_id
            WHERE e.status = TRUE AND st.stage_name = $1`,
    },
    post_production: {
      select: `, COUNT(DISTINCT ea.event_editing_assignment_id)::int AS total_assignments, COUNT(DISTINCT et.event_editing_task_id)::int AS total_tasks, COUNT(DISTINCT et.event_editing_task_id) FILTER (WHERE et.task_status = 'Completed')::int AS completed_tasks, COUNT(DISTINCT et.event_editing_task_id) FILTER (WHERE et.task_status = 'In Progress')::int AS in_progress_tasks`,
      joins: `LEFT JOIN hdr_event_editing_assignment ea ON ea.event_id = e.event_id
            LEFT JOIN det_event_editing_task et ON et.event_editing_assignment_id = ea.event_editing_assignment_id`,
      groupBy: "",
      orderBy: "s.tentative_date NULLS LAST, e.event_id DESC",
      message: "Post production stage data fetched successfully",
      kpi: `SELECT COUNT(DISTINCT e.event_id)::int AS total_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ea.event_editing_assignment_id IS NULL)::int AS unassigned_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ea.assignment_status = 'In Progress')::int AS in_progress_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ea.assignment_status = 'Completed')::int AS completed_events, COUNT(DISTINCT e.event_id) FILTER (WHERE ea.end_date < CURRENT_DATE AND ea.assignment_status != 'Completed')::int AS overdue_events
            FROM det_event_stage_tracking tr
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            JOIN hdr_event e ON e.event_id = tr.event_id
            LEFT JOIN hdr_event_editing_assignment ea ON ea.event_id = e.event_id
            WHERE e.status = TRUE AND st.stage_name = $1`,
    },
    payment: {
      select: `, ${numericBudget("e")} AS numeric_budget, paid.total_paid, GREATEST(${numericBudget("e")} - paid.total_paid, 0) AS pending_amount, CASE WHEN paid.total_paid <= 0 THEN 'not_paid' WHEN paid.total_paid < ${numericBudget("e")} THEN 'partial' ELSE 'paid' END AS payment_status, paid.payments`,
      joins: `LEFT JOIN LATERAL (
                SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid, COALESCE(jsonb_agg(jsonb_build_object('event_payment_id', event_payment_id, 'amount', amount, 'payment_type', payment_type, 'payment_mode', payment_mode, 'transaction_id', transaction_id, 'paid_at', paid_at) ORDER BY paid_at), '[]'::jsonb) AS payments
                FROM trn_event_payment
                WHERE event_id = e.event_id AND status = TRUE
            ) paid ON TRUE`,
      groupBy: `, paid.total_paid, paid.payments`,
      orderBy: "s.tentative_date NULLS LAST, e.event_id DESC",
      message: "Payment stage data fetched successfully",
      kpi: `SELECT COALESCE(SUM(paid.total_paid), 0) AS total_received_amount, COALESCE(SUM(GREATEST(${numericBudget("e")} - paid.total_paid, 0)), 0) AS total_pending_amount, COALESCE(SUM(${numericBudget("e")}), 0) AS total_budget_amount, COALESCE(SUM(GREATEST(${numericBudget("e")} - paid.total_paid, 0)) FILTER (WHERE s.tentative_date > CURRENT_DATE), 0) AS upcoming_amount
            FROM det_event_stage_tracking tr
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            JOIN hdr_event e ON e.event_id = tr.event_id
            LEFT JOIN LATERAL (
                SELECT tentative_date
                FROM det_event_schedule
                WHERE event_id = e.event_id AND status = TRUE
                ORDER BY tentative_date
                LIMIT 1
            ) s ON TRUE
            LEFT JOIN LATERAL (
                SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                FROM trn_event_payment
                WHERE event_id = e.event_id AND status = TRUE
            ) paid ON TRUE
            WHERE e.status = TRUE AND st.stage_name = $1`,
    },
    event: {
      select: `, COUNT(DISTINCT ds.event_schedule_id)::int AS total_schedules, COUNT(DISTINCT d.event_deliverable_id) FILTER (WHERE d.status = TRUE)::int AS total_deliverables, COUNT(DISTINCT d.event_deliverable_id) FILTER (WHERE d.status = TRUE AND d.deliverable_status IN ('Completed', 'Delivered', 'Approved'))::int AS completed_deliverables`,
      joins: `LEFT JOIN det_event_schedule ds ON ds.event_id = e.event_id AND ds.status = TRUE
            LEFT JOIN det_event_deliverable d ON d.event_id = e.event_id AND d.status = TRUE`,
      groupBy: "",
      // Event stage = the full events list: active events first, completed/cancelled at the end
      orderBy: "CASE WHEN LOWER(COALESCE(e.event_status::text, '')) IN ('completed', 'cancelled') THEN 1 ELSE 0 END, s.tentative_date NULLS LAST, e.event_id DESC",
      message: "Event stage data fetched successfully",
      kpi: `SELECT COUNT(DISTINCT e.event_id)::int AS total_events, COUNT(DISTINCT e.event_id) FILTER (WHERE e.event_status = 'In Progress')::int AS in_progress_events, COUNT(DISTINCT e.event_id) FILTER (WHERE e.event_status = 'Completed')::int AS completed_events, COUNT(DISTINCT e.event_id) FILTER (WHERE e.event_status = 'Cancelled')::int AS cancelled_events
            FROM hdr_event e
            LEFT JOIN mst_event_stage st ON st.stage_name = $1
            WHERE e.status = TRUE`,
    },
  };

  return configs[type] || configs.event;
};

const insertChildren = async (client, eventId, data, userId) => {
  for (const schedule of data.event_schedules ?? []) {
    const { rows } = await client.query(
      `INSERT INTO det_event_schedule (event_id, venue, city, tentative_date, shift, start_time, end_time, dress_code, created_by)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
            RETURNING event_schedule_id`,
      [
        eventId,
        schedule.venue ?? null,
        schedule.city ?? null,
        schedule.tentative_date ?? null,
        schedule.shift ?? null,
        schedule.start_time ?? null,
        schedule.end_time ?? null,
        schedule.dress_code ?? null,
        userId,
      ],
    );
    for (const skill of schedule.skillsets ?? []) {
      await client.query(
        `INSERT INTO map_event_skillset (event_id, event_schedule_id, skillset_id, required_count, created_by)
                VALUES ($1,$2,$3,$4,$5)`,
        [
          eventId,
          rows[0].event_schedule_id,
          skill.skillset_id,
          skill.required_count,
          userId,
        ],
      );
    }
  }

  for (const item of data.deliverables ?? []) {
    await client.query(
      `INSERT INTO det_event_deliverable (event_id, deliverable_name, duration, duration_unit, deliverable_type, remark, deliverable_category, deliverable_status, sent_to_client_date, client_approval_date, created_by)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        eventId,
        item.deliverable_name,
        item.duration ?? null,
        item.duration_unit ?? null,
        item.deliverable_type ?? null,
        item.remark ?? null,
        item.deliverable_category || item.ed_category || null,
        item.deliverable_status ?? "Pending",
        item.sent_to_client_date ?? null,
        item.client_approval_date ?? null,
        userId,
      ],
    );
  }

  for (const item of data.payment_terms ?? []) {
    await client.query(
      `INSERT INTO det_payment_milestone (event_id, percentage, description, tentative_date, created_by)
            VALUES ($1,$2,$3,$4,$5)`,
      [
        eventId,
        item.percentage ?? null,
        item.description ?? null,
        item.tentative_date ?? null,
        userId,
      ],
    );
  }
};

const deleteMissingRows = (client, { tableName, eventId, idColumn, ids }) => {
  if (ids.length) {
    return client.query(
      `DELETE FROM ${tableName}
            WHERE event_id = $1 AND NOT (${idColumn} = ANY($2::bigint[]))`,
      [eventId, ids],
    );
  }

  return client.query(
    `DELETE FROM ${tableName}
        WHERE event_id = $1`,
    [eventId],
  );
};

const syncScheduleSkillsets = async (
  client,
  eventId,
  scheduleId,
  skillsets = [],
  userId,
) => {
  const keptSkillsetMappingIds = [];

  for (const skill of skillsets) {
    if (skill.event_skillset_id) {
      const { rows } = await client.query(
        `UPDATE map_event_skillset
                SET skillset_id = $1, required_count = $2, status = TRUE, updated_by = $3, updated_at = NOW()
                WHERE event_skillset_id = $4 AND event_id = $5 AND event_schedule_id = $6
                RETURNING event_skillset_id`,
        [
          skill.skillset_id,
          skill.required_count,
          userId,
          skill.event_skillset_id,
          eventId,
          scheduleId,
        ],
      );
      if (!rows.length)
        throw new Error(`Event skillset ${skill.event_skillset_id} not found`);
      keptSkillsetMappingIds.push(rows[0].event_skillset_id);
      continue;
    }

    const { rows } = await client.query(
      `INSERT INTO map_event_skillset (event_id, event_schedule_id, skillset_id, required_count, created_by, updated_by, updated_at)
            VALUES ($1,$2,$3,$4,$5,$5,NOW())
            ON CONFLICT (event_id, event_schedule_id, skillset_id) DO UPDATE
            SET required_count = EXCLUDED.required_count, status = TRUE, updated_by = EXCLUDED.updated_by, updated_at = NOW()
            RETURNING event_skillset_id`,
      [eventId, scheduleId, skill.skillset_id, skill.required_count, userId],
    );
    keptSkillsetMappingIds.push(rows[0].event_skillset_id);
  }

  if (keptSkillsetMappingIds.length) {
    await client.query(
      `DELETE FROM map_event_skillset
            WHERE event_id = $1 AND event_schedule_id = $2 AND NOT (event_skillset_id = ANY($3::bigint[]))`,
      [eventId, scheduleId, keptSkillsetMappingIds],
    );
    return;
  }

  await client.query(
    `DELETE FROM map_event_skillset
        WHERE event_id = $1 AND event_schedule_id = $2`,
    [eventId, scheduleId],
  );
};

const syncEventSchedules = async (client, eventId, schedules = [], userId) => {
  const keptScheduleIds = [];

  for (const schedule of schedules) {
    let scheduleId = schedule.event_schedule_id || schedule.id;

    if (scheduleId) {
      const { rows } = await client.query(
        `UPDATE det_event_schedule
                SET venue = $1, city = $2, tentative_date = $3, shift = $4, start_time = $5, end_time = $6, dress_code = $7, updated_by = $8, updated_at = NOW()
                WHERE event_schedule_id = $9 AND event_id = $10
                RETURNING event_schedule_id`,
        [
          schedule.venue ?? null,
          schedule.city ?? null,
          schedule.tentative_date ?? null,
          schedule.shift ?? null,
          schedule.start_time ?? null,
          schedule.end_time ?? null,
          schedule.dress_code ?? null,
          userId,
          scheduleId,
          eventId,
        ],
      );
      if (!rows.length)
        throw new Error(`Event schedule ${scheduleId} not found`);
      scheduleId = rows[0].event_schedule_id;
    } else {
      const { rows } = await client.query(
        `INSERT INTO det_event_schedule (event_id, venue, city, tentative_date, shift, start_time, end_time, dress_code, created_by, updated_by, updated_at)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,NOW())
                RETURNING event_schedule_id`,
        [
          eventId,
          schedule.venue ?? null,
          schedule.city ?? null,
          schedule.tentative_date ?? null,
          schedule.shift ?? null,
          schedule.start_time ?? null,
          schedule.end_time ?? null,
          schedule.dress_code ?? null,
          userId,
        ],
      );
      scheduleId = rows[0].event_schedule_id;
    }

    keptScheduleIds.push(scheduleId);
    await syncScheduleSkillsets(
      client,
      eventId,
      scheduleId,
      schedule.skillsets ?? [],
      userId,
    );
  }

  await deleteMissingRows(client, {
    tableName: "det_event_schedule",
    eventId,
    idColumn: "event_schedule_id",
    ids: keptScheduleIds,
  });
};

const syncEventDeliverables = async (
  client,
  eventId,
  deliverables = [],
  userId,
) => {
  const keptDeliverableIds = [];

  for (const item of deliverables) {
    let deliverableId = item.event_deliverable_id || item.id;
    const deliverableCategory =
      item.deliverable_category || item.ed_category || null;

    if (deliverableId) {
      const { rows } = await client.query(
        `UPDATE det_event_deliverable
                SET deliverable_name = $1, duration = $2, duration_unit = $3, deliverable_type = $4, remark = $5, deliverable_category = $6, deliverable_status = $7, sent_to_client_date = $8, client_approval_date = $9, updated_by = $10, updated_at = NOW()
                WHERE event_deliverable_id = $11 AND event_id = $12
                RETURNING event_deliverable_id`,
        [
          item.deliverable_name,
          item.duration ?? null,
          item.duration_unit ?? null,
          item.deliverable_type ?? null,
          item.remark ?? null,
          deliverableCategory,
          item.deliverable_status ?? "Pending",
          item.sent_to_client_date ?? null,
          item.client_approval_date ?? null,
          userId,
          deliverableId,
          eventId,
        ],
      );
      if (!rows.length)
        throw new Error(`Event deliverable ${deliverableId} not found`);
      keptDeliverableIds.push(rows[0].event_deliverable_id);
      continue;
    }

    const { rows } = await client.query(
      `INSERT INTO det_event_deliverable (event_id, deliverable_name, duration, duration_unit, deliverable_type, remark, deliverable_category, deliverable_status, sent_to_client_date, client_approval_date, created_by, updated_by, updated_at)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,NOW())
            RETURNING event_deliverable_id`,
      [
        eventId,
        item.deliverable_name,
        item.duration ?? null,
        item.duration_unit ?? null,
        item.deliverable_type ?? null,
        item.remark ?? null,
        deliverableCategory,
        item.deliverable_status ?? "Pending",
        item.sent_to_client_date ?? null,
        item.client_approval_date ?? null,
        userId,
      ],
    );
    keptDeliverableIds.push(rows[0].event_deliverable_id);
  }

  await deleteMissingRows(client, {
    tableName: "det_event_deliverable",
    eventId,
    idColumn: "event_deliverable_id",
    ids: keptDeliverableIds,
  });
};

const syncEventPaymentTerms = async (
  client,
  eventId,
  paymentTerms = [],
  userId,
) => {
  const keptPaymentIds = [];

  for (const item of paymentTerms) {
    let paymentMilestoneId = item.payment_milestone_id || item.id;

    if (paymentMilestoneId) {
      const { rows } = await client.query(
        `UPDATE det_payment_milestone
                SET percentage = $1, description = $2, tentative_date = $3, updated_by = $4, updated_at = NOW()
                WHERE payment_milestone_id = $5 AND event_id = $6
                RETURNING payment_milestone_id`,
        [
          item.percentage ?? null,
          item.description ?? null,
          item.tentative_date ?? null,
          userId,
          paymentMilestoneId,
          eventId,
        ],
      );
      if (!rows.length)
        throw new Error(`Payment milestone ${paymentMilestoneId} not found`);
      keptPaymentIds.push(rows[0].payment_milestone_id);
      continue;
    }

    const { rows } = await client.query(
      `INSERT INTO det_payment_milestone (event_id, percentage, description, tentative_date, created_by, updated_by, updated_at)
            VALUES ($1,$2,$3,$4,$5,$5,NOW())
            RETURNING payment_milestone_id`,
      [
        eventId,
        item.percentage ?? null,
        item.description ?? null,
        item.tentative_date ?? null,
        userId,
      ],
    );
    keptPaymentIds.push(rows[0].payment_milestone_id);
  }

  await deleteMissingRows(client, {
    tableName: "det_payment_milestone",
    eventId,
    idColumn: "payment_milestone_id",
    ids: keptPaymentIds,
  });
};

const syncEventChildren = async (client, eventId, data, userId) => {
  if (Array.isArray(data.event_schedules)) {
    await syncEventSchedules(client, eventId, data.event_schedules, userId);
  }
  if (Array.isArray(data.deliverables)) {
    await syncEventDeliverables(client, eventId, data.deliverables, userId);
  }
  if (Array.isArray(data.payment_terms)) {
    await syncEventPaymentTerms(client, eventId, data.payment_terms, userId);
  }
};

const initializeStages = (client, eventId, userId) =>
  client.query(
    `INSERT INTO det_event_stage_tracking (event_id, event_stage_id, stage_status, created_by)
    SELECT $1, event_stage_id, 'pending', $2
    FROM mst_event_stage
    WHERE status = TRUE
    ON CONFLICT (event_id, event_stage_id) DO NOTHING`,
    [eventId, userId],
  );

const isClosureStatus = (status) =>
  ["closed", "completed"].includes(String(status || "").toLowerCase());

const closeEventStages = (client, eventId, userId) =>
  client.query(
    `UPDATE det_event_stage_tracking
    SET stage_status = 'completed', completed_at = COALESCE(completed_at, NOW()), updated_by = $2, updated_at = NOW()
    WHERE event_id = $1`,
    [eventId, userId],
  );

const validateEventClosure = async (client, eventId) => {
  const pendingStages = [];
  const addPendingStage = (stage_name, reason) =>
    pendingStages.push({ stage_name, reason });

  const checklist = await client.query(
    `SELECT COUNT(DISTINCT c.checklist_id)::int AS total_checklists, COUNT(i.checklist_item_id)::int AS total_items, COUNT(i.checklist_item_id) FILTER (WHERE LOWER(COALESCE(i.item_status::text, '')) <> 'completed')::int AS pending_items
        FROM hdr_checklist c
        LEFT JOIN det_checklist_item i ON i.checklist_id = c.checklist_id AND COALESCE(i.status, TRUE) = TRUE
        WHERE c.event_id = $1 AND COALESCE(c.status, TRUE) = TRUE`,
    [eventId],
  );
  if (
    !Number(checklist.rows[0]?.total_checklists) ||
    !Number(checklist.rows[0]?.total_items) ||
    Number(checklist.rows[0]?.pending_items)
  ) {
    addPendingStage("Checklist", "Checklist is not completed for this event.");
  }

  const team = await client.query(
    `SELECT COUNT(DISTINCT s.event_schedule_id)::int AS total_schedules, COUNT(DISTINCT t.event_team_id)::int AS total_teams, COUNT(a.event_team_assignment_id)::int AS total_members, COUNT(a.event_team_assignment_id) FILTER (WHERE LOWER(COALESCE(a.assignment_status::text, '')) <> 'accepted')::int AS pending_members
        FROM det_event_schedule s
        LEFT JOIN hdr_event_team t ON t.event_schedule_id = s.event_schedule_id AND COALESCE(t.status, TRUE) = TRUE
        LEFT JOIN det_event_team_assignment a ON a.event_team_id = t.event_team_id AND COALESCE(a.status, TRUE) = TRUE
        WHERE s.event_id = $1 AND COALESCE(s.status, TRUE) = TRUE`,
    [eventId],
  );
  if (
    !Number(team.rows[0]?.total_schedules) ||
    Number(team.rows[0]?.total_teams) < Number(team.rows[0]?.total_schedules) ||
    !Number(team.rows[0]?.total_members) ||
    Number(team.rows[0]?.pending_members)
  ) {
    addPendingStage(
      "Team Allocation",
      "All event schedules must have a team and every assigned member must accept.",
    );
  }

  const equipment = await client.query(
    `SELECT COUNT(ea.event_equipment_assignment_id)::int AS total_equipment, COUNT(ea.event_equipment_assignment_id) FILTER (WHERE LOWER(COALESCE(ea.assignment_status::text, '')) <> 'returned' OR ea.returned_at IS NULL)::int AS not_returned, COUNT(ea.event_equipment_assignment_id) FILTER (WHERE COALESCE(track.completed_punches, 0) < 4)::int AS incomplete_punches
        FROM det_event_equipment_assignment ea
        JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = ea.event_team_assignment_id
        JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
        LEFT JOIN LATERAL (
            SELECT COUNT(DISTINCT tr.punch_type)::int AS completed_punches
            FROM det_event_equipment_tracking tr
            WHERE tr.event_equipment_assignment_id = ea.event_equipment_assignment_id AND COALESCE(tr.status, TRUE) = TRUE
        ) track ON TRUE
        WHERE s.event_id = $1 AND COALESCE(s.status, TRUE) = TRUE AND COALESCE(t.status, TRUE) = TRUE AND COALESCE(ta.status, TRUE) = TRUE AND COALESCE(ea.status, TRUE) = TRUE`,
    [eventId],
  );
  if (
    Number(equipment.rows[0]?.not_returned) ||
    Number(equipment.rows[0]?.incomplete_punches)
  ) {
    addPendingStage(
      "Equipment Allocation",
      "Assigned equipment must be returned and all four inventory punches must be completed.",
    );
  }

  const onsite = await client.query(
    `SELECT COUNT(ta.event_team_assignment_id)::int AS accepted_members, COUNT(ta.event_team_assignment_id) FILTER (WHERE checkin.event_attendance_id IS NULL OR checkout.event_attendance_id IS NULL)::int AS missing_attendance
        FROM det_event_team_assignment ta
        JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
        LEFT JOIN LATERAL (
            SELECT att.event_attendance_id
            FROM trn_event_attendance att
            WHERE att.event_team_assignment_id = ta.event_team_assignment_id AND LOWER(att.attendance_type::text) = 'check-in'
            LIMIT 1
        ) checkin ON TRUE
        LEFT JOIN LATERAL (
            SELECT att.event_attendance_id
            FROM trn_event_attendance att
            WHERE att.event_team_assignment_id = ta.event_team_assignment_id AND LOWER(att.attendance_type::text) = 'check-out'
            LIMIT 1
        ) checkout ON TRUE
        WHERE s.event_id = $1 AND COALESCE(s.status, TRUE) = TRUE AND COALESCE(t.status, TRUE) = TRUE AND COALESCE(ta.status, TRUE) = TRUE AND LOWER(COALESCE(ta.assignment_status::text, '')) = 'accepted'`,
    [eventId],
  );

  const dataTransfer = await client.query(
    `SELECT COUNT(dt.data_transfer_id)::int AS total_transfers, COUNT(dt.data_transfer_id) FILTER (WHERE COALESCE(st.completed_stages, 0) < 3)::int AS incomplete_transfers
        FROM trn_data_transfer dt
        JOIN det_event_equipment_assignment ea ON ea.event_equipment_assignment_id = dt.event_equipment_assignment_id
        JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = ea.event_team_assignment_id
        JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
        LEFT JOIN LATERAL (
            SELECT COUNT(*) FILTER (WHERE LOWER(COALESCE(stage_status::text, '')) = 'completed')::int AS completed_stages
            FROM trn_data_transfer_stage
            WHERE data_transfer_id = dt.data_transfer_id
        ) st ON TRUE
        WHERE s.event_id = $1 AND COALESCE(s.status, TRUE) = TRUE AND COALESCE(t.status, TRUE) = TRUE AND COALESCE(ta.status, TRUE) = TRUE AND COALESCE(ea.status, TRUE) = TRUE`,
    [eventId],
  );
  if (
    Number(onsite.rows[0]?.missing_attendance) ||
    Number(dataTransfer.rows[0]?.incomplete_transfers)
  ) {
    addPendingStage(
      "Onsite Operations",
      "Accepted team members must check in/out and every data transfer must complete SSD, Client Hard Disk, and Internal Storage stages.",
    );
  }

  const postProduction = await client.query(
    `SELECT COUNT(DISTINCT ea.event_editing_assignment_id)::int AS total_assignments, COUNT(t.event_editing_task_id)::int AS total_tasks, COUNT(t.event_editing_task_id) FILTER (WHERE LOWER(COALESCE(t.task_status::text, '')) <> 'completed')::int AS pending_tasks
        FROM hdr_event_editing_assignment ea
        LEFT JOIN det_event_editing_task t ON t.event_editing_assignment_id = ea.event_editing_assignment_id
        WHERE ea.event_id = $1`,
    [eventId],
  );
  if (
    !Number(postProduction.rows[0]?.total_assignments) ||
    !Number(postProduction.rows[0]?.total_tasks) ||
    Number(postProduction.rows[0]?.pending_tasks)
  ) {
    addPendingStage(
      "Post Production",
      "All post production assignments and editing tasks must be completed.",
    );
  }

  const payment = await client.query(
    `SELECT ${numericBudget("e")} AS total_budget, COALESCE(paid.total_paid, 0) AS total_paid
        FROM hdr_event e
        LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
            FROM trn_event_payment
            WHERE event_id = e.event_id AND status = TRUE
        ) paid ON TRUE
        WHERE e.event_id = $1`,
    [eventId],
  );
  if (
    Number(payment.rows[0]?.total_budget) > 0 &&
    Number(payment.rows[0]?.total_paid) < Number(payment.rows[0]?.total_budget)
  ) {
    addPendingStage(
      "Payment",
      "Complete payment must be received before event closure.",
    );
  }

  return pendingStages;
};

const fetchEvent = async (eventId) => {
  const { rows } = await query(
    `SELECT e.event_id, e.customer_id, e.enquiry_id, e.event_name, e.category, e.event_type, e.occasion, e.source, e.source_email, e.source_mobileno, e.event_budget, e.status, e.event_status, e.created_by, e.created_at, e.updated_by, e.updated_at, c.title, c.customer_name, c.phone_number, c.email, c.designation, c.addresses, c.family_details
        FROM hdr_event e
        JOIN mst_customer c ON c.customer_id = e.customer_id
        WHERE e.event_id = $1 AND e.status = TRUE`,
    [eventId],
  );
  if (!rows.length) return null;

  const results = await Promise.all([
    query(
      `SELECT s.event_schedule_id, s.event_id, s.venue, s.city, s.tentative_date, s.shift, s.start_time, s.end_time, s.dress_code, s.status, COALESCE(json_agg(json_build_object('event_skillset_id', m.event_skillset_id, 'skillset_id', m.skillset_id, 'skillset_name', ms.skillset_name, 'required_count', m.required_count)) FILTER (WHERE m.event_skillset_id IS NOT NULL), '[]'::json) AS skillsets
            FROM det_event_schedule s
            LEFT JOIN map_event_skillset m ON m.event_schedule_id = s.event_schedule_id AND m.status = TRUE
            LEFT JOIN mst_skillset ms ON ms.skillset_id = m.skillset_id
            WHERE s.event_id = $1
            GROUP BY s.event_schedule_id
            ORDER BY s.tentative_date, s.start_time`,
      [eventId],
    ),
    query(
      `SELECT event_deliverable_id, event_id, deliverable_name, duration, duration_unit, deliverable_type, remark, deliverable_category, deliverable_status, completed_at, completed_by, sent_to_client_date, client_approval_date, status, created_at, updated_at
            FROM det_event_deliverable
            WHERE event_id = $1
            ORDER BY deliverable_category, deliverable_name`,
      [eventId],
    ),
    query(
      `SELECT payment_milestone_id, event_id, percentage, description, tentative_date, status, created_at, updated_at
            FROM det_payment_milestone
            WHERE event_id = $1
            ORDER BY tentative_date, payment_milestone_id`,
      [eventId],
    ),
    query(
      `SELECT event_attachment_file_id, event_id, file_name, file_path, attachment_type, uploaded_by, uploaded_at, status, created_at
            FROM det_event_attachment_file
            WHERE event_id = $1
            ORDER BY uploaded_at DESC`,
      [eventId],
    ),
    query(
      `SELECT s.event_stage_id, s.stage_name, s.sequence_no, COALESCE(t.stage_status, 'pending') AS stage_status, t.started_at, t.completed_at
            FROM mst_event_stage s
            LEFT JOIN det_event_stage_tracking t ON t.event_stage_id = s.event_stage_id AND t.event_id = $1
            WHERE s.status = TRUE
            ORDER BY s.sequence_no`,
      [eventId],
    ),
  ]);

  return {
    ...rows[0],
    schedules: results[0].rows,
    deliverables: results[1].rows,
    payment_terms: results[2].rows,
    uploaded_files: results[3].rows,
    timeline: results[4].rows,
  };
};

const EVENT = {
  async createEvent(req, res) {
    let client;
    try {
      const userId = actorId(req);
      const data = req.body;
      const customer = await query(
        `SELECT customer_id
                FROM mst_customer
                WHERE customer_id = $1 AND status = TRUE`,
        [data.customer_id],
      );
      if (!customer.rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "Customer not found" });
      }

      client = await pool.connect();
      await client.query("BEGIN");

      const { rows } = await client.query(
        `INSERT INTO hdr_event (customer_id, enquiry_id, event_name, category, event_type, occasion, source, source_email, source_mobileno, event_budget, event_status, created_by)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                RETURNING event_id`,
        [
          data.customer_id,
          data.enquiry_id ?? null,
          data.event_name,
          data.category,
          data.event_type,
          data.occasion || null,
          data.source || null,
          data.source_email || null,
          data.source_mobileno || data.source_mobilno || null,
          data.event_budget || null,
          data.event_status ?? "In Progress",
          userId,
        ],
      );
      const eventId = rows[0].event_id;
      await insertChildren(client, eventId, data, userId);
      if (data.event_status === "Confirmed") {
        await initializeStages(client, eventId, userId);
      }
      await client.query("COMMIT");

      // Email: 2A New Event Created (coordinator / operations)
      notifyEventCreated({ eventId, actorId: userId });

      return res
        .status(201)
        .json({
          status: true,
          message: "Event created successfully",
          data: { event_id: eventId },
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to create event" });
    } finally {
      if (client) client.release();
    }
  },

  async getMonthlySchedule(req, res) {
    try {
      const { month, year, type = "all" } = req.body;
      const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
      const endDate = new Date(Date.UTC(year, month, 0))
        .toISOString()
        .slice(0, 10);
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const { rows: users } = await query(
        `SELECT COUNT(*)::int AS total
                FROM user_details
                WHERE status = TRUE`,
      );
      const totalMembers = users[0].total;
      const calendar = {};
      for (let day = 1; day <= days; day += 1) {
        const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        calendar[date] = {
          capacity: {
            total_team_members: totalMembers,
            assigned_team_members: 0,
            available_team_members: totalMembers,
            capacity_color: totalMembers ? "green" : "grey",
          },
          items: [],
        };
      }
      if (type === "all" || type === "event") {
        const { rows } = await query(
          `SELECT s.tentative_date, s.event_schedule_id, s.venue, s.city, s.shift, s.start_time, s.end_time, s.dress_code, e.event_id, e.event_name, e.category, e.event_type, e.event_status, e.status, c.customer_name
                    FROM det_event_schedule s
                    JOIN hdr_event e ON e.event_id = s.event_id
                    JOIN mst_customer c ON c.customer_id = e.customer_id
                    WHERE s.tentative_date BETWEEN $1 AND $2 AND s.status = TRUE AND e.status = TRUE
                    ORDER BY s.tentative_date, s.start_time`,
          [startDate, endDate],
        );
        for (const row of rows) {
          const date = new Date(row.tentative_date).toISOString().slice(0, 10);
          calendar[date]?.items.push({ type: "event", ...row });
        }
      }
      if (type === "all" || type === "enquiry") {
        const { rows } = await query(
          `SELECT d.tentative_date, d.enquiry_event_date_id, d.venue, d.city, d.shift, d.start_time, d.end_time, e.enquiry_id, e.enquiry_code, e.category, e.enquiry_status, ec.customer_name, e.event_type, e.occasion
                    FROM det_enquiry_event_date d
                    JOIN hdr_enquiry e ON e.enquiry_id = d.enquiry_id
                    JOIN det_enquiry_customer ec ON ec.enquiry_id = e.enquiry_id
                    WHERE d.tentative_date BETWEEN $1 AND $2 AND d.status = TRUE AND e.status = TRUE AND ec.status = TRUE
                    ORDER BY d.tentative_date, d.start_time`,
          [startDate, endDate],
        );
        for (const row of rows) {
          const date = new Date(row.tentative_date).toISOString().slice(0, 10);
          calendar[date]?.items.push({ type: "enquiry", ...row });
        }
      }
      return res
        .status(200)
        .json({
          status: true,
          message: "Monthly schedule fetched successfully",
          data: calendar,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch monthly schedule" });
    }
  },

  async getEventById(req, res) {
    try {
      const event = await fetchEvent(req.params.event_id);
      if (!event) {
        return res
          .status(404)
          .json({ status: false, message: "Event not found" });
      }
      return res
        .status(200)
        .json({
          status: true,
          message: "Event fetched successfully",
          data: event,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch event" });
    }
  },

  async getEventFullDetails(req, res) {
    try {
      const event = await fetchEvent(req.params.event_id);
      if (!event) {
        return res
          .status(404)
          .json({ status: false, message: "Event not found" });
      }
      const dates = event.schedules
        .filter((item) => item.tentative_date)
        .map((item) => new Date(item.tentative_date));
      const lastDate = dates.length ? new Date(Math.max(...dates)) : null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      event.deliverables = event.deliverables.map((item) => {
        const deadline =
          lastDate && item.duration !== null ? new Date(lastDate) : null;
        if (deadline)
          deadline.setDate(deadline.getDate() + Number(item.duration));
        const daysLeft = deadline
          ? Math.ceil(
              (deadline.setHours(0, 0, 0, 0) - today.getTime()) / 86400000,
            )
          : null;
        const deliverableStatus = item.deliverable_status?.toLowerCase();
        const complete = ["completed", "delivered", "approved"].includes(
          deliverableStatus,
        );
        const inProgress = deliverableStatus === "in progress";
        return {
          ...item,
          last_event_date: lastDate?.toISOString().slice(0, 10) ?? null,
          deadline_date: deadline?.toISOString().slice(0, 10) ?? null,
          days_left: daysLeft,
          timeline_status: complete
            ? "completed"
            : inProgress
              ? "in_progress"
              : daysLeft !== null && daysLeft < 0
                ? "delayed"
                : daysLeft !== null && daysLeft <= 3
                  ? "upcoming"
                  : "not_started",
        };
      });
      const current =
        event.timeline.find((item) => item.stage_status === "in_progress") ??
        event.timeline.find((item) => item.stage_status === "pending");
      const responseData = {
        ...event,
        current_stage: current?.stage_name ?? null,
      };
      const data = canViewCommercials(req)
        ? responseData
        : stripCommercialFields(responseData);
      return res
        .status(200)
        .json({
          status: true,
          message: "Event full details fetched successfully",
          data,
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch event details" });
    }
  },

  async getEventsByStageWithKPIs(req, res) {
    try {
      const {
        stage_name,
        start_date,
        end_date,
        category,
        event_status,
        customer_id,
        search = "",
        page = 1,
        limit = 10,
      } = req.body;
      const type = stageType(stage_name);
      const config = stageDataConfig(type);
      const searchValue = `%${search.trim()}%`;
      const offset = (page - 1) * limit;
      const stageResult = await query(
        `SELECT stage_name
                FROM mst_event_stage
                WHERE status = TRUE AND (stage_name = $1 OR stage_name::text ILIKE $2)
                ORDER BY CASE WHEN stage_name = $1 THEN 0 ELSE 1 END, sequence_no
                LIMIT 1`,
        [stage_name, `%${stage_name}%`],
      );
      const resolvedStageName = stageResult.rows[0]?.stage_name || stage_name;
      const values = [resolvedStageName, searchValue];
      const baseFrom =
        type === "event"
          ? `FROM hdr_event e
            JOIN mst_customer c ON c.customer_id = e.customer_id
            LEFT JOIN mst_event_stage st ON st.stage_name = $1
            LEFT JOIN det_event_stage_tracking tr ON tr.event_id = e.event_id AND tr.event_stage_id = st.event_stage_id
            LEFT JOIN LATERAL (
                SELECT tentative_date, venue, city, start_time, end_time
                FROM det_event_schedule
                WHERE event_id = e.event_id AND status = TRUE
                ORDER BY tentative_date
                LIMIT 1
            ) s ON TRUE
            ${config.joins}`
          : `FROM det_event_stage_tracking tr
            JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id
            JOIN hdr_event e ON e.event_id = tr.event_id
            JOIN mst_customer c ON c.customer_id = e.customer_id
            LEFT JOIN LATERAL (
                SELECT tentative_date, venue, city, start_time, end_time
                FROM det_event_schedule
                WHERE event_id = e.event_id AND status = TRUE
                ORDER BY tentative_date
                LIMIT 1
            ) s ON TRUE
            ${config.joins}`;
      const conditions =
        type === "event"
          ? [
              `e.status = TRUE`,
              // Event stage shows completed events too; the All / Completed tabs filter them via event_status.
              `($2 = '%%' OR e.event_name ILIKE $2 OR c.customer_name ILIKE $2 OR e.category ILIKE $2 OR e.event_type ILIKE $2 OR e.event_status ILIKE $2)`,
            ]
          : [
              `e.status = TRUE`,
              `st.stage_name = $1`,
              `LOWER(COALESCE(tr.stage_status::text, 'pending')) != 'completed'`,
              `LOWER(COALESCE(e.event_status::text, '')) != 'completed'`,
              `($2 = '%%' OR e.event_name ILIKE $2 OR c.customer_name ILIKE $2 OR e.category ILIKE $2 OR e.event_type ILIKE $2 OR e.event_status ILIKE $2)`,
            ];
      const addFilter = (sql, value) => {
        values.push(value);
        conditions.push(sql.replace("?", `$${values.length}`));
      };
      if (start_date) {
        addFilter(
          `EXISTS (
                        SELECT 1
                        FROM det_event_schedule filter_schedule
                        WHERE filter_schedule.event_id = e.event_id AND filter_schedule.tentative_date >= ?
                    )`,
          start_date,
        );
      }
      if (end_date) {
        addFilter(
          `EXISTS (
                        SELECT 1
                        FROM det_event_schedule filter_schedule
                        WHERE filter_schedule.event_id = e.event_id AND filter_schedule.tentative_date <= ?
                    )`,
          end_date,
        );
      }
      if (category) addFilter(`e.category = ?`, category);
      if (event_status?.toLowerCase() === "all") {
        // No event status filter.
      } else if (event_status?.toLowerCase() === "upcoming") {
        conditions.push(
          `EXISTS (SELECT 1 FROM det_event_schedule upcoming_schedule WHERE upcoming_schedule.event_id = e.event_id AND upcoming_schedule.status = TRUE AND upcoming_schedule.tentative_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days')`,
        );
        // Event stage: "Upcoming" lists only active events (other stages already hide completed ones)
        if (type === "event") {
          conditions.push(`LOWER(COALESCE(e.event_status::text, '')) NOT IN ('completed', 'cancelled')`);
        }
      } else if (event_status) {
        addFilter(`e.event_status = ?::citext`, event_status);
      }
      if (customer_id) addFilter(`e.customer_id = ?`, customer_id);
      const where = `WHERE ${conditions.join(" AND ")}`;
      const groupBy = `GROUP BY e.event_id, c.customer_name, st.stage_name, tr.stage_status, s.tentative_date, s.venue, s.city, s.start_time, s.end_time${config.groupBy}`;

      const countResult = await query(
        `SELECT COUNT(DISTINCT e.event_id)::int AS total
                ${baseFrom}
                ${where}`,
        values,
      );
      const total = countResult.rows[0].total;
      const stageSelect =
        type === "event"
          ? `COALESCE(st.stage_name, $1) AS stage_name, COALESCE(tr.stage_status, 'pending') AS stage_status`
          : `st.stage_name, tr.stage_status`;
      const { rows } = await query(
        `SELECT e.event_id, e.event_name, e.category, e.event_type, e.event_budget, e.event_status, e.status, c.customer_name, s.tentative_date, s.venue, s.city, s.start_time, s.end_time, ${stageSelect}${config.select}
                ${baseFrom}
                ${where}
                ${groupBy}
                ORDER BY ${config.orderBy}
                LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, limit, offset],
      );
      const kpiResult = await query(config.kpi, [resolvedStageName]);

      const showCommercials = canViewCommercials(req);
      const kpis = showCommercials
        ? kpiResult.rows[0]
        : stripCommercialFields(kpiResult.rows[0]);
      const data = showCommercials ? rows : stripCommercialFields(rows);

      return res.status(200).json({
        status: true,
        message: config.message,
        kpis,
        data,
        pagination: {
          total,
          page,
          limit,
          total_pages: Math.ceil(total / limit),
          has_next_page: page * limit < total,
          has_previous_page: page > 1,
        },
      });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to fetch stage data" });
    }
  },

  async downloadEventExcel(req, res) {
    try {
      const { start_date, end_date } = req.body;

      const { rows } = await query(
        `SELECT e.event_id, e.event_name, e.category, e.event_type, e.occasion, e.source, e.source_email, e.source_mobileno, e.event_budget, e.event_status, e.created_at, c.customer_name, c.phone_number, c.email AS customer_email, s.event_schedule_id, s.tentative_date, s.venue, s.shift, s.start_time, s.end_time, s.dress_code, COALESCE(deliverables.deliverable_details, '') AS deliverable_details, COALESCE(payment.payment_terms, '') AS payment_terms, COALESCE(payment.total_percentage, 0) AS payment_percentage, COALESCE(stage.stage_summary, '') AS stage_summary
                FROM hdr_event e
                JOIN mst_customer c ON c.customer_id=e.customer_id
                LEFT JOIN det_event_schedule s ON s.event_id=e.event_id AND s.status=true
                LEFT JOIN LATERAL (
                    SELECT STRING_AGG(CONCAT(deliverable_name, ' | ', COALESCE(deliverable_type::text, ''), ' | ', COALESCE(duration::text, ''), ' ', COALESCE(duration_unit::text, ''), ' | ', COALESCE(deliverable_status::text, ''), CASE WHEN remark IS NOT NULL AND remark::text <> '' THEN CONCAT(' | ', remark) ELSE '' END), ', ' ORDER BY event_deliverable_id) AS deliverable_details
                    FROM det_event_deliverable
                    WHERE event_id=e.event_id AND status=true
                ) deliverables ON TRUE
                LEFT JOIN LATERAL (
                    SELECT SUM(percentage) AS total_percentage, STRING_AGG(CONCAT(COALESCE(percentage::text, '0'), '% - ', COALESCE(description::text, '')), ', ' ORDER BY tentative_date, payment_milestone_id) AS payment_terms
                    FROM det_payment_milestone
                    WHERE event_id=e.event_id AND status=true
                ) payment ON TRUE
                LEFT JOIN LATERAL (
                    SELECT STRING_AGG(CONCAT(st.stage_name, ': ', tr.stage_status), ', ' ORDER BY st.sequence_no) AS stage_summary
                    FROM det_event_stage_tracking tr
                    JOIN mst_event_stage st ON st.event_stage_id=tr.event_stage_id
                    WHERE tr.event_id=e.event_id
                ) stage ON TRUE
                WHERE e.status=true AND e.created_at::date BETWEEN $1 AND $2
                ORDER BY e.created_at DESC, e.event_id DESC, s.tentative_date ASC`,
        [start_date, end_date],
      );

      const excelRows = rows.map((row) => ({
        "Event ID": row.event_id,
        "Event Name": row.event_name,
        "Customer Name": row.customer_name,
        "Customer Phone": row.phone_number,
        "Customer Email": row.customer_email,
        Category: row.category,
        "Event Type": row.event_type,
        Occasion: row.occasion,
        Source: row.source,
        "Source Email": row.source_email,
        "Source Mobile No": row.source_mobileno,
        "Event Budget": row.event_budget,
        "Event Status": row.event_status,
        "Tentative Date": row.tentative_date
          ? new Date(row.tentative_date).toISOString().slice(0, 10)
          : "",
        Venue: row.venue,
        Shift: row.shift,
        "Start Time": row.start_time,
        "End Time": row.end_time,
        "Dress Code": row.dress_code,
        Deliverables: row.deliverable_details,
        "Payment Percentage": row.payment_percentage,
        "Payment Terms": row.payment_terms,
        "Stage Summary": row.stage_summary,
        "Created At": row.created_at
          ? new Date(row.created_at)
              .toISOString()
              .slice(0, 19)
              .replace("T", " ")
          : "",
      }));

      const headers = [
        "Event ID",
        "Event Name",
        "Customer Name",
        "Customer Phone",
        "Customer Email",
        "Category",
        "Event Type",
        "Occasion",
        "Source",
        "Source Email",
        "Source Mobile No",
        "Event Budget",
        "Event Status",
        "Tentative Date",
        "Venue",
        "Shift",
        "Start Time",
        "End Time",
        "Dress Code",
        "Deliverables",
        "Payment Percentage",
        "Payment Terms",
        "Stage Summary",
        "Created At",
      ];

      const worksheet = XLSX.utils.json_to_sheet(
        excelRows.length
          ? excelRows
          : [Object.fromEntries(headers.map((header) => [header, ""]))],
        { header: headers },
      );
      const headerStyle = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "1F4E78" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin", color: { rgb: "D9EAF7" } },
          bottom: { style: "thin", color: { rgb: "D9EAF7" } },
          left: { style: "thin", color: { rgb: "D9EAF7" } },
          right: { style: "thin", color: { rgb: "D9EAF7" } },
        },
      };

      headers.forEach((_, index) => {
        const cellRef = XLSX.utils.encode_cell({ r: 0, c: index });
        worksheet[cellRef].s = headerStyle;
      });

      worksheet["!cols"] = headers.map((header) => ({
        wch: Math.max(header.length + 2, 16),
      }));
      worksheet["!rows"] = [{ hpt: 24 }];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Events");

      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
      const fileName = `events_${formatDateInput(start_date)}_to_${formatDateInput(end_date)}.xlsx`;

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"`,
      );

      return res.status(200).send(buffer);
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to download event excel" });
    }
  },

  async uploadQuotationFile(req, res) {
    let client;
    try {
      const uploaded = req.files?.attachment?.[0];
      const fileName = uploaded?.filename;
      const filePath = uploaded
        ? `events/${uploaded.filename}`
        : req.body.file_path;
      if (!fileName || !filePath) {
        return res
          .status(400)
          .json({ status: false, message: "Quotation file is required" });
      }

      client = await pool.connect();
      await client.query("BEGIN");

      const { rows } = await client.query(
        `INSERT INTO det_event_attachment_file (event_id, file_name, file_path, attachment_type, uploaded_by)
                VALUES ($1,$2,$3,'Quotation',$4)
                RETURNING event_attachment_file_id, event_id, file_name, file_path, attachment_type, uploaded_by, uploaded_at, status, created_at`,
        [req.body.event_id, fileName, filePath, actorId(req)],
      );
      await client.query("COMMIT");

      return res
        .status(201)
        .json({
          status: true,
          message: "Quotation file uploaded successfully",
          data: rows[0],
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to upload quotation file" });
    } finally {
      if (client) client.release();
    }
  },

  async updateEvent(req, res) {
    let client;
    try {
      const userId = actorId(req);
      const { event_id } = req.params;
      const data = req.body;
      // Snapshot for emails (2B details, 2C status, 2D/2E deliverables)
      const eventBefore = await getEventState(event_id);
      client = await pool.connect();
      await client.query("BEGIN");

      const existingEvent = await client.query(
        `SELECT event_id
                FROM hdr_event
                WHERE event_id = $1 AND status = TRUE
                FOR UPDATE`,
        [event_id],
      );
      if (!existingEvent.rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({ status: false, message: "Event not found" });
      }

      if (isClosureStatus(data.event_status)) {
        const pendingStages = await validateEventClosure(client, event_id);
        if (pendingStages.length) {
          await client.query("ROLLBACK");
          return res
            .status(400)
            .json({
              status: false,
              message:
                "Event cannot be closed. Please complete the pending stages first.",
              pending_stages: pendingStages,
            });
        }
      }

      const { rows } = await client.query(
        `UPDATE hdr_event
                SET customer_id = $1, enquiry_id = COALESCE($2, enquiry_id), event_name = $3, category = $4, event_type = $5, occasion = $6, source = $7, source_email = $8, source_mobileno = $9, event_budget = $10, event_status = $11, updated_by = $12, updated_at = NOW()
                WHERE event_id = $13
                RETURNING event_id`,
        [
          data.customer_id,
          data.enquiry_id ?? null,
          data.event_name,
          data.category,
          data.event_type,
          data.occasion || null,
          data.source || null,
          data.source_email || null,
          data.source_mobileno || data.source_mobilno || null,
          data.event_budget || null,
          data.event_status,
          userId,
          event_id,
        ],
      );
      if (!rows.length) {
        await client.query("ROLLBACK");
        return res
          .status(404)
          .json({ status: false, message: "Event not found" });
      }

      if (!isClosureStatus(data.event_status)) {
        await syncEventChildren(client, event_id, data, userId);
      }
      if (data.event_status === "Confirmed") {
        await initializeStages(client, event_id, userId);
      }
      if (isClosureStatus(data.event_status)) {
        await initializeStages(client, event_id, userId);
        await closeEventStages(client, event_id, userId);
      }
      await client.query("COMMIT");

      // Emails: 2B details updated, 2C status changed, 2D deliverable sent, 2E deliverable approved
      notifyEventUpdated({ eventId: event_id, before: eventBefore, actorId: userId });

      return res
        .status(200)
        .json({
          status: true,
          message: "Event updated successfully",
          data: { event_id },
        });
    } catch (error) {
      if (client) await client.query("ROLLBACK");
      console.error(error);
      if (error.message?.includes("not found")) {
        return res.status(404).json({ status: false, message: error.message });
      }
      return res
        .status(500)
        .json({ status: false, message: "Unable to update event" });
    } finally {
      if (client) client.release();
    }
  },

  async deleteEvent(req, res) {
    try {
      const { event_id } = req.params;
      const { rows } = await query(
        `UPDATE hdr_event
                 SET status = FALSE, updated_by = $2, updated_at = NOW()
                 WHERE event_id = $1 AND status = TRUE
                 RETURNING event_id, event_name, status, updated_by, updated_at`,
        [event_id, actorId(req)],
      );
      if (!rows.length) {
        return res
          .status(404)
          .json({
            status: false,
            message: "Event not found or already deleted",
          });
      }
      return res
        .status(200)
        .json({
          status: true,
          message: "Event deleted successfully",
          data: rows[0],
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to delete event" });
    }
  },

  async updateEventDeliverableDatesForAdmin(req, res) {
    try {
      const { event_deliverable_id } = req.params;
      const data = req.body;
      const deliverableBefore = await getDeliverableState(event_deliverable_id);
      const { rows } = await query(
        `UPDATE det_event_deliverable
                SET sent_to_client_date = COALESCE($1::timestamp, sent_to_client_date), client_approval_date = COALESCE($2::timestamp, client_approval_date), deliverable_status = CASE WHEN $3::citext IS NOT NULL THEN $3::citext WHEN $1::timestamp IS NOT NULL OR $2::timestamp IS NOT NULL THEN 'In Progress'::citext ELSE deliverable_status END, updated_by = $4, updated_at = NOW()
                WHERE event_deliverable_id = $5
                RETURNING event_deliverable_id, event_id, deliverable_name, deliverable_category, duration, deliverable_status, sent_to_client_date, client_approval_date, updated_at`,
        [
          data.sent_to_client_date ?? null,
          data.client_approval_date ?? null,
          data.deliverable_status ?? null,
          actorId(req),
          event_deliverable_id,
        ],
      );
      if (!rows.length) {
        return res
          .status(404)
          .json({ status: false, message: "Deliverable not found" });
      }
      // Emails: 2D deliverable sent to client, 2E deliverable approved by client
      notifyDeliverableUpdated({ deliverableId: event_deliverable_id, before: deliverableBefore });
      return res
        .status(200)
        .json({
          status: true,
          message: "Deliverable updated successfully",
          data: rows[0],
        });
    } catch (error) {
      console.error(error);
      return res
        .status(500)
        .json({ status: false, message: "Unable to update deliverable" });
    }
  },
};

export default EVENT;
