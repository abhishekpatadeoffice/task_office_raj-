import query from "../../util/db.js";
import { resolveApplicationArea, LOW_USAGE_ACTIVITY_THRESHOLD, LOW_USAGE_USER_THRESHOLD } from "../../util/applicationAreaMapping.js";

const numericBudget = (alias) => `CASE WHEN ${alias}.event_budget::text ~ '^\\s*[0-9]+(\\.[0-9]+)?\\s*$' THEN ${alias}.event_budget::numeric ELSE 0 END`;

const dateOnly = (date) => date.toISOString().slice(0, 10);

const defaultFinancialYear = () => {
    const today = new Date();
    const year = today.getMonth() + 1 >= 4 ? today.getFullYear() : today.getFullYear() - 1;
    return {
        start: `${year}-04-01`,
        end: `${year + 1}-03-31`
    };
};

const previousYearRange = (start, end) => {
    const prevStart = new Date(start);
    const prevEnd = new Date(end);
    prevStart.setFullYear(prevStart.getFullYear() - 1);
    prevEnd.setFullYear(prevEnd.getFullYear() - 1);
    return {
        start: dateOnly(prevStart),
        end: dateOnly(prevEnd)
    };
};

const paramAnchor = "_param_anchor AS (SELECT $1::date AS date_from, $2::date AS date_to, $3::citext AS event_status, $4::bigint AS department_id, $5::bigint AS customer_id, $6::citext AS city, $7::int AS upcoming_days)";

const hrParamAnchor = "_hr_param_anchor AS (SELECT $1::date AS as_of_date, $2::date AS window_end, $3::bigint AS department_id, $4::citext AS event_status, $5::citext AS city, $6::bigint AS event_id)";

const hrEmployeesScope = `
    employees_scope AS (
        SELECT u.id AS user_id, u.first_name, u.last_name, ur.department_id, dept.department_name, r.role_name
        FROM user_details u
        JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
        LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
        LEFT JOIN mst_role r ON r.role_id = ur.role_id AND r.status = TRUE
        WHERE u.status = TRUE
        AND ($3::bigint IS NULL OR ur.department_id = $3)
    )
`;

const hrOnLeaveToday = `
    on_leave_today AS (
        SELECT DISTINCT user_id FROM trn_user_leave
        WHERE status = TRUE AND leave_status = 'Approved'
        AND (SELECT as_of_date FROM _hr_param_anchor) BETWEEN start_date AND end_date
    )
`;

const hrAssignmentsScope = `
    assignments_scope AS (
        SELECT ta.event_team_assignment_id, ta.user_id, ta.assignment_status, ta.assigned_at,
            s.event_schedule_id, s.tentative_date, s.start_time, s.end_time, e.event_id, e.event_name
        FROM det_event_team_assignment ta
        JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id AND t.status = TRUE
        JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id AND s.status = TRUE
        JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
        WHERE ta.status = TRUE AND e.event_status != 'Cancelled'
        AND ($4::citext IS NULL OR e.event_status = $4)
        AND ($5::citext IS NULL OR s.city = $5)
        AND ($6::bigint IS NULL OR e.event_id = $6)
    )
`;

const acctParamAnchor = "_acct_param_anchor AS (SELECT $1::date AS as_of_date, $2::date AS week_end, $3::citext AS event_status, $4::bigint AS customer_id, $5::citext AS city, $6::bigint AS event_id)";

const acctEventsScope = `
    events_scope AS (
        SELECT e.event_id, e.event_name, ${numericBudget("e")} AS budget
        FROM hdr_event e
        WHERE e.status = TRUE AND e.event_status != 'Cancelled'
        AND ($3::citext IS NULL OR e.event_status = $3)
        AND ($4::bigint IS NULL OR e.customer_id = $4)
        AND ($5::citext IS NULL OR EXISTS (
            SELECT 1 FROM det_event_schedule s WHERE s.event_id = e.event_id AND s.status = TRUE AND s.city = $5
        ))
        AND ($6::bigint IS NULL OR e.event_id = $6)
    )
`;

const acctEventPayments = `
    event_payments AS (
        SELECT ev.event_id, ev.event_name, ev.budget,
            COALESCE(SUM(CASE WHEN p.payment_type = 'Refund' THEN -p.amount ELSE p.amount END), 0) AS total_received
        FROM events_scope ev
        LEFT JOIN trn_event_payment p ON p.event_id = ev.event_id AND p.status = TRUE
        GROUP BY ev.event_id, ev.event_name, ev.budget
    )
`;

const acctMilestoneStatus = `
    milestones AS (
        SELECT m.payment_milestone_id, m.event_id, ep.event_name, m.description AS milestone_name, m.tentative_date AS due_date,
            (m.percentage / 100.0 * ep.budget) AS milestone_amount,
            (SUM(m.percentage) OVER (PARTITION BY m.event_id ORDER BY m.tentative_date NULLS LAST, m.payment_milestone_id) / 100.0 * ep.budget) AS threshold_amount,
            ep.total_received
        FROM det_payment_milestone m
        JOIN event_payments ep ON ep.event_id = m.event_id
        WHERE m.status = TRUE
    ), milestone_status AS (
        SELECT *,
            CASE
                WHEN total_received >= threshold_amount THEN 'Paid'
                WHEN due_date IS NOT NULL AND due_date < (SELECT as_of_date FROM _acct_param_anchor) THEN 'Overdue'
                ELSE 'Pending'
            END AS milestone_payment_status
        FROM milestones
    )
`;

const currentMonthRange = () => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { start: dateOnly(start), end: dateOnly(end) };
};

const salesParamAnchor = "_sales_param_anchor AS (SELECT $1::date AS date_from, $2::date AS date_to, $3::citext AS event_status, $4::bigint AS customer_id, $5::citext AS city, $6::date AS window_end, $7::int AS new_days)";

const salesEventFilter = (alias) => `
    ${alias}.status = TRUE
    AND ($3::citext IS NULL OR ${alias}.event_status = $3)
    AND ($4::bigint IS NULL OR ${alias}.customer_id = $4)
    AND ($5::citext IS NULL OR EXISTS (
        SELECT 1 FROM det_event_schedule sfcs
        WHERE sfcs.event_id = ${alias}.event_id AND sfcs.status = TRUE AND sfcs.city = $5
    ))
`;

const salesEnquiryParamAnchor = "_sales_enq_anchor AS (SELECT $1::date AS date_from, $2::date AS date_to, $3::citext AS source, $4::bigint AS assigned_to, $5::citext AS priority)";

const salesEnquiryFilter = (alias) => `
    ${alias}.status = TRUE
    AND ($3::citext IS NULL OR ${alias}.source = $3)
    AND ($4::bigint IS NULL OR ${alias}.assigned_to = $4)
    AND ($5::citext IS NULL OR ${alias}.priority = $5)
`;

const commonEventFilter = (alias) => `
    ${alias}.status = TRUE
    AND ($3::citext IS NULL OR ${alias}.event_status = $3)
    AND ($5::bigint IS NULL OR ${alias}.customer_id = $5)
    AND ($6::citext IS NULL OR EXISTS (
        SELECT 1 FROM det_event_schedule fcs
        WHERE fcs.event_id = ${alias}.event_id AND fcs.status = TRUE AND fcs.city = $6
    ))
`;

const storeParamAnchor = "_store_param_anchor AS (SELECT $1::date AS as_of_date, $2::date AS window_end, $3::citext AS category, $4::citext AS ownership_type, $5::bigint AS equipment_id)";

const storeEquipmentFilter = (alias) => `
    ${alias}.status = TRUE
    AND ($3::citext IS NULL OR ${alias}.category = $3)
    AND ($4::citext IS NULL OR ${alias}.ownership_type = $4)
    AND ($5::bigint IS NULL OR ${alias}.equipment_id = $5)
`;

const storeEquipmentScope = `
    equipment_scope AS (
        SELECT eq.equipment_id, eq.equipment_name, eq.total_quantity
        FROM mst_equipment eq
        WHERE ${storeEquipmentFilter("eq")}
    )
`;

const storeStockScope = `
    stock_scope AS (
        SELECT es.equipment_id,
            COALESCE(st.available_qty, 0) AS available_qty,
            COALESCE(st.maintenance_qty, 0) AS maintenance_qty
        FROM equipment_scope es
        LEFT JOIN trn_equipment_stock st ON st.equipment_id = es.equipment_id
    )
`;

const storeAssignmentScope = `
    assignment_scope AS (
        SELECT a.event_equipment_assignment_id, a.equipment_id, a.qty, a.assignment_status, a.start_date, a.end_date, a.returned_at
        FROM det_event_equipment_assignment a
        JOIN equipment_scope es ON es.equipment_id = a.equipment_id
        WHERE a.status = TRUE
    )
`;

const editParamAnchor = "_edit_param_anchor AS (SELECT $1::date AS as_of_date, $2::int AS new_days, $3::bigint AS editor_id, $4::bigint AS event_id)";

const editDeliverablesScope = `
    deliverables_scope AS (
        SELECT d.event_deliverable_id, d.event_id, e.event_name, d.deliverable_name, d.deliverable_category,
            d.deliverable_status, d.created_at, d.client_approval_date,
            CASE
                WHEN d.deliverable_category IN ('Edited Photos Link', 'Album', 'Frame', 'Magazine') THEN 'Photo'
                WHEN d.deliverable_category IN ('Teaser', 'Short Video', 'Long Video', 'Highlight', 'Film', 'Reel') THEN 'Video'
                ELSE 'Other'
            END AS department_type,
            (sch.last_date + COALESCE(d.duration, 0)) AS due_date
        FROM det_event_deliverable d
        JOIN hdr_event e ON e.event_id = d.event_id AND e.status = TRUE
        LEFT JOIN LATERAL (
            SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = d.event_id AND status = TRUE
        ) sch ON TRUE
        WHERE d.status = TRUE
        AND ($4::bigint IS NULL OR d.event_id = $4)
    )
`;

const editDeliverablesStatus = `
    deliverables_status AS (
        SELECT *,
            CASE
                WHEN deliverable_status = 'Pending' THEN 'pending'
                WHEN deliverable_status = 'In Progress' THEN 'in_progress'
                WHEN deliverable_status = 'Completed' THEN 'qc_review_pending'
                WHEN deliverable_status = 'Delivered' THEN 'delivered'
                WHEN deliverable_status = 'Approved' THEN 'completed'
            END AS status_bucket,
            (deliverable_status NOT IN ('Delivered', 'Approved') AND due_date IS NOT NULL
                AND due_date < (SELECT as_of_date FROM _edit_param_anchor)) AS is_overdue,
            (deliverable_status NOT IN ('Delivered', 'Approved') AND due_date IS NOT NULL
                AND due_date = (SELECT as_of_date FROM _edit_param_anchor)) AS is_due_today
        FROM deliverables_scope
    )
`;

const editorWorkloadQuery = (countColumn) => `
    WITH ${editParamAnchor}
    SELECT u.id AS editor_id, (u.first_name || ' ' || u.last_name) AS editor_name,
        COUNT(*) FILTER (WHERE et.task_status = 'Pending')::int AS pending,
        COUNT(*) FILTER (WHERE et.task_status IN ('Assigned', 'In Progress'))::int AS in_progress,
        COUNT(*) FILTER (WHERE et.task_status = 'Completed')::int AS completed,
        COUNT(*) FILTER (WHERE et.task_status = 'Rejected')::int AS rejected,
        COUNT(*)::int AS assigned_total
    FROM det_event_editing_task et
    JOIN user_details u ON u.id = et.editor_id
    WHERE et.${countColumn} > 0
    AND ($3::bigint IS NULL OR et.editor_id = $3)
    GROUP BY u.id, u.first_name, u.last_name
    ORDER BY assigned_total DESC
`;

const editDeliverablesListQuery = (departmentType) => `
    WITH ${editParamAnchor}, ${editDeliverablesScope}, ${editDeliverablesStatus}
    SELECT event_id, event_name, deliverable_name, deliverable_status, status_bucket, due_date
    FROM deliverables_status
    WHERE department_type = '${departmentType}'
    ORDER BY due_date ASC NULLS LAST, event_id
    LIMIT 30
`;

const socialParamAnchor = "_social_param_anchor AS (SELECT $1::date AS date_from, $2::date AS date_to, $3::citext AS source, $4::date AS window_end)";

const usageParamAnchor = "_usage_param_anchor AS (SELECT $1::date AS date_from, $2::date AS date_to, $3::citext AS platform, $4::bigint AS user_id, $5::int AS session_validity_days)";

const platformCase = (alias) => `
    COALESCE(${alias}.platform, CASE
        WHEN ${alias}.user_agent IS NULL THEN 'Unknown'
        WHEN ${alias}.user_agent ILIKE '%android%' THEN 'Android'
        WHEN ${alias}.user_agent ILIKE '%iphone%' OR ${alias}.user_agent ILIKE '%ipad%'
            OR ${alias}.user_agent ILIKE '%ios%' OR ${alias}.user_agent ILIKE '%cfnetwork%' THEN 'iOS'
        ELSE 'Web'
    END)
`;

const usageActivityScope = `
    activity_filtered AS (
        SELECT a.activity_log_id, a.user_id, a.endpoint, a.method, a.created_at, ${platformCase("a")} AS platform
        FROM trn_user_activity_log a
        WHERE a.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
        AND ($4::bigint IS NULL OR a.user_id = $4)
    ), platform_filtered AS (
        SELECT * FROM activity_filtered WHERE ($3::citext IS NULL OR platform = $3)
    )
`;

const aggregateApplicationAreas = (endpointRows) => {
    const areaMap = new Map();

    for (const row of endpointRows) {
        const area = resolveApplicationArea(row.endpoint);
        const entry = areaMap.get(area) || { activity_count: 0, userSet: new Set() };
        entry.activity_count += Number(row.hit_count || 0);
        for (const userId of row.user_ids || []) {
            entry.userSet.add(userId);
        }
        areaMap.set(area, entry);
    }

    return Array.from(areaMap.entries())
        .map(([area_name, entry]) => ({
            area_name,
            activity_count: entry.activity_count,
            unique_users: entry.userSet.size
        }))
        .sort((a, b) => b.activity_count - a.activity_count);
};

const findLowUsageAreas = (applicationAreaUsage) => applicationAreaUsage.filter(
    (area) => area.activity_count < LOW_USAGE_ACTIVITY_THRESHOLD || area.unique_users < LOW_USAGE_USER_THRESHOLD
);

