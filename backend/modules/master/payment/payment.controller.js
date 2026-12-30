import query, { pool } from "../../../util/db.js";

const actorId = (req) => req.user?.id ?? req.user?.user_id ?? null;
const numericBudget = (alias) => `CASE WHEN ${alias}.event_budget::text ~ '^\\s*[0-9]+(\\.[0-9]+)?\\s*$' THEN ${alias}.event_budget::numeric ELSE 0 END`;

const PAYMENT = {
    async addEventPayment(req, res) {
        let client;
        try {
            const { event_id, amount, payment_type, payment_mode, transaction_id, remarks } = req.body;
            client = await pool.connect();
            await client.query("BEGIN");
            const event = await client.query(
                `SELECT event_id, event_name, event_budget, ${numericBudget("hdr_event")} AS numeric_budget FROM hdr_event WHERE event_id = $1 AND status = TRUE FOR UPDATE`,
                [event_id]
            );
            if (!event.rows.length) {
                await client.query("ROLLBACK");
                return res.status(404).json({ status: false, message: "Event not found" });
            }
            const paymentTotal = await client.query(
                `SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS net_paid FROM trn_event_payment WHERE event_id = $1 AND status = TRUE`,
                [event_id]
            );
            const netPaid = Number(paymentTotal.rows[0].net_paid || 0);
            const budget = Number(event.rows[0].numeric_budget || 0);
            if (payment_type === "Refund" && Number(amount) > netPaid) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Refund amount cannot exceed the received amount" });
            }
            if (payment_type !== "Refund" && budget > 0 && netPaid + Number(amount) > budget) {
                await client.query("ROLLBACK");
                return res.status(400).json({ status: false, message: "Payment amount exceeds the pending event amount" });
            }
            const { rows } = await client.query(
                `INSERT INTO trn_event_payment (event_id, amount, payment_type, payment_mode, transaction_id, remarks, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING event_payment_id, event_id, amount, payment_type, payment_mode, transaction_id, remarks, paid_at, status, created_by, created_at`,
                [event_id, amount, payment_type || null, payment_mode || null, transaction_id || null, remarks || null, actorId(req)]
            );
            await client.query("COMMIT");
            return res.status(201).json({ status: true, message: "Payment added successfully", data: rows[0] });
        } catch (error) {
            if (client) await client.query("ROLLBACK");
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to add payment" });
        } finally {
            if (client) client.release();
        }
    },

    async getEventPaymentSummary(req, res) {
        try {
            const { event_id } = req.params;
            const { rows } = await query(
                `SELECT e.event_id, e.event_name, e.event_budget, ${numericBudget("e")} AS numeric_budget, COALESCE(SUM(CASE WHEN p.payment_type = 'Refund' THEN -p.amount ELSE p.amount END) FILTER (WHERE p.status = TRUE), 0) AS total_paid, GREATEST(${numericBudget("e")} - COALESCE(SUM(CASE WHEN p.payment_type = 'Refund' THEN -p.amount ELSE p.amount END) FILTER (WHERE p.status = TRUE), 0), 0) AS pending_amount, COALESCE(json_agg(json_build_object('event_payment_id', p.event_payment_id, 'amount', p.amount, 'payment_type', p.payment_type, 'payment_mode', p.payment_mode, 'transaction_id', p.transaction_id, 'remarks', p.remarks, 'paid_at', p.paid_at)) FILTER (WHERE p.event_payment_id IS NOT NULL AND p.status = TRUE), '[]'::json) AS payments, COALESCE((SELECT json_agg(json_build_object('payment_milestone_id', m.payment_milestone_id, 'percentage', m.percentage, 'description', m.description, 'tentative_date', m.tentative_date)) FROM det_payment_milestone m WHERE m.event_id = e.event_id AND m.status = TRUE), '[]'::json) AS milestones FROM hdr_event e LEFT JOIN trn_event_payment p ON p.event_id = e.event_id WHERE e.event_id = $1 AND e.status = TRUE GROUP BY e.event_id`,
                [event_id]
            );
            if (!rows.length) {
                return res.status(404).json({ status: false, message: "Event not found" });
            }
            return res.status(200).json({ status: true, message: "Event payment summary fetched successfully", data: rows[0] });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch event payment summary" });
        }
    },

    async getPendingPaymentEvents(req, res) {
        try {
            const { search = "", page = 1, limit = 10 } = req.body;
            const searchValue = `%${search.trim()}%`;
            const offset = (page - 1) * limit;
            const base = `FROM hdr_event e JOIN mst_customer c ON c.customer_id = e.customer_id LEFT JOIN LATERAL (SELECT tentative_date, venue, city FROM det_event_schedule WHERE event_id = e.event_id ORDER BY tentative_date LIMIT 1) s ON TRUE LEFT JOIN LATERAL (SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid FROM trn_event_payment WHERE event_id = e.event_id AND status = TRUE) paid ON TRUE WHERE e.status = TRUE AND ${numericBudget("e")} - paid.total_paid > 0 AND ($1 = '%%' OR e.event_name ILIKE $1 OR c.customer_name ILIKE $1 OR e.category ILIKE $1)`;
            const count = await query(`SELECT COUNT(*)::int AS total ${base}`, [searchValue]);
            const total = count.rows[0].total;
            const { rows } = await query(
                `SELECT e.event_id, e.event_name, e.category, e.event_type, e.event_status, e.event_budget, ${numericBudget("e")} AS numeric_budget, c.customer_name, s.tentative_date, s.venue, s.city, paid.total_paid, GREATEST(${numericBudget("e")} - paid.total_paid, 0) AS pending_amount ${base} ORDER BY s.tentative_date NULLS LAST, e.event_id DESC LIMIT $2 OFFSET $3`,
                [searchValue, limit, offset]
            );
            return res.status(200).json({ status: true, message: "Pending payment events fetched successfully", data: rows, pagination: { total, page, limit, total_pages: Math.ceil(total / limit), has_next_page: page * limit < total, has_previous_page: page > 1 } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch pending payment events" });
        }
    },

    async getEventsWithPendingPayments(req, res) {
        try {
            const { stage_name, start_date, end_date, filter_type = "all", search = "", page = 1, limit = 10 } = req.body;
            const values = [stage_name, `%${search.trim()}%`];
            const conditions = [`e.status = TRUE`, `st.stage_name = $1`, `($2 = '%%' OR e.event_name ILIKE $2 OR c.customer_name ILIKE $2 OR e.category ILIKE $2)`];
            if (start_date && end_date) {
                values.push(start_date, end_date);
                conditions.push(`s.tentative_date BETWEEN $3 AND $4`);
            }
            const paymentCondition = filter_type === "pending" ? `${numericBudget("e")} - paid.total_paid > 0` : filter_type === "completed" ? `${numericBudget("e")} - paid.total_paid <= 0` : "TRUE";
            conditions.push(paymentCondition);
            const where = `WHERE ${conditions.join(" AND ")}`;
            const joins = `FROM det_event_stage_tracking tr JOIN mst_event_stage st ON st.event_stage_id = tr.event_stage_id JOIN hdr_event e ON e.event_id = tr.event_id JOIN mst_customer c ON c.customer_id = e.customer_id LEFT JOIN LATERAL (SELECT tentative_date, venue, city FROM det_event_schedule WHERE event_id = e.event_id ORDER BY tentative_date LIMIT 1) s ON TRUE LEFT JOIN LATERAL (SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN -amount ELSE amount END), 0) AS total_paid, COALESCE(json_agg(json_build_object('event_payment_id', event_payment_id, 'amount', amount, 'payment_type', payment_type, 'payment_mode', payment_mode, 'transaction_id', transaction_id, 'paid_at', paid_at) ORDER BY paid_at), '[]'::json) AS payments FROM trn_event_payment WHERE event_id = e.event_id AND status = TRUE) paid ON TRUE`;
            const count = await query(`SELECT COUNT(DISTINCT e.event_id)::int AS total ${joins} ${where}`, values);
            const total = count.rows[0].total;
            const { rows } = await query(
                `SELECT e.event_id, e.event_name, e.category, e.event_type, e.event_status, e.event_budget, ${numericBudget("e")} AS numeric_budget, c.customer_name, s.tentative_date, s.venue, s.city, st.stage_name, tr.stage_status, paid.total_paid, GREATEST(${numericBudget("e")} - paid.total_paid, 0) AS pending_amount, CASE WHEN paid.total_paid <= 0 THEN 'not_paid' WHEN paid.total_paid < ${numericBudget("e")} THEN 'partial' ELSE 'paid' END AS payment_status, paid.payments ${joins} ${where} ORDER BY s.tentative_date NULLS LAST LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
                [...values, limit, (page - 1) * limit]
            );
            const kpis = await query(
                `SELECT COALESCE(SUM(paid.total_paid), 0) AS total_received_amount, COALESCE(SUM(GREATEST(${numericBudget("e")} - paid.total_paid, 0)), 0) AS total_pending_amount, COALESCE(SUM(${numericBudget("e")}), 0) AS total_budget_amount, COALESCE(SUM(GREATEST(${numericBudget("e")} - paid.total_paid, 0)) FILTER (WHERE s.tentative_date > CURRENT_DATE), 0) AS upcoming_amount ${joins} WHERE ${conditions.slice(0, -1).join(" AND ")}`,
                values
            );
            return res.status(200).json({ status: true, message: "Events with payment details fetched successfully", kpis: kpis.rows[0], data: rows, pagination: { total, page, limit, total_pages: Math.ceil(total / limit), has_next_page: page * limit < total, has_previous_page: page > 1 } });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ status: false, message: "Unable to fetch payment events" });
        }
    }
};

export default PAYMENT;