const officeParamAnchor = "_office_param_anchor AS (SELECT $1::date AS as_of_date, $2::date AS window_end, $3::bigint AS department_id, $4::citext AS city, $5::int AS completed_days)";

const officeSchedulesScope = `
    schedules_scope AS (
        SELECT s.event_schedule_id, s.event_id, s.tentative_date, s.start_time, s.end_time, s.venue, s.city,
            e.event_name, c.customer_name
        FROM det_event_schedule s
        JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
        JOIN mst_customer c ON c.customer_id = e.customer_id
        WHERE s.status = TRUE AND e.event_status != 'Cancelled'
        AND ($4::citext IS NULL OR s.city = $4)
    )
`;

const officeChecklistsScope = `
    checklists_scope AS (
        SELECT h.checklist_id, h.event_id, h.checklist_name, h.checklist_status, h.created_at,
            dept.department_id, dept.department_name, sch.last_date
        FROM hdr_checklist h
        JOIN hdr_event e ON e.event_id = h.event_id AND e.status = TRUE
        LEFT JOIN user_relational ur ON ur.user_id = h.created_by AND ur.status = TRUE
        LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
        LEFT JOIN LATERAL (
            SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = h.event_id AND status = TRUE
        ) sch ON TRUE
        WHERE h.status = TRUE
        AND ($3::bigint IS NULL OR dept.department_id = $3)
    )
`;

const officeFollowupsScope = `
    followups_scope AS (
        SELECT f.enquiry_followup_id, f.enquiry_id, f.followup_datetime, f.notes, ec.customer_name
        FROM det_enquiry_followup f
        JOIN hdr_enquiry en ON en.enquiry_id = f.enquiry_id AND en.status = TRUE
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id = f.enquiry_id
        WHERE f.status = TRUE AND en.enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')
    )
`;

const DASHBOARD = {
    async getDashboardData(req, res) {
        try {
            const financialYear = defaultFinancialYear();
            const { fy_start = financialYear.start, fy_end = financialYear.end, upcoming_month = new Date().getMonth() + 1, upcoming_year = new Date().getFullYear() } = req.body || {};
            const previousYear = previousYearRange(fy_start, fy_end);

            const { rows: kpiRows } = await query(
                `WITH current_payments AS (
                    SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_revenue
                    FROM trn_event_payment
                    WHERE status = TRUE AND paid_at::date BETWEEN $1 AND $2
                ), previous_payments AS (
                    SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_revenue
                    FROM trn_event_payment
                    WHERE status = TRUE AND paid_at::date BETWEEN $3 AND $4
                ), event_finance AS (
                    SELECT e.event_id, ${numericBudget("e")} AS budget, COALESCE(paid.total_paid, 0) AS total_paid
                    FROM hdr_event e
                    LEFT JOIN LATERAL (
                        SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                        FROM trn_event_payment
                        WHERE event_id = e.event_id AND status = TRUE
                    ) paid ON TRUE
                    WHERE e.status = TRUE AND e.event_status != 'Cancelled'
                )
                SELECT (SELECT COUNT(*)::int FROM hdr_enquiry WHERE status = TRUE AND created_at::date BETWEEN $1 AND $2) AS total_enquiries, (SELECT COUNT(*)::int FROM hdr_enquiry WHERE status = TRUE AND enquiry_status = 'Confirmed' AND created_at::date BETWEEN $1 AND $2) AS confirmed_enquiries, (SELECT COUNT(DISTINCT customer_id)::int FROM hdr_event WHERE status = TRUE) AS active_customers, (SELECT COUNT(DISTINCT e.event_id)::int FROM hdr_event e JOIN det_event_schedule s ON s.event_id = e.event_id AND s.status = TRUE WHERE e.status = TRUE AND s.tentative_date >= CURRENT_DATE) AS upcoming_events, (SELECT total_revenue FROM current_payments) AS total_revenue, (SELECT total_revenue FROM previous_payments) AS previous_revenue, (SELECT COALESCE(SUM(budget), 0) FROM event_finance) AS total_booking_value, (SELECT COALESCE(SUM(GREATEST(budget - total_paid, 0)), 0) FROM event_finance) AS pending_payment_amount`,
                [fy_start, fy_end, previousYear.start, previousYear.end]
            );

            const kpi = kpiRows[0];
            const currentRevenue = Number(kpi.total_revenue || 0);
            const previousRevenue = Number(kpi.previous_revenue || 0);
            const revenueGrowthAmount = currentRevenue - previousRevenue;
            const revenueGrowthPercentage = previousRevenue ? (revenueGrowthAmount / previousRevenue) * 100 : currentRevenue > 0 ? 100 : 0;
            const enquiryTotal = Number(kpi.total_enquiries || 0);
            const confirmedEnquiries = Number(kpi.confirmed_enquiries || 0);

            const { rows: recentEnquiries } = await query(
                `SELECT e.enquiry_id, e.enquiry_code, ec.customer_name, ec.phone_number, e.category, e.source, e.priority, e.enquiry_status, e.created_at
                FROM hdr_enquiry e
                LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id = e.enquiry_id
                WHERE e.status = TRUE
                ORDER BY e.created_at DESC
                LIMIT 8`
            );

            const { rows: upcomingEvents } = await query(
                `SELECT EXTRACT(DAY FROM s.tentative_date)::int AS day, TO_CHAR(s.tentative_date, 'YYYY-MM-DD') AS date, COUNT(DISTINCT e.event_id)::int AS total_events, JSON_AGG(JSON_BUILD_OBJECT('event_id', e.event_id, 'event_name', e.event_name, 'customer_name', c.customer_name, 'venue', s.venue, 'city', s.city, 'start_time', s.start_time, 'end_time', s.end_time, 'status', e.event_status) ORDER BY s.start_time, e.event_id) AS events
                FROM det_event_schedule s
                JOIN hdr_event e ON e.event_id = s.event_id
                JOIN mst_customer c ON c.customer_id = e.customer_id
                WHERE s.status = TRUE AND e.status = TRUE AND EXTRACT(MONTH FROM s.tentative_date) = $1 AND EXTRACT(YEAR FROM s.tentative_date) = $2
                GROUP BY day, date
                ORDER BY date`,
                [upcoming_month, upcoming_year]
            );

            const { rows: revenueGraph } = await query(
                `WITH months AS (
                    SELECT generate_series(date_trunc('month', $1::date), date_trunc('month', $2::date), interval '1 month') AS month_start
                ), revenue AS (
                    SELECT date_trunc('month', paid_at)::date AS month_start, COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS revenue
                    FROM trn_event_payment
                    WHERE status = TRUE AND paid_at::date BETWEEN $1 AND $2
                    GROUP BY date_trunc('month', paid_at)::date
                )
                SELECT TO_CHAR(m.month_start, 'Mon') AS month, m.month_start AS sort_date, COALESCE(r.revenue, 0) AS revenue
                FROM months m
                LEFT JOIN revenue r ON r.month_start = m.month_start::date
                ORDER BY m.month_start`,
                [fy_start, fy_end]
            );

            const { rows: eventStatusSummary } = await query(
                `SELECT event_status, COUNT(*)::int AS total
                FROM hdr_event
                WHERE status = TRUE
                GROUP BY event_status
                ORDER BY total DESC`
            );

            const { rows: categorySummary } = await query(
                `SELECT e.category, COUNT(DISTINCT e.event_id)::int AS total_events, COALESCE(SUM(${numericBudget("e")}), 0) AS booking_value, COALESCE(SUM(paid.total_paid), 0) AS received_amount
                FROM hdr_event e
                LEFT JOIN LATERAL (
                    SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                    FROM trn_event_payment
                    WHERE event_id = e.event_id AND status = TRUE
                ) paid ON TRUE
                WHERE e.status = TRUE
                GROUP BY e.category
                ORDER BY booking_value DESC`
            );

            const { rows: sourceSummary } = await query(
                `SELECT source, COUNT(*)::int AS total
                FROM hdr_enquiry
                WHERE status = TRUE AND created_at::date BETWEEN $1 AND $2
                GROUP BY source
                ORDER BY total DESC`,
                [fy_start, fy_end]
            );

            const { rows: operationsRows } = await query(
                `SELECT (SELECT COUNT(*)::int FROM det_event_schedule s JOIN hdr_event e ON e.event_id = s.event_id WHERE s.status = TRUE AND e.status = TRUE AND s.tentative_date >= CURRENT_DATE AND NOT EXISTS (SELECT 1 FROM hdr_event_team t WHERE t.event_schedule_id = s.event_schedule_id AND t.status = TRUE)) AS unassigned_upcoming_schedules, (SELECT COUNT(*)::int FROM det_event_team_assignment WHERE status = TRUE AND assignment_status = 'pending') AS pending_team_responses, (SELECT COUNT(*)::int FROM hdr_checklist WHERE status = TRUE AND checklist_status != 'Completed') AS pending_checklists, (SELECT COUNT(*)::int FROM det_event_deliverable d JOIN hdr_event e ON e.event_id = d.event_id LEFT JOIN LATERAL (SELECT MAX(tentative_date) AS last_event_date FROM det_event_schedule WHERE event_id = d.event_id AND status = TRUE) s ON TRUE WHERE d.status = TRUE AND e.status = TRUE AND d.deliverable_status NOT IN ('Completed', 'Delivered', 'Approved') AND s.last_event_date IS NOT NULL AND (s.last_event_date + COALESCE(d.duration, 0)) < CURRENT_DATE) AS overdue_deliverables, (SELECT COUNT(*)::int FROM hdr_event_editing_assignment WHERE assignment_status NOT IN ('Completed', 'Cancelled') AND end_date IS NOT NULL AND end_date < CURRENT_DATE) AS overdue_editing_assignments, (SELECT COUNT(*)::int FROM det_event_equipment_assignment a JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id WHERE a.status = TRUE AND a.assignment_status = 'Assigned' AND s.tentative_date < CURRENT_DATE) AS equipment_pending_return`
            );

            return res.status(200).json({
                status: true,
                message: "Dashboard fetched successfully",
                filters: {
                    fy_start,
                    fy_end,
                    upcoming_month: Number(upcoming_month),
                    upcoming_year: Number(upcoming_year)
                },
                kpis: {
                    total_enquiries: enquiryTotal,
                    confirmed_enquiries: confirmedEnquiries,
                    enquiry_conversion_percentage: enquiryTotal ? Number(((confirmedEnquiries / enquiryTotal) * 100).toFixed(2)) : 0,
                    active_customers: Number(kpi.active_customers || 0),
                    upcoming_events: Number(kpi.upcoming_events || 0),
                    total_revenue: currentRevenue,
                    total_booking_value: Number(kpi.total_booking_value || 0),
                    pending_payment_amount: Number(kpi.pending_payment_amount || 0),
                    revenue_variance: Number(revenueGrowthPercentage.toFixed(2)),
                    total_revenue_summary: {
                        amount: currentRevenue,
                        previous_financial_year_amount: previousRevenue,
                        growth_from_previous_financial_year_amount: revenueGrowthAmount,
                        growth_from_previous_financial_year_percentage: Number(revenueGrowthPercentage.toFixed(2))
                    }
                },
                recent_enquiries: recentEnquiries,
                upcoming_events_month: upcomingEvents,
                revenue_graph: revenueGraph,
                admin_overview: {
                    event_status_summary: eventStatusSummary,
                    category_summary: categorySummary,
                    enquiry_source_summary: sourceSummary,
                    operations_attention: operationsRows[0]
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch dashboard"
            });
        }
    },

    async getMDDashboard(req, res) {
        try {
            const financialYear = defaultFinancialYear();
            const body = req.body || {};
            const date_from = body.date_from ?? financialYear.start;
            const date_to = body.date_to ?? financialYear.end;
            const upcoming_days = body.upcoming_days ?? 30;
            const event_status = body.event_status ?? null;
            const department_id = body.department_id ?? null;
            const customer_id = body.customer_id ?? null;
            const city = body.city ?? null;

            const params = [date_from, date_to, event_status, department_id, customer_id, city, upcoming_days];

            const { rows: kpiRows } = await query(
                `WITH ${paramAnchor}, events_filtered AS (
                    SELECT e.event_id, e.event_status, e.created_at, ${numericBudget("e")} AS budget
                    FROM hdr_event e
                    WHERE ${commonEventFilter("e")}
                ), registered AS (
                    SELECT COUNT(*)::int AS total FROM events_filtered WHERE created_at::date BETWEEN $1 AND $2
                ), status_counts AS (
                    SELECT event_status, COUNT(*)::int AS total FROM events_filtered GROUP BY event_status
                ), upcoming AS (
                    SELECT COUNT(DISTINCT e.event_id)::int AS total
                    FROM hdr_event e
                    JOIN det_event_schedule s ON s.event_id = e.event_id AND s.status = TRUE
                    WHERE ${commonEventFilter("e")} AND e.event_status != 'Cancelled'
                    AND s.tentative_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + ($7::int) * INTERVAL '1 day')
                ), today AS (
                    SELECT COUNT(DISTINCT e.event_id)::int AS total
                    FROM hdr_event e
                    JOIN det_event_schedule s ON s.event_id = e.event_id AND s.status = TRUE
                    WHERE ${commonEventFilter("e")} AND e.event_status != 'Cancelled' AND s.tentative_date = CURRENT_DATE
                ), payment AS (
                    SELECT COALESCE(SUM(GREATEST(ef.budget - COALESCE(paid.total_paid, 0), 0)), 0) AS pending_amount
                    FROM events_filtered ef
                    LEFT JOIN LATERAL (
                        SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                        FROM trn_event_payment WHERE event_id = ef.event_id AND status = TRUE
                    ) paid ON TRUE
                    WHERE ef.event_status != 'Cancelled'
                )
                SELECT
                    (SELECT total FROM registered) AS total_events_registered,
                    (SELECT total FROM upcoming) AS upcoming_events,
                    (SELECT total FROM today) AS todays_events,
                    (SELECT pending_amount FROM payment) AS payment_pending_amount,
                    COALESCE((SELECT JSON_AGG(sc) FROM status_counts sc), '[]'::json) AS status_breakdown`,
                params
            );

            const { rows: issueRows } = await query(
                `WITH ${paramAnchor}, issues AS (
                    SELECT e.event_id, e.event_name, ('Overdue deliverable: ' || d.deliverable_name) AS issue,
                        dept.department_id, dept.department_name, 1 AS severity
                    FROM det_event_deliverable d
                    JOIN hdr_event e ON e.event_id = d.event_id
                    LEFT JOIN LATERAL (
                        SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = d.event_id AND status = TRUE
                    ) sch ON TRUE
                    LEFT JOIN user_relational ur ON ur.user_id = COALESCE(d.completed_by, d.created_by) AND ur.status = TRUE
                    LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND d.status = TRUE AND d.deliverable_status NOT IN ('Completed', 'Delivered', 'Approved')
                    AND sch.last_date IS NOT NULL AND (sch.last_date + COALESCE(d.duration, 0)) < CURRENT_DATE
                    AND ($4::bigint IS NULL OR dept.department_id = $4)

                    UNION ALL

                    SELECT e.event_id, e.event_name, 'Overdue editing assignment' AS issue,
                        dept.department_id, dept.department_name, 1 AS severity
                    FROM hdr_event_editing_assignment a
                    JOIN hdr_event e ON e.event_id = a.event_id
                    LEFT JOIN user_relational ur ON ur.user_id = a.team_lead_id AND ur.status = TRUE
                    LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND a.assignment_status NOT IN ('Completed', 'Cancelled') AND a.end_date IS NOT NULL AND a.end_date < CURRENT_DATE
                    AND ($4::bigint IS NULL OR dept.department_id = $4)

                    UNION ALL

                    SELECT e.event_id, e.event_name, ('Pending checklist: ' || h.checklist_name) AS issue,
                        dept.department_id, dept.department_name, 2 AS severity
                    FROM hdr_checklist h
                    JOIN hdr_event e ON e.event_id = h.event_id
                    LEFT JOIN LATERAL (
                        SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = h.event_id AND status = TRUE
                    ) sch ON TRUE
                    LEFT JOIN user_relational ur ON ur.user_id = h.created_by AND ur.status = TRUE
                    LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND h.status = TRUE AND h.checklist_status != 'Completed'
                    AND sch.last_date IS NOT NULL AND sch.last_date < CURRENT_DATE
                    AND ($4::bigint IS NULL OR dept.department_id = $4)

                    UNION ALL

                    SELECT e.event_id, e.event_name,
                        ('Unassigned team for shoot on ' || TO_CHAR(s.tentative_date, 'YYYY-MM-DD')) AS issue,
                        NULL::bigint AS department_id, NULL::citext AS department_name, 3 AS severity
                    FROM det_event_schedule s
                    JOIN hdr_event e ON e.event_id = s.event_id
                    WHERE ${commonEventFilter("e")}
                    AND s.status = TRUE AND e.event_status != 'Cancelled' AND s.tentative_date >= CURRENT_DATE
                    AND NOT EXISTS (SELECT 1 FROM hdr_event_team t WHERE t.event_schedule_id = s.event_schedule_id AND t.status = TRUE)
                    AND $4::bigint IS NULL
                )
                SELECT
                    (SELECT COUNT(DISTINCT event_id)::int FROM issues WHERE severity IN (1, 2)) AS delivery_delayed_events,
                    (SELECT COUNT(DISTINCT event_id)::int FROM issues) AS events_requiring_urgent_attention,
                    COALESCE((
                        SELECT JSON_AGG(x) FROM (
                            SELECT event_id, event_name, issue, department_name AS responsible_department
                            FROM issues ORDER BY severity, event_id LIMIT 10
                        ) x
                    ), '[]'::json) AS attention_list`,
                params
            );

            const { rows: departmentPerformance } = await query(
                `WITH ${paramAnchor}, workload AS (
                    SELECT dept.department_id, dept.department_name,
                        CASE
                            WHEN ta.assignment_status = 'pending' THEN 'pending'
                            WHEN ta.assignment_status = 'accepted' AND s.tentative_date >= CURRENT_DATE THEN 'in_progress'
                            WHEN ta.assignment_status = 'accepted' AND s.tentative_date < CURRENT_DATE THEN 'completed'
                        END AS bucket
                    FROM det_event_team_assignment ta
                    JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id AND t.status = TRUE
                    JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id AND s.status = TRUE
                    JOIN hdr_event e ON e.event_id = s.event_id
                    JOIN user_relational ur ON ur.user_id = ta.user_id AND ur.status = TRUE
                    JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND ta.status = TRUE AND ta.assignment_status != 'rejected'
                    AND ($4::bigint IS NULL OR dept.department_id = $4)

                    UNION ALL

                    SELECT dept.department_id, dept.department_name,
                        CASE et.task_status
                            WHEN 'Completed' THEN 'completed'
                            WHEN 'In Progress' THEN 'in_progress'
                            WHEN 'Assigned' THEN 'in_progress'
                            WHEN 'Pending' THEN 'pending'
                        END AS bucket
                    FROM det_event_editing_task et
                    JOIN hdr_event_editing_assignment a ON a.event_editing_assignment_id = et.event_editing_assignment_id
                    JOIN hdr_event e ON e.event_id = a.event_id
                    LEFT JOIN user_relational ur ON ur.user_id = et.editor_id AND ur.status = TRUE
                    LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND et.task_status != 'Rejected'
                    AND ($4::bigint IS NULL OR dept.department_id = $4)

                    UNION ALL

                    SELECT dept.department_id, dept.department_name,
                        CASE h.checklist_status
                            WHEN 'Completed' THEN 'completed'
                            WHEN 'In Progress' THEN 'in_progress'
                            WHEN 'Pending' THEN 'pending'
                        END AS bucket
                    FROM hdr_checklist h
                    JOIN hdr_event e ON e.event_id = h.event_id
                    LEFT JOIN user_relational ur ON ur.user_id = h.created_by AND ur.status = TRUE
                    LEFT JOIN mst_department dept ON dept.department_id = ur.department_id AND dept.status = TRUE
                    WHERE ${commonEventFilter("e")}
                    AND h.status = TRUE
                    AND ($4::bigint IS NULL OR dept.department_id = $4)
                )
                SELECT department_id, department_name,
                    COUNT(*) FILTER (WHERE bucket = 'pending')::int AS pending,
                    COUNT(*) FILTER (WHERE bucket = 'in_progress')::int AS in_progress,
                    COUNT(*) FILTER (WHERE bucket = 'completed')::int AS completed
                FROM workload
                WHERE department_id IS NOT NULL
                GROUP BY department_id, department_name
                ORDER BY department_name`,
                params
            );

            const { rows: paymentOverviewRows } = await query(
                `WITH ${paramAnchor}
                SELECT
                    COALESCE(SUM(${numericBudget("e")}), 0) AS total_event_value,
                    COALESCE(SUM(paid.total_paid), 0) AS received_amount,
                    COALESCE(SUM(GREATEST(${numericBudget("e")} - paid.total_paid, 0)), 0) AS pending_amount,
                    COALESCE(SUM(CASE WHEN sch.last_date IS NOT NULL AND sch.last_date < CURRENT_DATE
                        THEN GREATEST(${numericBudget("e")} - paid.total_paid, 0) ELSE 0 END), 0) AS overdue_amount
                FROM hdr_event e
                LEFT JOIN LATERAL (
                    SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                    FROM trn_event_payment WHERE event_id = e.event_id AND status = TRUE
                ) paid ON TRUE
                LEFT JOIN LATERAL (
                    SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = e.event_id AND status = TRUE
                ) sch ON TRUE
                WHERE ${commonEventFilter("e")} AND e.event_status != 'Cancelled'`,
                params
            );

            const kpi = kpiRows[0];
            const issueSummary = issueRows[0];
            const paymentOverview = paymentOverviewRows[0];

            const statusMap = {};
            for (const row of kpi.status_breakdown) {
                statusMap[row.event_status] = row.total;
            }
            const ongoingEvents = statusMap["In Progress"] || 0;
            const completedEvents = (statusMap["Completed"] || 0) + (statusMap["Closed"] || 0);
            const cancelledEvents = statusMap["Cancelled"] || 0;

            return res.status(200).json({
                status: true,
                message: "MD dashboard fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    upcoming_days: Number(upcoming_days),
                    event_status,
                    department_id: department_id !== null ? Number(department_id) : null,
                    customer_id: customer_id !== null ? Number(customer_id) : null,
                    city
                },
                kpis: {
                    total_events_registered: Number(kpi.total_events_registered || 0),
                    upcoming_events: Number(kpi.upcoming_events || 0),
                    todays_events: Number(kpi.todays_events || 0),
                    ongoing_events: ongoingEvents,
                    completed_events: completedEvents,
                    delivery_delayed_events: Number(issueSummary.delivery_delayed_events || 0),
                    cancelled_events: cancelledEvents,
                    payment_pending_amount: Number(kpi.payment_pending_amount || 0),
                    events_requiring_urgent_attention: Number(issueSummary.events_requiring_urgent_attention || 0)
                },
                widgets: {
                    event_status_overview: {
                        total_events: Number(kpi.total_events_registered || 0),
                        upcoming_events: Number(kpi.upcoming_events || 0),
                        ongoing_events: ongoingEvents,
                        completed_events: completedEvents,
                        delayed_events: Number(issueSummary.delivery_delayed_events || 0),
                        cancelled_events: cancelledEvents
                    },
                    department_performance: departmentPerformance,
                    payment_overview: {
                        total_event_value: Number(paymentOverview.total_event_value || 0),
                        received_amount: Number(paymentOverview.received_amount || 0),
                        pending_amount: Number(paymentOverview.pending_amount || 0),
                        overdue_amount: Number(paymentOverview.overdue_amount || 0)
                    },
                    events_requiring_attention: issueSummary.attention_list
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch MD dashboard"
            });
        }
    },

    async getHRDashboard(req, res) {
        try {
            const body = req.body || {};
            const as_of_date = body.as_of_date ?? dateOnly(new Date());
            const window_days = body.window_days ?? 30;
            const department_id = body.department_id ?? null;
            const event_status = body.event_status ?? null;
            const city = body.city ?? null;
            const event_id = body.event_id ?? null;

            const windowEndDate = new Date(as_of_date);
            windowEndDate.setDate(windowEndDate.getDate() + Number(window_days));
            const window_end = dateOnly(windowEndDate);

            const params = [as_of_date, window_end, department_id, event_status, city, event_id];

            const { rows: kpiRows } = await query(
                `WITH ${hrParamAnchor}, ${hrEmployeesScope}, ${hrOnLeaveToday}, ${hrAssignmentsScope},
                today_accepted AS (
                    SELECT DISTINCT user_id FROM assignments_scope
                    WHERE assignment_status = 'accepted' AND tentative_date = (SELECT as_of_date FROM _hr_param_anchor)
                ), upcoming_allocated AS (
                    SELECT DISTINCT user_id FROM assignments_scope
                    WHERE assignment_status IN ('pending', 'accepted')
                    AND tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                ), pending_counts AS (
                    SELECT COUNT(*)::int AS total FROM assignments_scope
                    WHERE assignment_status = 'pending'
                    AND tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                ), accepted_counts AS (
                    SELECT COUNT(*)::int AS total FROM assignments_scope
                    WHERE assignment_status = 'accepted'
                    AND tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                ), rejected_counts AS (
                    SELECT COUNT(*)::int AS total FROM assignments_scope
                    WHERE assignment_status = 'rejected'
                    AND tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                ), unassigned_events AS (
                    SELECT COUNT(*)::int AS total
                    FROM det_event_schedule s
                    JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
                    WHERE s.status = TRUE AND e.event_status != 'Cancelled'
                    AND s.tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                    AND ($4::citext IS NULL OR e.event_status = $4)
                    AND ($5::citext IS NULL OR s.city = $5)
                    AND ($6::bigint IS NULL OR e.event_id = $6)
                    AND NOT EXISTS (SELECT 1 FROM hdr_event_team t WHERE t.event_schedule_id = s.event_schedule_id AND t.status = TRUE)
                )
                SELECT
                    (SELECT COUNT(*)::int FROM employees_scope) AS total_employees,
                    (SELECT COUNT(*)::int FROM employees_scope es WHERE es.user_id NOT IN (SELECT user_id FROM on_leave_today) AND es.user_id NOT IN (SELECT user_id FROM today_accepted)) AS available_employees,
                    (SELECT COUNT(*)::int FROM upcoming_allocated) AS allocated_employees,
                    (SELECT COUNT(*)::int FROM today_accepted) AS employees_on_events,
                    (SELECT total FROM pending_counts) AS pending_team_acceptance,
                    (SELECT total FROM accepted_counts) AS accepted_allocations,
                    (SELECT total FROM rejected_counts) AS rejected_allocations,
                    (SELECT total FROM unassigned_events) AS unassigned_events`,
                params
            );

            const { rows: allocationStatusRows } = await query(
                `WITH ${hrParamAnchor},
                schedules_scope AS (
                    SELECT s.event_schedule_id
                    FROM det_event_schedule s
                    JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
                    WHERE s.status = TRUE AND e.event_status != 'Cancelled'
                    AND s.tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                    AND ($4::citext IS NULL OR e.event_status = $4)
                    AND ($5::citext IS NULL OR s.city = $5)
                    AND ($6::bigint IS NULL OR e.event_id = $6)
                ), schedule_assignments AS (
                    SELECT sc.event_schedule_id,
                        COUNT(ta.event_team_assignment_id)::int AS total_assignments,
                        COUNT(*) FILTER (WHERE ta.assignment_status IN ('pending', 'rejected'))::int AS outstanding_count
                    FROM schedules_scope sc
                    LEFT JOIN hdr_event_team t ON t.event_schedule_id = sc.event_schedule_id AND t.status = TRUE
                    LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id AND ta.status = TRUE
                    GROUP BY sc.event_schedule_id
                )
                SELECT
                    COUNT(*) FILTER (WHERE total_assignments = 0)::int AS not_allocated,
                    COUNT(*) FILTER (WHERE total_assignments > 0 AND outstanding_count > 0)::int AS partially_allocated,
                    COUNT(*) FILTER (WHERE total_assignments > 0 AND outstanding_count = 0)::int AS fully_allocated
                FROM schedule_assignments`,
                params
            );

            const { rows: pendingAcceptance } = await query(
                `WITH ${hrParamAnchor}, ${hrAssignmentsScope}
                SELECT (u.first_name || ' ' || u.last_name) AS employee_name, a.event_name, r.role_name,
                    a.assignment_status AS acceptance_status, a.tentative_date AS event_date, a.assigned_at
                FROM assignments_scope a
                JOIN user_details u ON u.id = a.user_id
                LEFT JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
                LEFT JOIN mst_role r ON r.role_id = ur.role_id AND r.status = TRUE
                WHERE a.assignment_status = 'pending'
                AND a.tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                AND ($3::bigint IS NULL OR ur.department_id = $3)
                ORDER BY a.tentative_date, a.assigned_at
                LIMIT 20`,
                params
            );

            const { rows: employeeUtilization } = await query(
                `WITH ${hrParamAnchor}, ${hrEmployeesScope}, ${hrOnLeaveToday}, ${hrAssignmentsScope}
                SELECT es.user_id, (es.first_name || ' ' || es.last_name) AS employee_name, es.department_name, es.role_name,
                    COALESCE(cur.cnt, 0) AS current_assignments,
                    COALESCE(up.cnt, 0) AS upcoming_assignments,
                    (es.user_id NOT IN (SELECT user_id FROM on_leave_today) AND es.user_id NOT IN (
                        SELECT user_id FROM assignments_scope WHERE assignment_status = 'accepted' AND tentative_date = (SELECT as_of_date FROM _hr_param_anchor)
                    )) AS is_available
                FROM employees_scope es
                LEFT JOIN LATERAL (
                    SELECT COUNT(*)::int AS cnt FROM assignments_scope a
                    WHERE a.user_id = es.user_id AND a.assignment_status = 'accepted' AND a.tentative_date = (SELECT as_of_date FROM _hr_param_anchor)
                ) cur ON TRUE
                LEFT JOIN LATERAL (
                    SELECT COUNT(*)::int AS cnt FROM assignments_scope a
                    WHERE a.user_id = es.user_id AND a.assignment_status IN ('pending', 'accepted')
                    AND a.tentative_date > (SELECT as_of_date FROM _hr_param_anchor) AND a.tentative_date <= (SELECT window_end FROM _hr_param_anchor)
                ) up ON TRUE
                ORDER BY es.first_name, es.last_name`,
                params
            );

            const { rows: resourceConflicts } = await query(
                `WITH ${hrParamAnchor}, ${hrAssignmentsScope}
                SELECT DISTINCT a1.user_id, (u.first_name || ' ' || u.last_name) AS employee_name,
                    a1.event_id AS event_id_1, a1.event_name AS event_name_1, a1.tentative_date AS event_date,
                    a1.start_time AS start_time_1, a1.end_time AS end_time_1,
                    a2.event_id AS event_id_2, a2.event_name AS event_name_2,
                    a2.start_time AS start_time_2, a2.end_time AS end_time_2
                FROM assignments_scope a1
                JOIN assignments_scope a2 ON a2.user_id = a1.user_id AND a1.event_schedule_id < a2.event_schedule_id AND a1.tentative_date = a2.tentative_date
                JOIN user_details u ON u.id = a1.user_id
                WHERE a1.assignment_status IN ('pending', 'accepted') AND a2.assignment_status IN ('pending', 'accepted')
                AND a1.start_time < a2.end_time AND a1.end_time > a2.start_time
                AND a1.tentative_date BETWEEN (SELECT as_of_date FROM _hr_param_anchor) AND (SELECT window_end FROM _hr_param_anchor)
                ORDER BY a1.tentative_date, employee_name
                LIMIT 20`,
                params
            );

            const kpi = kpiRows[0];
            const allocationStatus = allocationStatusRows[0];

            return res.status(200).json({
                status: true,
                message: "HR dashboard fetched successfully",
                filters: {
                    as_of_date,
                    window_days: Number(window_days),
                    department_id: department_id !== null ? Number(department_id) : null,
                    event_status,
                    city,
                    event_id: event_id !== null ? Number(event_id) : null
                },
                kpis: {
                    total_employees: Number(kpi.total_employees || 0),
                    available_employees: Number(kpi.available_employees || 0),
                    allocated_employees: Number(kpi.allocated_employees || 0),
                    employees_on_events: Number(kpi.employees_on_events || 0),
                    pending_team_acceptance: Number(kpi.pending_team_acceptance || 0),
                    accepted_allocations: Number(kpi.accepted_allocations || 0),
                    rejected_allocations: Number(kpi.rejected_allocations || 0),
                    unassigned_events: Number(kpi.unassigned_events || 0)
                },
                widgets: {
                    team_allocation_status: {
                        fully_allocated: Number(allocationStatus.fully_allocated || 0),
                        partially_allocated: Number(allocationStatus.partially_allocated || 0),
                        not_allocated: Number(allocationStatus.not_allocated || 0)
                    },
                    pending_acceptance: pendingAcceptance,
                    employee_utilization: employeeUtilization,
                    resource_conflict: resourceConflicts
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch HR dashboard"
            });
        }
    },

    async getAccountsDashboard(req, res) {
        try {
            const body = req.body || {};
            const as_of_date = body.as_of_date ?? dateOnly(new Date());
            const event_status = body.event_status ?? null;
            const customer_id = body.customer_id ?? null;
            const city = body.city ?? null;
            const event_id = body.event_id ?? null;

            const weekEndDate = new Date(as_of_date);
            weekEndDate.setDate(weekEndDate.getDate() + 6);
            const week_end = dateOnly(weekEndDate);

            const params = [as_of_date, week_end, event_status, customer_id, city, event_id];

            const { rows: kpiRows } = await query(
                `WITH ${acctParamAnchor}, ${acctEventsScope}, ${acctEventPayments}, ${acctMilestoneStatus}
                SELECT
                    (SELECT COALESCE(SUM(budget), 0) FROM event_payments) AS total_event_value,
                    (SELECT COALESCE(SUM(total_received), 0) FROM event_payments) AS total_amount_received,
                    (SELECT COALESCE(SUM(GREATEST(budget - total_received, 0)), 0) FROM event_payments) AS amount_pending,
                    (SELECT COALESCE(SUM(milestone_amount), 0) FROM milestone_status WHERE milestone_payment_status = 'Overdue') AS overdue_amount,
                    (SELECT COALESCE(SUM(milestone_amount), 0) FROM milestone_status
                        WHERE milestone_payment_status != 'Paid' AND due_date = (SELECT as_of_date FROM _acct_param_anchor)) AS payments_due_today,
                    (SELECT COALESCE(SUM(milestone_amount), 0) FROM milestone_status
                        WHERE milestone_payment_status != 'Paid' AND due_date BETWEEN (SELECT as_of_date FROM _acct_param_anchor) AND (SELECT week_end FROM _acct_param_anchor)) AS payments_due_this_week,
                    (SELECT COUNT(*)::int FROM milestone_status WHERE milestone_payment_status = 'Paid') AS completed_payments,
                    (SELECT COUNT(*)::int FROM event_payments WHERE budget - total_received > 0) AS events_with_payment_pending`,
                params
            );

            const { rows: milestoneTracking } = await query(
                `WITH ${acctParamAnchor}, ${acctEventsScope}, ${acctEventPayments}, ${acctMilestoneStatus}
                SELECT event_id, event_name, milestone_name, milestone_amount, due_date, milestone_payment_status
                FROM milestone_status
                WHERE milestone_payment_status != 'Paid'
                ORDER BY due_date NULLS LAST, event_id
                LIMIT 30`,
                params
            );

            const { rows: agingRows } = await query(
                `WITH ${acctParamAnchor}, ${acctEventsScope}, ${acctEventPayments}, ${acctMilestoneStatus}
                SELECT
                    COUNT(*) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 0 AND 7)::int AS bucket_0_7_count,
                    COALESCE(SUM(milestone_amount) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 0 AND 7), 0) AS bucket_0_7_amount,
                    COUNT(*) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 8 AND 15)::int AS bucket_8_15_count,
                    COALESCE(SUM(milestone_amount) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 8 AND 15), 0) AS bucket_8_15_amount,
                    COUNT(*) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 16 AND 30)::int AS bucket_16_30_count,
                    COALESCE(SUM(milestone_amount) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) BETWEEN 16 AND 30), 0) AS bucket_16_30_amount,
                    COUNT(*) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) > 30)::int AS bucket_30_plus_count,
                    COALESCE(SUM(milestone_amount) FILTER (WHERE ((SELECT as_of_date FROM _acct_param_anchor) - due_date) > 30), 0) AS bucket_30_plus_amount
                FROM milestone_status
                WHERE milestone_payment_status = 'Overdue'`,
                params
            );

            const { rows: blockageRows } = await query(
                `WITH ${acctParamAnchor}, ${acctEventsScope}, ${acctEventPayments}, ${acctMilestoneStatus}
                SELECT event_id, event_name,
                    MAX((SELECT as_of_date FROM _acct_param_anchor) - due_date)::int AS max_days_overdue,
                    COALESCE(SUM(milestone_amount), 0) AS overdue_amount
                FROM milestone_status
                WHERE milestone_payment_status = 'Overdue'
                GROUP BY event_id, event_name
                ORDER BY max_days_overdue DESC
                LIMIT 20`,
                params
            );

            const kpi = kpiRows[0];
            const aging = agingRows[0];

            return res.status(200).json({
                status: true,
                message: "Accounts dashboard fetched successfully",
                filters: {
                    as_of_date,
                    week_end,
                    event_status,
                    customer_id: customer_id !== null ? Number(customer_id) : null,
                    city,
                    event_id: event_id !== null ? Number(event_id) : null
                },
                kpis: {
                    total_event_value: Number(kpi.total_event_value || 0),
                    total_amount_received: Number(kpi.total_amount_received || 0),
                    amount_pending: Number(kpi.amount_pending || 0),
                    overdue_amount: Number(kpi.overdue_amount || 0),
                    payments_due_today: Number(kpi.payments_due_today || 0),
                    payments_due_this_week: Number(kpi.payments_due_this_week || 0),
                    completed_payments: Number(kpi.completed_payments || 0),
                    events_with_payment_pending: Number(kpi.events_with_payment_pending || 0)
                },
                widgets: {
                    payment_summary: {
                        total_event_value: Number(kpi.total_event_value || 0),
                        received_amount: Number(kpi.total_amount_received || 0),
                        pending_amount: Number(kpi.amount_pending || 0),
                        overdue_amount: Number(kpi.overdue_amount || 0)
                    },
                    payment_milestone_tracking: milestoneTracking,
                    payment_aging: {
                        "0_7_days": { count: Number(aging.bucket_0_7_count || 0), amount: Number(aging.bucket_0_7_amount || 0) },
                        "8_15_days": { count: Number(aging.bucket_8_15_count || 0), amount: Number(aging.bucket_8_15_amount || 0) },
                        "16_30_days": { count: Number(aging.bucket_16_30_count || 0), amount: Number(aging.bucket_16_30_amount || 0) },
                        "30_plus_days": { count: Number(aging.bucket_30_plus_count || 0), amount: Number(aging.bucket_30_plus_amount || 0) }
                    },
                    events_with_payment_blockage: blockageRows
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Accounts dashboard"
            });
        }
    },

    async getSalesDashboard(req, res) {
        try {
            const monthRange = currentMonthRange();
            const body = req.body || {};
            const date_from = body.date_from ?? monthRange.start;
            const date_to = body.date_to ?? monthRange.end;
            const new_days = body.new_days ?? 7;
            const upcoming_days = body.upcoming_days ?? 14;
            const event_status = body.event_status ?? null;
            const customer_id = body.customer_id ?? null;
            const city = body.city ?? null;
            const source = body.source ?? null;
            const assigned_to = body.assigned_to ?? null;
            const priority = body.priority ?? null;

            const windowEndDate = new Date();
            windowEndDate.setDate(windowEndDate.getDate() + Number(upcoming_days));
            const window_end = dateOnly(windowEndDate);

            const eventParams = [date_from, date_to, event_status, customer_id, city, window_end, new_days];
            const enquiryParams = [date_from, date_to, source, assigned_to, priority];

            const { rows: kpiRows } = await query(
                `WITH ${salesParamAnchor}, events_filtered AS (
                    SELECT e.event_id, e.event_status, e.created_at
                    FROM hdr_event e
                    WHERE ${salesEventFilter("e")}
                ), total_events AS (
                    SELECT COUNT(*)::int AS total FROM events_filtered WHERE created_at::date BETWEEN $1 AND $2
                ), new_events AS (
                    SELECT COUNT(*)::int AS total FROM events_filtered WHERE created_at >= (CURRENT_DATE - ($7::int) * INTERVAL '1 day')
                ), this_month AS (
                    SELECT COUNT(*)::int AS total FROM events_filtered WHERE date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE)
                ), status_counts AS (
                    SELECT event_status, COUNT(*)::int AS total FROM events_filtered GROUP BY event_status
                ), upcoming AS (
                    SELECT COUNT(DISTINCT e.event_id)::int AS total
                    FROM hdr_event e
                    JOIN det_event_schedule s ON s.event_id = e.event_id AND s.status = TRUE
                    WHERE ${salesEventFilter("e")} AND e.event_status != 'Cancelled'
                    AND s.tentative_date BETWEEN CURRENT_DATE AND (SELECT window_end FROM _sales_param_anchor)
                )
                SELECT
                    (SELECT total FROM total_events) AS total_events,
                    (SELECT total FROM new_events) AS new_events,
                    (SELECT total FROM this_month) AS events_this_month,
                    (SELECT total FROM upcoming) AS upcoming_events,
                    COALESCE((SELECT JSON_AGG(sc) FROM status_counts sc), '[]'::json) AS status_breakdown`,
                eventParams
            );

            const { rows: actionRows } = await query(
                `WITH ${salesParamAnchor}, issues AS (
                    SELECT e.event_id, e.event_name, ('Overdue deliverable: ' || d.deliverable_name) AS issue, 1 AS severity
                    FROM det_event_deliverable d
                    JOIN hdr_event e ON e.event_id = d.event_id
                    LEFT JOIN LATERAL (
                        SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = d.event_id AND status = TRUE
                    ) sch ON TRUE
                    WHERE ${salesEventFilter("e")}
                    AND d.status = TRUE AND d.deliverable_status NOT IN ('Completed', 'Delivered', 'Approved')
                    AND sch.last_date IS NOT NULL AND (sch.last_date + COALESCE(d.duration, 0)) < CURRENT_DATE

                    UNION ALL

                    SELECT e.event_id, e.event_name, 'Overdue editing assignment' AS issue, 1 AS severity
                    FROM hdr_event_editing_assignment a
                    JOIN hdr_event e ON e.event_id = a.event_id
                    WHERE ${salesEventFilter("e")}
                    AND a.assignment_status NOT IN ('Completed', 'Cancelled') AND a.end_date IS NOT NULL AND a.end_date < CURRENT_DATE

                    UNION ALL

                    SELECT e.event_id, e.event_name, ('Pending checklist: ' || h.checklist_name) AS issue, 2 AS severity
                    FROM hdr_checklist h
                    JOIN hdr_event e ON e.event_id = h.event_id
                    LEFT JOIN LATERAL (
                        SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = h.event_id AND status = TRUE
                    ) sch ON TRUE
                    WHERE ${salesEventFilter("e")}
                    AND h.status = TRUE AND h.checklist_status != 'Completed'
                    AND sch.last_date IS NOT NULL AND sch.last_date < CURRENT_DATE

                    UNION ALL

                    SELECT e.event_id, e.event_name,
                        ('Unassigned team for shoot on ' || TO_CHAR(s.tentative_date, 'YYYY-MM-DD')) AS issue, 3 AS severity
                    FROM det_event_schedule s
                    JOIN hdr_event e ON e.event_id = s.event_id
                    WHERE ${salesEventFilter("e")}
                    AND s.status = TRUE AND e.event_status != 'Cancelled' AND s.tentative_date >= CURRENT_DATE
                    AND NOT EXISTS (SELECT 1 FROM hdr_event_team t WHERE t.event_schedule_id = s.event_schedule_id AND t.status = TRUE)

                    UNION ALL

                    SELECT e.event_id, e.event_name, 'Payment pending past event date' AS issue, 2 AS severity
                    FROM hdr_event e
                    LEFT JOIN LATERAL (
                        SELECT MAX(tentative_date) AS last_date FROM det_event_schedule WHERE event_id = e.event_id AND status = TRUE
                    ) sch ON TRUE
                    LEFT JOIN LATERAL (
                        SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid
                        FROM trn_event_payment WHERE event_id = e.event_id AND status = TRUE
                    ) paid ON TRUE
                    WHERE ${salesEventFilter("e")}
                    AND sch.last_date IS NOT NULL AND sch.last_date < CURRENT_DATE
                    AND (${numericBudget("e")} - paid.total_paid) > 0
                )
                SELECT
                    COUNT(DISTINCT event_id)::int AS events_requiring_action,
                    COALESCE((
                        SELECT JSON_AGG(x) FROM (
                            SELECT event_id, event_name, issue FROM issues ORDER BY severity, event_id LIMIT 10
                        ) x
                    ), '[]'::json) AS action_list
                FROM issues`,
                eventParams
            );

            const { rows: pipelineRows } = await query(
                `WITH ${salesParamAnchor}, event_pipeline AS (
                    SELECT e.event_id, e.event_status,
                        sch.next_date, COALESCE(ea.has_open_assignment, FALSE) AS has_open_assignment
                    FROM hdr_event e
                    LEFT JOIN LATERAL (
                        SELECT MIN(tentative_date) FILTER (WHERE tentative_date >= CURRENT_DATE) AS next_date
                        FROM det_event_schedule WHERE event_id = e.event_id AND status = TRUE
                    ) sch ON TRUE
                    LEFT JOIN LATERAL (
                        SELECT BOOL_OR(assignment_status NOT IN ('Completed', 'Cancelled')) AS has_open_assignment
                        FROM hdr_event_editing_assignment WHERE event_id = e.event_id
                    ) ea ON TRUE
                    WHERE ${salesEventFilter("e")} AND e.event_status != 'Cancelled'
                ), staged AS (
                    SELECT
                        CASE
                            WHEN event_status IN ('Completed', 'Closed') THEN 'Completed'
                            WHEN has_open_assignment THEN 'Editing'
                            WHEN next_date IS NULL THEN 'Planning'
                            WHEN next_date = CURRENT_DATE THEN 'Onsite'
                            WHEN next_date > CURRENT_DATE THEN 'Upcoming'
                            ELSE 'Editing'
                        END AS stage
                    FROM event_pipeline
                )
                SELECT stage, COUNT(*)::int AS total FROM staged GROUP BY stage`,
                eventParams
            );

            const { rows: readinessRows } = await query(
                `WITH ${salesParamAnchor}, target_events AS (
                    SELECT e.event_id, e.event_name, e.event_status, c.customer_name,
                        sch.next_date, sch.next_city, sch.next_venue
                    FROM hdr_event e
                    JOIN mst_customer c ON c.customer_id = e.customer_id
                    LEFT JOIN LATERAL (
                        SELECT s.tentative_date AS next_date, s.city AS next_city, s.venue AS next_venue
                        FROM det_event_schedule s WHERE s.event_id = e.event_id AND s.status = TRUE
                        ORDER BY s.tentative_date ASC NULLS LAST LIMIT 1
                    ) sch ON TRUE
                    WHERE ${salesEventFilter("e")} AND e.event_status != 'Cancelled'
                    AND (sch.next_date IS NULL OR sch.next_date <= (SELECT window_end FROM _sales_param_anchor))
                ), checklist_agg AS (
                    SELECT event_id,
                        COUNT(*)::int AS total_items,
                        COUNT(*) FILTER (WHERE checklist_status != 'Completed')::int AS pending_items
                    FROM hdr_checklist WHERE status = TRUE GROUP BY event_id
                ), team_agg AS (
                    SELECT s.event_id,
                        COUNT(ta.event_team_assignment_id)::int AS total_assignments,
                        COUNT(*) FILTER (WHERE ta.assignment_status != 'accepted')::int AS pending_assignments
                    FROM det_event_schedule s
                    JOIN hdr_event_team t ON t.event_schedule_id = s.event_schedule_id AND t.status = TRUE
                    LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id AND ta.status = TRUE
                    WHERE s.status = TRUE
                    GROUP BY s.event_id
                ), equipment_agg AS (
                    SELECT s.event_id,
                        COUNT(eq.event_equipment_assignment_id)::int AS total_equipment,
                        COUNT(*) FILTER (WHERE eq.assignment_status = 'Assigned')::int AS unreturned_equipment
                    FROM det_event_schedule s
                    JOIN hdr_event_team t ON t.event_schedule_id = s.event_schedule_id AND t.status = TRUE
                    JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id AND ta.status = TRUE
                    LEFT JOIN det_event_equipment_assignment eq ON eq.event_team_assignment_id = ta.event_team_assignment_id AND eq.status = TRUE
                    WHERE s.status = TRUE
                    GROUP BY s.event_id
                ), editing_agg AS (
                    SELECT event_id,
                        COUNT(*)::int AS total_assignments,
                        BOOL_OR(assignment_status NOT IN ('Completed', 'Cancelled')) AS has_open_assignment
                    FROM hdr_event_editing_assignment GROUP BY event_id
                ), payment_agg AS (
                    SELECT ev.event_id, ${numericBudget("ev")} AS budget,
                        COALESCE(SUM(CASE WHEN p.payment_type = 'Refund' THEN -p.amount ELSE p.amount END), 0) AS total_paid
                    FROM hdr_event ev
                    LEFT JOIN trn_event_payment p ON p.event_id = ev.event_id AND p.status = TRUE
                    GROUP BY ev.event_id, ev.event_budget
                )
                SELECT te.event_id, te.event_name, te.customer_name, te.next_date, te.next_city, te.next_venue,
                    CASE
                        WHEN ca.total_items IS NULL OR ca.total_items = 0 THEN 'Not Started'
                        WHEN ca.pending_items = 0 THEN 'Complete'
                        ELSE ca.pending_items || ' Pending'
                    END AS checklist_status,
                    CASE
                        WHEN tm.total_assignments IS NULL OR tm.total_assignments = 0 THEN 'Not Assigned'
                        WHEN tm.pending_assignments = 0 THEN 'Complete'
                        ELSE tm.pending_assignments || ' Pending'
                    END AS team_status,
                    CASE
                        WHEN eq.total_equipment IS NULL OR eq.total_equipment = 0 THEN 'Not Assigned'
                        WHEN eq.unreturned_equipment = 0 THEN 'Complete'
                        WHEN te.next_date IS NOT NULL AND te.next_date >= CURRENT_DATE THEN 'Assigned'
                        ELSE eq.unreturned_equipment || ' Pending'
                    END AS equipment_status,
                    CASE
                        WHEN te.next_date IS NULL THEN 'Not Scheduled'
                        WHEN te.next_date > CURRENT_DATE THEN 'Upcoming'
                        WHEN te.next_date = CURRENT_DATE THEN 'Today'
                        ELSE 'Completed'
                    END AS onsite_status,
                    CASE
                        WHEN ea.total_assignments IS NULL OR ea.total_assignments = 0 THEN 'Not Started'
                        WHEN ea.has_open_assignment THEN 'In Progress'
                        ELSE 'Complete'
                    END AS editing_status,
                    CASE WHEN (pa.budget - pa.total_paid) <= 0 THEN 'Complete' ELSE 'Pending' END AS payment_status,
                    CASE
                        WHEN te.event_status IN ('Completed', 'Closed') THEN 'Completed'
                        WHEN te.next_date IS NULL THEN 'Planning'
                        WHEN te.next_date > CURRENT_DATE THEN 'Upcoming'
                        WHEN te.next_date = CURRENT_DATE THEN 'Onsite'
                        WHEN ea.has_open_assignment THEN 'Editing'
                        ELSE 'Editing'
                    END AS current_stage,
                    CASE
                        WHEN te.event_status IN ('Completed', 'Closed') THEN 'On Track'
                        WHEN (COALESCE(ca.pending_items, 0) > 0 OR COALESCE(tm.pending_assignments, 0) > 0)
                            AND te.next_date IS NOT NULL AND te.next_date <= CURRENT_DATE + 3 THEN 'Action Required'
                        WHEN COALESCE(eq.unreturned_equipment, 0) > 0 AND te.next_date IS NOT NULL AND te.next_date < CURRENT_DATE THEN 'Action Required'
                        WHEN (pa.budget - pa.total_paid) > 0 AND te.next_date IS NOT NULL AND te.next_date < CURRENT_DATE THEN 'Action Required'
                        ELSE 'On Track'
                    END AS overall_status
                FROM target_events te
                LEFT JOIN checklist_agg ca ON ca.event_id = te.event_id
                LEFT JOIN team_agg tm ON tm.event_id = te.event_id
                LEFT JOIN equipment_agg eq ON eq.event_id = te.event_id
                LEFT JOIN editing_agg ea ON ea.event_id = te.event_id
                LEFT JOIN payment_agg pa ON pa.event_id = te.event_id
                ORDER BY te.next_date ASC NULLS FIRST, te.event_id
                LIMIT 30`,
                eventParams
            );

            const { rows: enquiryRows } = await query(
                `WITH ${salesEnquiryParamAnchor}, enquiries_filtered AS (
                    SELECT e.enquiry_id, e.enquiry_status, e.source, e.priority, e.created_at, e.assigned_to, e.last_activity
                    FROM hdr_enquiry e
                    WHERE ${salesEnquiryFilter("e")}
                ), status_counts AS (
                    SELECT enquiry_status, COUNT(*)::int AS total FROM enquiries_filtered GROUP BY enquiry_status
                ), source_counts AS (
                    SELECT COALESCE(source, 'Unknown') AS source, COUNT(*)::int AS total
                    FROM enquiries_filtered GROUP BY source ORDER BY total DESC
                ), period_counts AS (
                    SELECT COUNT(*)::int AS total FROM enquiries_filtered WHERE created_at::date BETWEEN $1 AND $2
                ), confirmed_counts AS (
                    SELECT COUNT(*)::int AS total FROM enquiries_filtered
                    WHERE enquiry_status = 'Confirmed' AND created_at::date BETWEEN $1 AND $2
                ), stale AS (
                    SELECT COUNT(*)::int AS total FROM enquiries_filtered
                    WHERE enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')
                    AND (last_activity IS NULL OR last_activity < NOW() - INTERVAL '7 days')
                ), overdue_followups AS (
                    SELECT COUNT(DISTINCT f.enquiry_id)::int AS total
                    FROM det_enquiry_followup f
                    JOIN enquiries_filtered ef ON ef.enquiry_id = f.enquiry_id
                    WHERE f.status = TRUE AND f.followup_datetime < NOW()
                    AND ef.enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')
                )
                SELECT
                    (SELECT total FROM period_counts) AS total_enquiries,
                    (SELECT total FROM confirmed_counts) AS confirmed_enquiries,
                    (SELECT COUNT(*)::int FROM enquiries_filtered WHERE enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')) AS open_in_funnel,
                    (SELECT total FROM stale) AS stale_enquiries,
                    (SELECT total FROM overdue_followups) AS overdue_followups,
                    COALESCE((SELECT JSON_AGG(sc) FROM status_counts sc), '[]'::json) AS status_breakdown,
                    COALESCE((SELECT JSON_AGG(sc) FROM source_counts sc), '[]'::json) AS source_breakdown`,
                enquiryParams
            );

            const kpi = kpiRows[0];
            const action = actionRows[0];
            const enquiry = enquiryRows[0];

            const eventStatusMap = {};
            for (const row of kpi.status_breakdown) {
                eventStatusMap[row.event_status] = row.total;
            }
            const ongoingEvents = eventStatusMap["In Progress"] || 0;
            const completedEvents = (eventStatusMap["Completed"] || 0) + (eventStatusMap["Closed"] || 0);
            const cancelledEvents = eventStatusMap["Cancelled"] || 0;

            const pipelineMap = {};
            for (const row of pipelineRows) {
                pipelineMap[row.stage] = row.total;
            }

            const enquiryStatusMap = {};
            for (const row of enquiry.status_breakdown) {
                enquiryStatusMap[row.enquiry_status] = row.total;
            }
            const newEnquiryFunnelStage = (enquiryStatusMap["New"] || 0)
                + (enquiryStatusMap["Contacted"] || 0)
                + (enquiryStatusMap["In Discussion"] || 0)
                + (enquiryStatusMap["Quotation Sent"] || 0)
                + (enquiryStatusMap["Negotiation"] || 0);
            const confirmedNotYetPlanned = enquiryStatusMap["Confirmed"] || 0;

            const totalEnquiries = Number(enquiry.total_enquiries || 0);
            const confirmedEnquiries = Number(enquiry.confirmed_enquiries || 0);

            return res.status(200).json({
                status: true,
                message: "Sales dashboard fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    new_days: Number(new_days),
                    upcoming_days: Number(upcoming_days),
                    event_status,
                    customer_id: customer_id !== null ? Number(customer_id) : null,
                    city,
                    source,
                    assigned_to: assigned_to !== null ? Number(assigned_to) : null,
                    priority
                },
                kpis: {
                    total_events: Number(kpi.total_events || 0),
                    new_events: Number(kpi.new_events || 0),
                    upcoming_events: Number(kpi.upcoming_events || 0),
                    ongoing_events: ongoingEvents,
                    completed_events: completedEvents,
                    cancelled_events: cancelledEvents,
                    events_requiring_action: Number(action.events_requiring_action || 0),
                    events_this_month: Number(kpi.events_this_month || 0)
                },
                widgets: {
                    event_pipeline: {
                        new: newEnquiryFunnelStage,
                        confirmed: confirmedNotYetPlanned,
                        planning: pipelineMap["Planning"] || 0,
                        upcoming: pipelineMap["Upcoming"] || 0,
                        onsite: pipelineMap["Onsite"] || 0,
                        editing: pipelineMap["Editing"] || 0,
                        completed: pipelineMap["Completed"] || 0
                    },
                    upcoming_events: readinessRows.map((row) => ({
                        event_id: row.event_id,
                        event_name: row.event_name,
                        customer_name: row.customer_name,
                        event_date: row.next_date,
                        city: row.next_city,
                        venue: row.next_venue,
                        current_stage: row.current_stage,
                        status: row.overall_status
                    })),
                    event_readiness: readinessRows.map((row) => ({
                        event_id: row.event_id,
                        event_name: row.event_name,
                        checklist: row.checklist_status,
                        team: row.team_status,
                        equipment: row.equipment_status,
                        onsite: row.onsite_status,
                        editing: row.editing_status,
                        payment: row.payment_status,
                        overall: row.overall_status
                    })),
                    events_requiring_action: action.action_list
                },
                enquiry_funnel: {
                    kpis: {
                        total_enquiries: totalEnquiries,
                        confirmed_enquiries: confirmedEnquiries,
                        conversion_percentage: totalEnquiries ? Number(((confirmedEnquiries / totalEnquiries) * 100).toFixed(2)) : 0,
                        open_in_funnel: Number(enquiry.open_in_funnel || 0),
                        stale_enquiries: Number(enquiry.stale_enquiries || 0),
                        overdue_followups: Number(enquiry.overdue_followups || 0)
                    },
                    widgets: {
                        status_funnel: enquiry.status_breakdown,
                        source_breakdown: enquiry.source_breakdown
                    }
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Sales dashboard"
            });
        }
    },

    async getStoreDashboard(req, res) {
        try {
            const body = req.body || {};
            const as_of_date = body.as_of_date ?? dateOnly(new Date());
            const window_days = body.window_days ?? 14;
            const category = body.category ?? null;
            const ownership_type = body.ownership_type ?? null;
            const equipment_id = body.equipment_id ?? null;

            const windowEndDate = new Date(as_of_date);
            windowEndDate.setDate(windowEndDate.getDate() + Number(window_days));
            const window_end = dateOnly(windowEndDate);

            const params = [as_of_date, window_end, category, ownership_type, equipment_id];

            const { rows: kpiRows } = await query(
                `WITH ${storeParamAnchor}, ${storeEquipmentScope}, ${storeStockScope}, ${storeAssignmentScope}
                SELECT
                    (SELECT COALESCE(SUM(total_quantity), 0)::int FROM equipment_scope) AS total_equipment,
                    (SELECT COALESCE(SUM(available_qty), 0)::int FROM stock_scope) AS available_equipment,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND start_date IS NOT NULL
                        AND start_date > (SELECT as_of_date FROM _store_param_anchor)) AS allocated_equipment,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL
                        AND (start_date IS NULL OR start_date <= (SELECT as_of_date FROM _store_param_anchor))
                        AND (end_date IS NULL OR end_date >= (SELECT as_of_date FROM _store_param_anchor))) AS issued_equipment,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL
                        AND end_date = (SELECT as_of_date FROM _store_param_anchor)) AS due_for_return,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL
                        AND end_date IS NOT NULL AND end_date < (SELECT as_of_date FROM _store_param_anchor)) AS overdue_returns,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope WHERE assignment_status = 'Damaged') AS damaged_equipment,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope WHERE assignment_status = 'Lost') AS missing_equipment,
                    (SELECT COALESCE(SUM(maintenance_qty), 0)::int FROM stock_scope) AS maintenance_equipment`,
                params
            );

            const { rows: requirementRows } = await query(
                `WITH ${storeParamAnchor}, ${storeEquipmentScope}, ${storeStockScope},
                requirements AS (
                    SELECT e.event_id, e.event_name, s.tentative_date AS event_date, eq.equipment_id, eq.equipment_name,
                        SUM(a.qty)::int AS required_qty
                    FROM det_event_equipment_assignment a
                    JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = a.event_team_assignment_id
                    JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id AND t.status = TRUE
                    JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id AND s.status = TRUE
                    JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
                    JOIN equipment_scope eq ON eq.equipment_id = a.equipment_id
                    WHERE a.status = TRUE AND a.assignment_status = 'Assigned'
                    AND s.tentative_date BETWEEN (SELECT as_of_date FROM _store_param_anchor) AND (SELECT window_end FROM _store_param_anchor)
                    GROUP BY e.event_id, e.event_name, s.tentative_date, eq.equipment_id, eq.equipment_name
                )
                SELECT r.event_id, r.event_name, r.event_date, r.equipment_name, r.required_qty,
                    CASE WHEN r.required_qty <= COALESCE(ss.available_qty, 0) THEN 'Ready' ELSE 'Shortage' END AS readiness
                FROM requirements r
                LEFT JOIN stock_scope ss ON ss.equipment_id = r.equipment_id
                ORDER BY r.event_date, r.event_id
                LIMIT 30`,
                params
            );

            const { rows: returnTrackingRows } = await query(
                `WITH ${storeParamAnchor}, ${storeEquipmentScope}, ${storeAssignmentScope}
                SELECT
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL
                        AND end_date = (SELECT as_of_date FROM _store_param_anchor)) AS due_today,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL
                        AND end_date IS NOT NULL AND end_date < (SELECT as_of_date FROM _store_param_anchor)) AS overdue,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Returned' AND returned_at IS NOT NULL
                        AND returned_at::date = (SELECT as_of_date FROM _store_param_anchor)) AS returned_today,
                    (SELECT COALESCE(SUM(qty), 0)::int FROM assignment_scope
                        WHERE assignment_status = 'Assigned' AND returned_at IS NULL) AS pending_return`,
                params
            );

            const { rows: conflictRows } = await query(
                `WITH ${storeParamAnchor}, ${storeEquipmentScope},
                window_dates AS (
                    SELECT generate_series(
                        (SELECT as_of_date FROM _store_param_anchor),
                        (SELECT window_end FROM _store_param_anchor),
                        interval '1 day'
                    )::date AS the_date
                ), demand AS (
                    SELECT eq.equipment_id, eq.equipment_name, wd.the_date, SUM(a.qty)::int AS required_qty
                    FROM window_dates wd
                    JOIN det_event_equipment_assignment a ON a.status = TRUE AND a.assignment_status = 'Assigned'
                        AND a.start_date IS NOT NULL AND a.end_date IS NOT NULL
                        AND wd.the_date BETWEEN a.start_date AND a.end_date
                    JOIN equipment_scope eq ON eq.equipment_id = a.equipment_id
                    GROUP BY eq.equipment_id, eq.equipment_name, wd.the_date
                )
                SELECT d.equipment_id, d.equipment_name, d.the_date AS conflict_date, d.required_qty, eq.total_quantity AS available_total
                FROM demand d
                JOIN equipment_scope eq ON eq.equipment_id = d.equipment_id
                WHERE d.required_qty > eq.total_quantity
                ORDER BY d.the_date, d.equipment_id
                LIMIT 30`,
                params
            );

            const kpi = kpiRows[0];
            const returnTracking = returnTrackingRows[0];

            return res.status(200).json({
                status: true,
                message: "Store dashboard fetched successfully",
                filters: {
                    as_of_date,
                    window_days: Number(window_days),
                    category,
                    ownership_type,
                    equipment_id: equipment_id !== null ? Number(equipment_id) : null
                },
                kpis: {
                    total_equipment: Number(kpi.total_equipment || 0),
                    available: Number(kpi.available_equipment || 0),
                    allocated: Number(kpi.allocated_equipment || 0),
                    in_transit_issued: Number(kpi.issued_equipment || 0),
                    due_for_return: Number(kpi.due_for_return || 0),
                    overdue_returns: Number(kpi.overdue_returns || 0),
                    damaged: Number(kpi.damaged_equipment || 0),
                    missing: Number(kpi.missing_equipment || 0)
                },
                widgets: {
                    equipment_availability: {
                        total: Number(kpi.total_equipment || 0),
                        available: Number(kpi.available_equipment || 0),
                        allocated: Number(kpi.allocated_equipment || 0),
                        maintenance: Number(kpi.maintenance_equipment || 0),
                        damaged: Number(kpi.damaged_equipment || 0),
                        missing: Number(kpi.missing_equipment || 0)
                    },
                    upcoming_equipment_requirements: requirementRows,
                    equipment_return_tracking: {
                        due_today: Number(returnTracking.due_today || 0),
                        overdue: Number(returnTracking.overdue || 0),
                        returned: Number(returnTracking.returned_today || 0),
                        pending_return: Number(returnTracking.pending_return || 0)
                    },
                    equipment_conflicts: conflictRows
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Store dashboard"
            });
        }
    },

    async getEditingDashboard(req, res) {
        try {
            const body = req.body || {};
            const as_of_date = body.as_of_date ?? dateOnly(new Date());
            const new_days = body.new_days ?? 7;
            const editor_id = body.editor_id ?? null;
            const event_id = body.event_id ?? null;

            const params = [as_of_date, new_days, editor_id, event_id];

            const { rows: bucketRows } = await query(
                `WITH ${editParamAnchor}, ${editDeliverablesScope}, ${editDeliverablesStatus}
                SELECT department_type, status_bucket,
                    COUNT(*)::int AS total,
                    COUNT(*) FILTER (WHERE is_overdue)::int AS overdue_count,
                    COUNT(*) FILTER (WHERE is_due_today)::int AS due_today_count,
                    COUNT(*) FILTER (WHERE created_at >= (CURRENT_DATE - (SELECT new_days FROM _edit_param_anchor) * INTERVAL '1 day'))::int AS new_count
                FROM deliverables_status
                WHERE department_type IN ('Photo', 'Video')
                GROUP BY department_type, status_bucket`,
                params
            );

            const { rows: priorityRows } = await query(
                `WITH ${editParamAnchor}, ${editDeliverablesScope}, ${editDeliverablesStatus}
                SELECT department_type,
                    COUNT(*) FILTER (WHERE is_overdue)::int AS overdue,
                    COUNT(*) FILTER (WHERE deliverable_status NOT IN ('Delivered', 'Approved')
                        AND due_date = (SELECT as_of_date FROM _edit_param_anchor))::int AS due_today,
                    COUNT(*) FILTER (WHERE deliverable_status NOT IN ('Delivered', 'Approved')
                        AND due_date = (SELECT as_of_date FROM _edit_param_anchor) + 1)::int AS due_tomorrow,
                    COUNT(*) FILTER (WHERE deliverable_status NOT IN ('Delivered', 'Approved')
                        AND due_date > (SELECT as_of_date FROM _edit_param_anchor) + 1)::int AS upcoming
                FROM deliverables_status
                WHERE department_type IN ('Photo', 'Video')
                GROUP BY department_type`,
                params
            );

            const { rows: bottleneckRows } = await query(
                `WITH ${editParamAnchor}, ${editDeliverablesScope}, ${editDeliverablesStatus}
                SELECT status_bucket, COUNT(*)::int AS total,
                    ROUND(AVG(EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400)::numeric, 1) AS avg_age_days
                FROM deliverables_status
                WHERE department_type = 'Video' AND deliverable_status NOT IN ('Delivered', 'Approved')
                GROUP BY status_bucket
                ORDER BY total DESC`,
                params
            );

            const { rows: photoEditorWorkload } = await query(editorWorkloadQuery("photos_count"), params);
            const { rows: videoEditorWorkload } = await query(editorWorkloadQuery("videos_count"), params);
            const { rows: photoDeliverables } = await query(editDeliverablesListQuery("Photo"), params);
            const { rows: videoDeliverables } = await query(editDeliverablesListQuery("Video"), params);

            const bucketMap = { Photo: {}, Video: {} };
            for (const row of bucketRows) {
                bucketMap[row.department_type][row.status_bucket] = row;
            }
            const priorityMap = {};
            for (const row of priorityRows) {
                priorityMap[row.department_type] = row;
            }
            const bucketTotal = (dept, field) => Object.values(bucketMap[dept]).reduce((sum, row) => sum + Number(row[field] || 0), 0);
            const bucketOf = (dept, bucket, field) => Number((bucketMap[dept][bucket] && bucketMap[dept][bucket][field]) || 0);

            const videoCorrectionsPending = videoEditorWorkload.reduce((sum, row) => sum + Number(row.rejected || 0), 0);

            return res.status(200).json({
                status: true,
                message: "Editing dashboard fetched successfully",
                filters: {
                    as_of_date,
                    new_days: Number(new_days),
                    editor_id: editor_id !== null ? Number(editor_id) : null,
                    event_id: event_id !== null ? Number(event_id) : null
                },
                photo: {
                    kpis: {
                        total_jobs: bucketTotal("Photo", "total"),
                        new_jobs: bucketTotal("Photo", "new_count"),
                        pending_editing: bucketOf("Photo", "pending", "total"),
                        in_progress: bucketOf("Photo", "in_progress", "total"),
                        qc_pending: bucketOf("Photo", "qc_review_pending", "total"),
                        completed: bucketOf("Photo", "completed", "total"),
                        overdue: bucketTotal("Photo", "overdue_count"),
                        due_today: bucketTotal("Photo", "due_today_count")
                    },
                    widgets: {
                        priority_queue: priorityMap.Photo
                            ? {
                                overdue: Number(priorityMap.Photo.overdue || 0),
                                due_today: Number(priorityMap.Photo.due_today || 0),
                                due_tomorrow: Number(priorityMap.Photo.due_tomorrow || 0),
                                upcoming: Number(priorityMap.Photo.upcoming || 0)
                            }
                            : { overdue: 0, due_today: 0, due_tomorrow: 0, upcoming: 0 },
                        editor_workload: photoEditorWorkload,
                        event_production_status: photoDeliverables,
                        qc_pending: photoDeliverables.filter((row) => row.status_bucket === "qc_review_pending"),
                        delivery_deadline_tracking: photoDeliverables
                    }
                },
                video: {
                    kpis: {
                        videos_pending: bucketOf("Video", "pending", "total"),
                        editing_in_progress: bucketOf("Video", "in_progress", "total"),
                        review_pending: bucketOf("Video", "qc_review_pending", "total"),
                        corrections_pending: videoCorrectionsPending,
                        completed: bucketOf("Video", "completed", "total"),
                        delivered: bucketOf("Video", "delivered", "total"),
                        overdue: bucketTotal("Video", "overdue_count"),
                        due_today: bucketTotal("Video", "due_today_count")
                    },
                    widgets: {
                        editor_workload: videoEditorWorkload,
                        production_pipeline: {
                            pending: bucketOf("Video", "pending", "total"),
                            editing: bucketOf("Video", "in_progress", "total"),
                            review: bucketOf("Video", "qc_review_pending", "total"),
                            corrections: videoCorrectionsPending,
                            completed: bucketOf("Video", "completed", "total"),
                            delivered: bucketOf("Video", "delivered", "total")
                        },
                        review_and_corrections_queue: {
                            in_review: videoDeliverables.filter((row) => row.status_bucket === "qc_review_pending"),
                            rejected_tasks: videoEditorWorkload.filter((row) => Number(row.rejected || 0) > 0)
                        },
                        bottleneck_analysis: bottleneckRows,
                        deadline_tracking: priorityMap.Video
                            ? {
                                overdue: Number(priorityMap.Video.overdue || 0),
                                due_today: Number(priorityMap.Video.due_today || 0),
                                due_tomorrow: Number(priorityMap.Video.due_tomorrow || 0),
                                upcoming: Number(priorityMap.Video.upcoming || 0)
                            }
                            : { overdue: 0, due_today: 0, due_tomorrow: 0, upcoming: 0 }
                    }
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Editing dashboard"
            });
        }
    },

    async getSocialMediaDashboard(req, res) {
        try {
            const monthRange = currentMonthRange();
            const body = req.body || {};
            const date_from = body.date_from ?? monthRange.start;
            const date_to = body.date_to ?? monthRange.end;
            const upcoming_days = body.upcoming_days ?? 30;
            const source = body.source ?? null;

            const windowEndDate = new Date();
            windowEndDate.setDate(windowEndDate.getDate() + Number(upcoming_days));
            const window_end = dateOnly(windowEndDate);

            const params = [date_from, date_to, source, window_end];

            const { rows: kpiRows } = await query(
                `WITH ${socialParamAnchor},
                enquiries_filtered AS (
                    SELECT enquiry_id, enquiry_status, source, created_at
                    FROM hdr_enquiry
                    WHERE status = TRUE AND ($3::citext IS NULL OR source = $3)
                ), period_enquiries AS (
                    SELECT COUNT(*)::int AS total FROM enquiries_filtered
                    WHERE created_at::date BETWEEN (SELECT date_from FROM _social_param_anchor) AND (SELECT date_to FROM _social_param_anchor)
                ), period_confirmed AS (
                    SELECT COUNT(*)::int AS total FROM enquiries_filtered
                    WHERE enquiry_status = 'Confirmed'
                    AND created_at::date BETWEEN (SELECT date_from FROM _social_param_anchor) AND (SELECT date_to FROM _social_param_anchor)
                ), source_counts AS (
                    SELECT COALESCE(source, 'Unknown') AS source, COUNT(*)::int AS total,
                        COUNT(*) FILTER (WHERE enquiry_status = 'Confirmed')::int AS confirmed
                    FROM enquiries_filtered
                    WHERE created_at::date BETWEEN (SELECT date_from FROM _social_param_anchor) AND (SELECT date_to FROM _social_param_anchor)
                    GROUP BY source
                ), events_from_instagram AS (
                    SELECT COUNT(*)::int AS total FROM hdr_event
                    WHERE status = TRUE AND event_status != 'Cancelled' AND source = 'Instagram'
                    AND created_at::date BETWEEN (SELECT date_from FROM _social_param_anchor) AND (SELECT date_to FROM _social_param_anchor)
                ), upcoming AS (
                    SELECT COUNT(DISTINCT e.event_id)::int AS total
                    FROM hdr_event e
                    JOIN det_event_schedule s ON s.event_id = e.event_id AND s.status = TRUE
                    WHERE e.status = TRUE AND e.event_status != 'Cancelled'
                    AND ($3::citext IS NULL OR e.source = $3)
                    AND s.tentative_date BETWEEN CURRENT_DATE AND (SELECT window_end FROM _social_param_anchor)
                )
                SELECT
                    (SELECT total FROM upcoming) AS upcoming_events,
                    (SELECT total FROM period_enquiries) AS total_enquiries,
                    (SELECT total FROM period_confirmed) AS confirmed_enquiries,
                    (SELECT total FROM events_from_instagram) AS events_from_instagram,
                    COALESCE((SELECT JSON_AGG(sc) FROM source_counts sc), '[]'::json) AS source_breakdown`,
                params
            );

            const { rows: upcomingEventsRows } = await query(
                `WITH ${socialParamAnchor}
                SELECT e.event_id, e.event_name, c.customer_name, s.tentative_date AS event_date, s.venue, s.city, e.source
                FROM det_event_schedule s
                JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
                JOIN mst_customer c ON c.customer_id = e.customer_id
                WHERE s.status = TRUE AND e.event_status != 'Cancelled'
                AND ($3::citext IS NULL OR e.source = $3)
                AND s.tentative_date BETWEEN CURRENT_DATE AND (SELECT window_end FROM _social_param_anchor)
                ORDER BY s.tentative_date
                LIMIT 30`,
                params
            );

            const { rows: eventSourceBreakdown } = await query(
                `WITH ${socialParamAnchor}
                SELECT COALESCE(e.source, 'Unknown') AS source, COUNT(*)::int AS total_events,
                    COALESCE(SUM(${numericBudget("e")}), 0) AS booking_value
                FROM hdr_event e
                WHERE e.status = TRUE AND e.event_status != 'Cancelled'
                AND ($3::citext IS NULL OR e.source = $3)
                AND e.created_at::date BETWEEN (SELECT date_from FROM _social_param_anchor) AND (SELECT date_to FROM _social_param_anchor)
                GROUP BY e.source
                ORDER BY total_events DESC`,
                params
            );

            const { rows: sourceTrend } = await query(
                `WITH ${socialParamAnchor},
                months AS (
                    SELECT generate_series(
                        date_trunc('month', (SELECT date_to FROM _social_param_anchor)::date - INTERVAL '5 months'),
                        date_trunc('month', (SELECT date_to FROM _social_param_anchor)::date),
                        interval '1 month'
                    ) AS month_start
                ), enquiries AS (
                    SELECT date_trunc('month', created_at)::date AS month_start, COALESCE(source, 'Unknown') AS source, COUNT(*)::int AS total
                    FROM hdr_enquiry
                    WHERE status = TRUE AND ($3::citext IS NULL OR source = $3)
                    AND created_at >= (SELECT MIN(month_start) FROM months)
                    GROUP BY date_trunc('month', created_at), source
                )
                SELECT TO_CHAR(m.month_start, 'Mon YYYY') AS month, en.source, COALESCE(en.total, 0) AS total
                FROM months m
                LEFT JOIN enquiries en ON en.month_start = m.month_start
                ORDER BY m.month_start`,
                params
            );

            const kpi = kpiRows[0];
            const totalEnquiries = Number(kpi.total_enquiries || 0);
            const confirmedEnquiries = Number(kpi.confirmed_enquiries || 0);

            const sourceMap = {};
            for (const row of kpi.source_breakdown) {
                sourceMap[row.source] = row;
            }
            const sourceTotal = (name) => Number((sourceMap[name] && sourceMap[name].total) || 0);

            return res.status(200).json({
                status: true,
                message: "Social media dashboard fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    upcoming_days: Number(upcoming_days),
                    source
                },
                kpis: {
                    upcoming_events: Number(kpi.upcoming_events || 0),
                    total_enquiries: totalEnquiries,
                    confirmed_enquiries: confirmedEnquiries,
                    conversion_percentage: totalEnquiries ? Number(((confirmedEnquiries / totalEnquiries) * 100).toFixed(2)) : 0,
                    instagram_enquiries: sourceTotal("Instagram"),
                    website_enquiries: sourceTotal("Website"),
                    reference_enquiries: sourceTotal("Reference"),
                    events_from_instagram: Number(kpi.events_from_instagram || 0)
                },
                widgets: {
                    upcoming_events: upcomingEventsRows,
                    source_performance: kpi.source_breakdown.map((row) => ({
                        source: row.source,
                        enquiries: Number(row.total || 0),
                        confirmed: Number(row.confirmed || 0),
                        conversion_percentage: row.total ? Number(((row.confirmed / row.total) * 100).toFixed(2)) : 0
                    })),
                    event_source_breakdown: eventSourceBreakdown,
                    enquiry_source_trend: sourceTrend
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Social media dashboard"
            });
        }
    },

    async getAppUsageDashboard(req, res) {
        try {
            const body = req.body || {};
            const today = dateOnly(new Date());
            const weekAgo = dateOnly(new Date(Date.now() - 6 * 86400000));
            const date_from = body.date_from ?? weekAgo;
            const date_to = body.date_to ?? today;
            const platform = body.platform ?? null;
            const user_id = body.user_id ?? null;
            const session_validity_days = body.session_validity_days ?? 7;

            const params = [date_from, date_to, platform, user_id, session_validity_days];

            const { rows: kpiRows } = await query(
                `WITH ${usageParamAnchor}, ${usageActivityScope},
                daily_activity AS (
                    SELECT created_at::date AS day, COUNT(DISTINCT user_id)::int AS active_users
                    FROM platform_filtered
                    GROUP BY created_at::date
                )
                SELECT
                    (SELECT COUNT(DISTINCT user_id)::int FROM platform_filtered) AS active_users,
                    (SELECT COUNT(*)::int FROM platform_filtered) AS total_api_calls,
                    (SELECT COUNT(DISTINCT endpoint)::int FROM platform_filtered) AS unique_endpoints_hit,
                    (SELECT ROUND(AVG(active_users), 1) FROM daily_activity) AS avg_daily_active_users,
                    COALESCE((SELECT JSON_AGG(da ORDER BY day) FROM daily_activity da), '[]'::json) AS daily_active_users,
                    (SELECT COUNT(*)::int FROM users_sessions s
                        WHERE s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                        AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                        AND ($4::bigint IS NULL OR s.user_id = $4)) AS total_sessions,
                    (SELECT COUNT(DISTINCT s.user_id)::int FROM users_sessions s
                        WHERE s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day')
                        AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                        AND ($4::bigint IS NULL OR s.user_id = $4)) AS active_users_now`,
                params
            );

            const { rows: dailySessions } = await query(
                `WITH ${usageParamAnchor}
                SELECT s.created_at::date AS day, COUNT(*)::int AS sessions
                FROM users_sessions s
                WHERE s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                AND ($4::bigint IS NULL OR s.user_id = $4)
                GROUP BY s.created_at::date
                ORDER BY day`,
                params
            );

            const { rows: platformBreakdown } = await query(
                `WITH ${usageParamAnchor}
                SELECT ${platformCase("s")} AS platform, COUNT(DISTINCT s.user_id)::int AS users, COUNT(*)::int AS sessions
                FROM users_sessions s
                WHERE s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                AND ($4::bigint IS NULL OR s.user_id = $4)
                GROUP BY 1
                ORDER BY users DESC`,
                params
            );

            const { rows: endpointRows } = await query(
                `WITH ${usageParamAnchor}, ${usageActivityScope}
                SELECT endpoint, method, COUNT(*)::int AS hit_count, COUNT(DISTINCT user_id)::int AS unique_users,
                    ARRAY_AGG(DISTINCT user_id) AS user_ids
                FROM platform_filtered
                GROUP BY endpoint, method
                ORDER BY hit_count DESC`,
                params
            );

            const { rows: userActivity } = await query(
                `WITH ${usageParamAnchor}
                SELECT u.id AS user_id, (u.first_name || ' ' || u.last_name) AS user_name, u.email,
                    d.department_name AS department, r.role_name AS role,
                    COALESCE(sess.session_count, 0) AS sessions, sess.last_active_at,
                    COALESCE(sess.is_active, FALSE) AS is_active
                FROM user_details u
                LEFT JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
                LEFT JOIN mst_role r ON r.role_id = ur.role_id
                LEFT JOIN mst_department d ON d.department_id = ur.department_id
                LEFT JOIN LATERAL (
                    SELECT COUNT(*)::int AS session_count, MAX(s.updated_at) AS last_active_at,
                        BOOL_OR(s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day')) AS is_active
                    FROM users_sessions s
                    WHERE s.user_id = u.id
                    AND s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                    AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                ) sess ON TRUE
                WHERE u.status = TRUE
                AND ($4::bigint IS NULL OR u.id = $4)
                AND COALESCE(sess.session_count, 0) > 0
                ORDER BY sess.session_count DESC
                LIMIT 50`,
                params
            );

            const kpi = kpiRows[0];

            const sessionsByDay = {};
            for (const row of dailySessions) {
                sessionsByDay[dateOnly(new Date(row.day))] = Number(row.sessions || 0);
            }
            const dailyUsageTrend = kpi.daily_active_users.map((row) => {
                const day = dateOnly(new Date(row.day));
                return { day, active_users: Number(row.active_users || 0), sessions: sessionsByDay[day] || 0 };
            });

            const applicationAreaUsage = aggregateApplicationAreas(endpointRows);
            const lowUsageAreas = findLowUsageAreas(applicationAreaUsage);
            const topEndpoints = endpointRows.slice(0, 15).map(({ endpoint, method, hit_count, unique_users }) => ({
                endpoint,
                method,
                hit_count,
                unique_users
            }));

            return res.status(200).json({
                status: true,
                message: "App usage dashboard fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    platform,
                    user_id: user_id !== null ? Number(user_id) : null
                },
                kpis: {
                    active_users: Number(kpi.active_users || 0),
                    active_users_now: Number(kpi.active_users_now || 0),
                    total_sessions: Number(kpi.total_sessions || 0),
                    avg_daily_active_users: Number(kpi.avg_daily_active_users || 0)
                },
                widgets: {
                    daily_usage_trend: dailyUsageTrend,
                    platform_breakdown: platformBreakdown,
                    application_area_usage: applicationAreaUsage,
                    user_activity: userActivity,
                    low_usage_areas: lowUsageAreas
                },
                technical_details: {
                    total_api_calls: Number(kpi.total_api_calls || 0),
                    unique_endpoints_hit: Number(kpi.unique_endpoints_hit || 0),
                    top_endpoints: topEndpoints
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch App usage dashboard"
            });
        }
    },

    async getActiveSessions(req, res) {
        try {
            const body = req.body || {};
            const today = dateOnly(new Date());
            const weekAgo = dateOnly(new Date(Date.now() - 6 * 86400000));
            const date_from = body.date_from ?? weekAgo;
            const date_to = body.date_to ?? today;
            const platform = body.platform ?? null;
            const user_id = body.user_id ?? null;
            const session_validity_days = body.session_validity_days ?? 7;

            const params = [date_from, date_to, platform, user_id, session_validity_days];

            const { rows: summaryRows } = await query(
                `WITH ${usageParamAnchor}
                SELECT
                    COUNT(*)::int AS total_sessions,
                    COUNT(*) FILTER (WHERE s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day'))::int AS active_sessions,
                    COUNT(DISTINCT s.user_id)::int AS unique_users
                FROM users_sessions s
                WHERE s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                AND ($4::bigint IS NULL OR s.user_id = $4)`,
                params
            );

            const { rows: sessionRows } = await query(
                `WITH ${usageParamAnchor}
                SELECT s.id AS session_id, s.user_id, (u.first_name || ' ' || u.last_name) AS user_name, u.email,
                    ${platformCase("s")} AS platform, s.created_at AS login_at, s.updated_at AS last_active_at,
                    (s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day')) AS is_active
                FROM users_sessions s
                JOIN user_details u ON u.id = s.user_id
                WHERE s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                AND ($3::citext IS NULL OR ${platformCase("s")} = $3)
                AND ($4::bigint IS NULL OR s.user_id = $4)
                ORDER BY s.updated_at DESC
                LIMIT 100`,
                params
            );

            const summary = summaryRows[0];

            return res.status(200).json({
                status: true,
                message: "Active sessions fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    platform,
                    user_id: user_id !== null ? Number(user_id) : null,
                    session_validity_days: Number(session_validity_days)
                },
                summary: {
                    total_sessions: Number(summary.total_sessions || 0),
                    active_sessions: Number(summary.active_sessions || 0),
                    unique_users: Number(summary.unique_users || 0)
                },
                sessions: sessionRows
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch active sessions"
            });
        }
    },

    async getUserUsageDetail(req, res) {
        try {
            const body = req.body || {};
            const today = dateOnly(new Date());
            const monthAgo = dateOnly(new Date(Date.now() - 29 * 86400000));
            const date_from = body.date_from ?? monthAgo;
            const date_to = body.date_to ?? today;
            const user_id = body.user_id;
            const session_validity_days = body.session_validity_days ?? 7;

            const params = [date_from, date_to, null, user_id, session_validity_days];

            const { rows: userRows } = await query(
                `SELECT u.id AS user_id, (u.first_name || ' ' || u.last_name) AS user_name, u.email, u.phone_number,
                    r.role_name, d.department_name
                FROM user_details u
                LEFT JOIN user_relational ur ON ur.user_id = u.id AND ur.status = TRUE
                LEFT JOIN mst_role r ON r.role_id = ur.role_id
                LEFT JOIN mst_department d ON d.department_id = ur.department_id
                WHERE u.id = $1`,
                [user_id]
            );

            if (!userRows.length) {
                return res.status(404).json({
                    status: false,
                    message: "User not found"
                });
            }

            const { rows: kpiRows } = await query(
                `WITH ${usageParamAnchor}, ${usageActivityScope}
                SELECT
                    (SELECT COUNT(*)::int FROM platform_filtered) AS total_api_calls,
                    (SELECT COUNT(DISTINCT endpoint)::int FROM platform_filtered) AS unique_endpoints_used,
                    (SELECT MIN(created_at) FROM platform_filtered) AS first_seen,
                    (SELECT MAX(created_at) FROM platform_filtered) AS last_seen,
                    (SELECT COUNT(*)::int FROM users_sessions s WHERE s.user_id = $4
                        AND s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)) AS total_sessions,
                    (SELECT COUNT(*)::int FROM users_sessions s WHERE s.user_id = $4
                        AND s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day')) AS active_sessions_now,
                    COALESCE((
                        SELECT JSON_AGG(dc ORDER BY dc.day) FROM (
                            SELECT created_at::date AS day, COUNT(*)::int AS api_calls, COUNT(DISTINCT endpoint)::int AS unique_endpoints
                            FROM platform_filtered GROUP BY created_at::date
                        ) dc
                    ), '[]'::json) AS daily_usage_trend`,
                params
            );

            const { rows: platformBreakdown } = await query(
                `WITH ${usageParamAnchor}
                SELECT ${platformCase("s")} AS platform, COUNT(*)::int AS sessions
                FROM users_sessions s
                WHERE s.user_id = $4
                AND s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                GROUP BY 1
                ORDER BY sessions DESC`,
                params
            );

            const { rows: endpointRows } = await query(
                `WITH ${usageParamAnchor}, ${usageActivityScope}
                SELECT endpoint, method, COUNT(*)::int AS hit_count, COUNT(DISTINCT user_id)::int AS unique_users,
                    ARRAY_AGG(DISTINCT user_id) AS user_ids
                FROM platform_filtered
                GROUP BY endpoint, method
                ORDER BY hit_count DESC`,
                params
            );

            const { rows: sessionsList } = await query(
                `WITH ${usageParamAnchor}
                SELECT s.id AS session_id, ${platformCase("s")} AS platform, s.created_at AS login_at, s.updated_at AS last_active_at,
                    (s.updated_at >= NOW() - ((SELECT session_validity_days FROM _usage_param_anchor) * INTERVAL '1 day')) AS is_active
                FROM users_sessions s
                WHERE s.user_id = $4
                AND s.created_at::date BETWEEN (SELECT date_from FROM _usage_param_anchor) AND (SELECT date_to FROM _usage_param_anchor)
                ORDER BY s.updated_at DESC
                LIMIT 50`,
                params
            );

            const kpi = kpiRows[0];
            const applicationAreaUsage = aggregateApplicationAreas(endpointRows);
            const topEndpoints = endpointRows.slice(0, 15).map(({ endpoint, method, hit_count, unique_users }) => ({
                endpoint,
                method,
                hit_count,
                unique_users
            }));

            return res.status(200).json({
                status: true,
                message: "User usage detail fetched successfully",
                filters: {
                    date_from,
                    date_to,
                    user_id: Number(user_id),
                    session_validity_days: Number(session_validity_days)
                },
                user: userRows[0],
                kpis: {
                    total_sessions: Number(kpi.total_sessions || 0),
                    active_sessions_now: Number(kpi.active_sessions_now || 0),
                    total_api_calls: Number(kpi.total_api_calls || 0),
                    unique_endpoints_used: Number(kpi.unique_endpoints_used || 0),
                    first_seen: kpi.first_seen,
                    last_seen: kpi.last_seen
                },
                widgets: {
                    platform_breakdown: platformBreakdown,
                    daily_usage_trend: kpi.daily_usage_trend,
                    application_area_usage: applicationAreaUsage,
                    top_endpoints: topEndpoints,
                    sessions: sessionsList
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch user usage detail"
            });
        }
    },

    async getOfficeAssistantDashboard(req, res) {
        try {
            const body = req.body || {};
            const as_of_date = body.as_of_date ?? dateOnly(new Date());
            const window_days = body.window_days ?? 7;
            const department_id = body.department_id ?? null;
            const city = body.city ?? null;
            const completed_days = body.completed_days ?? 7;

            const windowEndDate = new Date(as_of_date);
            windowEndDate.setDate(windowEndDate.getDate() + Number(window_days));
            const window_end = dateOnly(windowEndDate);

            const params = [as_of_date, window_end, department_id, city, completed_days];

            const { rows: kpiRows } = await query(
                `WITH ${officeParamAnchor}, ${officeSchedulesScope}, ${officeChecklistsScope}, ${officeFollowupsScope}
                SELECT
                    (SELECT COUNT(DISTINCT event_id)::int FROM schedules_scope
                        WHERE tentative_date = (SELECT as_of_date FROM _office_param_anchor)) AS todays_events,
                    (SELECT COUNT(DISTINCT event_id)::int FROM schedules_scope
                        WHERE tentative_date BETWEEN (SELECT as_of_date FROM _office_param_anchor) AND (SELECT window_end FROM _office_param_anchor)) AS upcoming_events,
                    (SELECT COUNT(*)::int FROM checklists_scope WHERE checklist_status != 'Completed') AS pending_tasks,
                    (SELECT COUNT(*)::int FROM checklists_scope
                        WHERE checklist_status != 'Completed' AND last_date = (SELECT as_of_date FROM _office_param_anchor)) AS tasks_due_today,
                    (SELECT COUNT(*)::int FROM checklists_scope
                        WHERE checklist_status != 'Completed' AND last_date IS NOT NULL
                        AND last_date < (SELECT as_of_date FROM _office_param_anchor)) AS overdue_tasks,
                    (SELECT COUNT(*)::int FROM followups_scope
                        WHERE followup_datetime::date <= (SELECT window_end FROM _office_param_anchor)) AS followups,
                    (SELECT COUNT(*)::int FROM checklists_scope
                        WHERE checklist_status = 'Completed'
                        AND created_at::date BETWEEN ((SELECT as_of_date FROM _office_param_anchor) - (SELECT completed_days FROM _office_param_anchor)) AND (SELECT as_of_date FROM _office_param_anchor)) AS completed_tasks`,
                params
            );

            const { rows: todaysSchedule } = await query(
                `WITH ${officeParamAnchor}, ${officeSchedulesScope}
                SELECT event_id, event_name, customer_name, tentative_date, start_time, end_time, venue, city
                FROM schedules_scope
                WHERE tentative_date = (SELECT as_of_date FROM _office_param_anchor)
                ORDER BY start_time`,
                params
            );

            const { rows: pendingByDepartment } = await query(
                `WITH ${officeParamAnchor}, ${officeChecklistsScope}
                SELECT COALESCE(department_name, 'Unassigned') AS department_name, COUNT(*)::int AS pending_count
                FROM checklists_scope
                WHERE checklist_status != 'Completed'
                GROUP BY department_name
                ORDER BY pending_count DESC`,
                params
            );

            const { rows: followupDashboard } = await query(
                `WITH ${officeParamAnchor}, ${officeFollowupsScope}
                SELECT enquiry_id, customer_name, followup_datetime, notes,
                    (followup_datetime < NOW()) AS is_overdue
                FROM followups_scope
                WHERE followup_datetime::date <= (SELECT window_end FROM _office_param_anchor)
                ORDER BY followup_datetime
                LIMIT 30`,
                params
            );

            const { rows: eventCoordination } = await query(
                `WITH ${officeParamAnchor}, ${officeSchedulesScope},
                checklist_agg AS (
                    SELECT event_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE checklist_status != 'Completed')::int AS pending
                    FROM hdr_checklist WHERE status = TRUE GROUP BY event_id
                ), team_agg AS (
                    SELECT s.event_id,
                        COUNT(ta.event_team_assignment_id)::int AS total,
                        COUNT(*) FILTER (WHERE ta.assignment_status != 'accepted')::int AS pending
                    FROM det_event_schedule s
                    JOIN hdr_event_team t ON t.event_schedule_id = s.event_schedule_id AND t.status = TRUE
                    LEFT JOIN det_event_team_assignment ta ON ta.event_team_id = t.event_team_id AND ta.status = TRUE
                    WHERE s.status = TRUE
                    GROUP BY s.event_id
                )
                SELECT ss.event_id, ss.event_name, ss.customer_name, ss.tentative_date, ss.venue, ss.city,
                    CASE
                        WHEN ca.total IS NULL OR ca.total = 0 THEN 'Not Started'
                        WHEN ca.pending = 0 THEN 'Complete'
                        ELSE ca.pending || ' Pending'
                    END AS checklist_status,
                    CASE
                        WHEN tm.total IS NULL OR tm.total = 0 THEN 'Not Assigned'
                        WHEN tm.pending = 0 THEN 'Complete'
                        ELSE tm.pending || ' Pending'
                    END AS team_status
                FROM schedules_scope ss
                LEFT JOIN checklist_agg ca ON ca.event_id = ss.event_id
                LEFT JOIN team_agg tm ON tm.event_id = ss.event_id
                WHERE ss.tentative_date BETWEEN (SELECT as_of_date FROM _office_param_anchor) AND (SELECT window_end FROM _office_param_anchor)
                ORDER BY ss.tentative_date
                LIMIT 30`,
                params
            );

            const { rows: overdueTasks } = await query(
                `WITH ${officeParamAnchor}, ${officeChecklistsScope}
                SELECT event_id, checklist_name, department_name, last_date,
                    ((SELECT as_of_date FROM _office_param_anchor) - last_date)::int AS days_overdue
                FROM checklists_scope
                WHERE checklist_status != 'Completed' AND last_date IS NOT NULL
                AND last_date < (SELECT as_of_date FROM _office_param_anchor)
                ORDER BY days_overdue DESC
                LIMIT 30`,
                params
            );

            const kpi = kpiRows[0];

            return res.status(200).json({
                status: true,
                message: "Office assistant dashboard fetched successfully",
                filters: {
                    as_of_date,
                    window_days: Number(window_days),
                    department_id: department_id !== null ? Number(department_id) : null,
                    city,
                    completed_days: Number(completed_days)
                },
                kpis: {
                    todays_events: Number(kpi.todays_events || 0),
                    upcoming_events: Number(kpi.upcoming_events || 0),
                    pending_tasks: Number(kpi.pending_tasks || 0),
                    tasks_due_today: Number(kpi.tasks_due_today || 0),
                    overdue_tasks: Number(kpi.overdue_tasks || 0),
                    followups: Number(kpi.followups || 0),
                    completed_tasks: Number(kpi.completed_tasks || 0)
                },
                widgets: {
                    todays_schedule: todaysSchedule,
                    pending_actions_by_department: pendingByDepartment,
                    followup_dashboard: followupDashboard,
                    upcoming_event_coordination: eventCoordination,
                    overdue_administrative_tasks: overdueTasks
                }
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                status: false,
                message: "Unable to fetch Office assistant dashboard"
            });
        }
    }
};

export default DASHBOARD;
