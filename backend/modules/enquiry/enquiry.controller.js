import XLSX from "xlsx-js-style";
import query, { pool } from "../../util/db.js";
import { notifyEnquiryCreated, notifyEnquiryUpdated } from "../notification/notification.service.js";

const formatDateInput = (value) => new Date(value).toISOString().slice(0, 10);

// Roles allowed to delete enquiries (compared in lowercase with the logged-in user's role name)
const ENQUIRY_DELETE_ROLES = new Set(["admin", "director", "md", "managing director", "sales and client servicing"]);
const canDeleteEnquiry = (req) => ENQUIRY_DELETE_ROLES.has(String(req.user?.role_name || "").trim().toLowerCase());
const eventCategories = new Set(["Corporate", "BTS", "Lens Poetry", "Weddings", "Interior Exterior", "Others"]);
const eventTypes = new Set([
  "Wedding Events", "Pre-Wedding Shoots", "Engagement Ceremonies", "Reception", "Corporate Events",
  "Birthday Celebrations", "Baby Showers", "Haldi & Mehendi Ceremonies", "Sangeet & Cocktail Events",
  "Award Functions", "Fashion & Portfolio Shoots", "Product & Brand Events", "School & College Events",
  "Social & Cultural Events", "Destination Weddings", "Naming Ceremony", "Anniversaries", "Bhumi Pujan",
  "Project Handover / Possession Event", "Corporate - Annual Day/ Foundation Day", "Drone Shoot", "BTS Shoot",
  "Tila/Roka", "Diwali Party/Laxmi Pujan", "Relgious / Festive Events", "Matrimonial Shoot", "Maternity Shoot",
  "Baby/Kids Photoshoot", "Family Photoshoot", "Interior Exterior Shoot", "Exhibitions", "Shok Sabha",
  "House Warming", "Puja", "Dandiya", "CP Meet", "Get-Together", "Inaugurations"
]);
const eventSources = new Set(["Instagram", "Website", "Reference","WhatsApp", "Call", "Other"]);

const toNumericPhone = (value) => {
  if (!value) return null;
  const digits = String(value).replace(/\D/g, "");
  return digits ? digits.slice(0, 15) : null;
};

const buildEventName = (customerName, occasion, eventType) => {
  const parts = [customerName, occasion, eventType].filter(Boolean);
  return parts.length ? parts.join(" - ") : "Confirmed Event";
};

const normalizeArrayPayload = (value) => {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === "") return [];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object") return Object.values(parsed);
    } catch {
      return [];
    }
  }
  if (typeof value === "object") return Object.values(value);
  return [];
};

const enquiryEventPayload = (body = {}) => {
  const events = normalizeArrayPayload(body.events);
  const firstEvent = events.length ? events[0] : {};
  return {
    occasion: body.occasion ?? firstEvent.occasion ?? null,
    event_type: body.event_type ?? firstEvent.event_type ?? null
  };
};

const enquiryDatePayload = (body = {}) => {
  const directDates = normalizeArrayPayload(body.dates || body.event_dates || body.event_date);
  if (directDates.length) return directDates;
  return normalizeArrayPayload(body.events).flatMap((event) => normalizeArrayPayload(event?.dates || event?.event_dates || event?.event_date));
};

const throwBadRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  throw error;
};

const initializeEventStages = (client, event_id, user_id) => client.query(
  `INSERT INTO det_event_stage_tracking (event_id,event_stage_id,stage_status,created_by)
  SELECT $1,event_stage_id,'pending',$2
  FROM mst_event_stage
  WHERE status=true
  ON CONFLICT (event_id,event_stage_id) DO NOTHING`,
  [event_id, user_id]
);

// Active event created from this enquiry, with the details the user needs to find it on the Events page.
// 1) the event linked by enquiry_id
// 2) for a Confirmed enquiry whose link was lost (older event edits cleared enquiry_id):
//    an unlinked active event of the same client (phone or email) with the same category and event type
const EVENT_SUMMARY_SQL = `
  SELECT ev.event_id, ev.event_name, c.customer_name, ev.category, ev.event_type, ev.event_status,
    TO_CHAR(sch.first_date, 'DD Mon YYYY') AS first_event_date, sch.venue, sch.city
  FROM hdr_event ev
  JOIN mst_customer c ON c.customer_id = ev.customer_id
  LEFT JOIN LATERAL (
    SELECT s.tentative_date AS first_date, s.venue, s.city
    FROM det_event_schedule s
    WHERE s.event_id = ev.event_id AND COALESCE(s.status, TRUE) = TRUE
    ORDER BY s.tentative_date NULLS LAST, s.start_time
    LIMIT 1
  ) sch ON TRUE`;

const findActiveEventForEnquiry = async (enquiry) => {
  const { rows: linked } = await query(
    `${EVENT_SUMMARY_SQL}
    WHERE ev.enquiry_id = $1 AND ev.status = TRUE
    ORDER BY ev.event_id
    LIMIT 1`,
    [enquiry.enquiry_id]
  );
  if (linked.length) return linked[0];

  if (enquiry.enquiry_status !== "Confirmed") return null;

  const phone = toNumericPhone(enquiry.phone_number || enquiry.whatsapp_number || enquiry.source_mobileno);
  const conditions = [];
  const values = [enquiry.category, enquiry.event_type];
  if (phone) {
    values.push(phone);
    conditions.push(`c.phone_number = $${values.length}`);
  }
  if (enquiry.email) {
    values.push(enquiry.email);
    conditions.push(`c.email = $${values.length}`);
  }
  if (!conditions.length) return null;

  const { rows: matched } = await query(
    `${EVENT_SUMMARY_SQL}
    WHERE ev.status = TRUE AND ev.enquiry_id IS NULL
      AND ev.category IS NOT DISTINCT FROM $1 AND ev.event_type IS NOT DISTINCT FROM $2
      AND (${conditions.join(" OR ")})
    ORDER BY ev.event_id DESC
    LIMIT 1`,
    values
  );
  return matched[0] || null;
};

const convertConfirmedEnquiryToEvent = async (client, enquiry_id, user_id) => {
  const { rows: existingEvents } = await client.query(
    `SELECT event_id, customer_id
    FROM hdr_event
    WHERE enquiry_id=$1`,
    [enquiry_id]
  );

  if (existingEvents.length) {
    return { event_id: existingEvents[0].event_id, customer_id: existingEvents[0].customer_id, created: false };
  }

  const { rows: enquiryRows } = await client.query(
    `SELECT e.enquiry_id, e.enquiry_code, e.category, e.occasion, e.event_type, e.source, e.source_email, e.source_mobileno, e.budget_range, e.deliverables, e.enquiry_status, ec.customer_name, ec.phone_number, ec.whatsapp_number, ec.email, ec.address
    FROM hdr_enquiry e
    JOIN det_enquiry_customer ec ON ec.enquiry_id=e.enquiry_id
    WHERE e.enquiry_id=$1 AND e.status=true
    LIMIT 1`,
    [enquiry_id]
  );

  if (!enquiryRows.length) {
    const error = new Error("Confirmed enquiry details not found");
    error.statusCode = 404;
    throw error;
  }

  const enquiry = enquiryRows[0];
  const phone_number = toNumericPhone(enquiry.phone_number || enquiry.whatsapp_number || enquiry.source_mobileno);

  if (!phone_number) {
    throwBadRequest("Customer phone number is required to create event from confirmed enquiry");
  }

  if (!enquiry.category || !eventCategories.has(enquiry.category)) {
    throwBadRequest("Valid event category is required to create event from confirmed enquiry");
  }

  if (!enquiry.event_type || !eventTypes.has(enquiry.event_type)) {
    throwBadRequest("Valid event type is required to create event from confirmed enquiry");
  }

  if (enquiry.source && !eventSources.has(enquiry.source)) {
    throwBadRequest("Valid event source is required to create event from confirmed enquiry");
  }

  const customerConditions = ["phone_number=$1"];
  const customerValues = [phone_number];

  if (enquiry.email) {
    customerConditions.push(`email=$${customerValues.length + 1}`);
    customerValues.push(enquiry.email);
  }

  const { rows: existingCustomers } = await client.query(
    `SELECT customer_id
    FROM mst_customer
    WHERE status=true AND (${customerConditions.join(" OR ")})
    ORDER BY customer_id ASC
    LIMIT 1`,
    customerValues
  );

  let customer_id = existingCustomers[0]?.customer_id;

  if (!customer_id) {
    const addresses = enquiry.address ? [{ address: enquiry.address, address_type: "Primary" }] : [];
    const { rows: customerRows } = await client.query(
      `INSERT INTO mst_customer (customer_name,phone_number,email,addresses,created_by)
      VALUES ($1,$2,$3,$4::jsonb,$5)
      RETURNING customer_id`,
      [enquiry.customer_name, phone_number, enquiry.email || null, JSON.stringify(addresses), user_id]
    );
    customer_id = customerRows[0].customer_id;
  }

  const { rows: eventRows } = await client.query(
    `INSERT INTO hdr_event (customer_id,enquiry_id,event_name,category,event_type,occasion,source,source_email,source_mobileno,event_budget,status,event_status,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,'In Progress',$11)
    RETURNING event_id`,
    [customer_id, enquiry.enquiry_id, buildEventName(enquiry.customer_name, enquiry.occasion, enquiry.event_type), enquiry.category, enquiry.event_type, enquiry.occasion || null, enquiry.source || null, enquiry.source_email || null, enquiry.source_mobileno || null, enquiry.budget_range || null, user_id]
  );

  const event_id = eventRows[0].event_id;

  await client.query(
    `INSERT INTO det_event_schedule (event_id,venue,city,tentative_date,shift,start_time,end_time,dress_code,created_by)
    SELECT $1,ed.venue,ed.city,ed.tentative_date,ed.shift,ed.start_time,ed.end_time,ed.dress_code,$2
    FROM det_enquiry_event_date ed
    WHERE ed.enquiry_id=$3 AND ed.status=true`,
    [event_id, user_id, enquiry_id]
  );

  await client.query(
    `INSERT INTO det_payment_milestone (event_id,percentage,description,tentative_date,created_by)
    SELECT $1,percentage,description,tentative_date,$2
    FROM det_payment_milestone
    WHERE enquiry_id=$3 AND status=true`,
    [event_id, user_id, enquiry_id]
  );

  const deliverables = Array.isArray(enquiry.deliverables) ? enquiry.deliverables : [];
  for (const item of deliverables) {
    await client.query(
      `INSERT INTO det_event_deliverable (event_id,deliverable_name,duration,deliverable_category,deliverable_status,created_by)
      VALUES ($1,$2,$3,$4,$5,$6)`,
      [event_id, item.deliverable_name || item.name || item.title || "Deliverable", item.duration ?? null, item.deliverable_category || item.category || "Raw Data", item.deliverable_status || "Pending", user_id]
    );
  }

  await initializeEventStages(client, event_id, user_id);

  return { event_id, customer_id, created: true, new_customer: !existingCustomers[0]?.customer_id };
};

const ENQUIRY = {
  async createEnquiry(req, res) {
    let client;

    try {
      const { customer_name, phone_number, whatsapp_number, email, address, preferred_contact_mode, category, source, source_email, source_mobileno, entity, reference_name, budget_range, priority, assigned_to, enquiry_status = "New", deliverables = [], payment_terms = [], followups = [], notes = [], negotiations = [] } = req.body;
      const { occasion, event_type } = enquiryEventPayload(req.body);
      const eventDates = enquiryDatePayload(req.body);
      const created_by = req.user?.id || null;

      client = await pool.connect();
      await client.query("BEGIN");

      const { rows: enquiryRows } = await client.query(
        `INSERT INTO hdr_enquiry (category,occasion,event_type,source,source_email,source_mobileno,budget_range,priority,assigned_to,last_activity,deliverables,enquiry_status,entity,reference_name,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW(),$10::jsonb,$11,$12,$13,$14) RETURNING enquiry_id`,
        [category || null, occasion || null, event_type || null, source || null, source_email || null, source_mobileno || null, budget_range || null, priority || null, assigned_to || null, JSON.stringify(deliverables), enquiry_status, entity || null, reference_name || null, created_by]
      );

      const enquiry_id = enquiryRows[0].enquiry_id;

      const { rows: updatedEnquiryRows } = await client.query(
        `UPDATE hdr_enquiry SET enquiry_code=CONCAT('ENQ-',enquiry_id) WHERE enquiry_id=$1 RETURNING enquiry_id,enquiry_code,category,occasion,event_type,source,source_email,source_mobileno,budget_range,priority,assigned_to,last_activity,deliverables,enquiry_status,entity,reference_name,status,created_by,created_at,updated_by,updated_at`,
        [enquiry_id]
      );

      await client.query(
        `INSERT INTO det_enquiry_customer (enquiry_id,customer_name,phone_number,whatsapp_number,email,address,preferred_contact_mode,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [enquiry_id, customer_name, phone_number || null, whatsapp_number || null, email || null, address || null, preferred_contact_mode || null, created_by]
      );

      for (const d of eventDates) {
        await client.query(
          `INSERT INTO det_enquiry_event_date (enquiry_id,tentative_date,shift,venue,city,start_time,end_time,dress_code,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [enquiry_id, d.tentative_date || null, d.shift || null, d.venue || null, d.city || null, d.start_time || null, d.end_time || null, d.dress_code || null, created_by]
        );
      }

      for (const milestone of payment_terms) {
        await client.query(
          `INSERT INTO det_payment_milestone (enquiry_id,percentage,description,tentative_date,created_by) VALUES ($1,$2,$3,$4,$5)`,
          [enquiry_id, milestone.percentage ?? null, milestone.description || null, milestone.tentative_date || null, created_by]
        );
      }

      for (const followup of followups) {
        await client.query(
          `INSERT INTO det_enquiry_followup (enquiry_id,followup_datetime,notes,created_by) VALUES ($1,$2,$3,$4)`,
          [enquiry_id, followup.followup_datetime || null, followup.notes || null, created_by]
        );
      }

      for (const note of notes) {
        await client.query(
          `INSERT INTO det_enquiry_note (enquiry_id,note_type,note,created_by) VALUES ($1,$2,$3,$4)`,
          [enquiry_id, note.note_type || null, note.note || null, created_by]
        );
      }

      for (const negotiation of negotiations) {
        await client.query(
          `INSERT INTO det_enquiry_negotiation (enquiry_id,quoted_amount,discount_amount,reason,notes,created_by) VALUES ($1,$2,$3,$4,$5,$6)`,
          [enquiry_id, negotiation.quoted_amount ?? null, negotiation.discount_amount ?? null, negotiation.reason || null, negotiation.notes || null, created_by]
        );
      }

      await client.query("COMMIT");

      // Email: 1A New Enquiry Created (assigned user + sales-ops)
      notifyEnquiryCreated({ enquiryId: enquiry_id });

      return res.status(201).json({
        status: true,
        message: "Enquiry created successfully",
        data: updatedEnquiryRows[0]
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Create enquiry rollback failed:", rollbackError);
        }
      }
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to create enquiry"
      });
    } finally {
      client?.release();
    }
  },

  async getEnquiryList(req, res) {
    try {
      const { start_date, end_date, event_type, category, source, enquiry_status, status, search, page = 1, limit = 10 } = req.body;
      const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
      const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
      const offset = (currentPage - 1) * perPage;
      const conditions = ["e.status=true"];
      const values = [];
      let index = 1;

      if (start_date && end_date) {
        conditions.push(`e.created_at::date BETWEEN $${index} AND $${index + 1}`);
        values.push(start_date, end_date);
        index += 2;
      }

      if (event_type) {
        conditions.push(`e.event_type=$${index}`);
        values.push(event_type);
        index++;
      }

      if (category) {
        conditions.push(`e.category=$${index}`);
        values.push(category);
        index++;
      }

      if (source) {
        conditions.push(`e.source=$${index}`);
        values.push(source);
        index++;
      }

      if (enquiry_status) {
        conditions.push(`e.enquiry_status=$${index}`);
        values.push(enquiry_status);
        index++;
      }

      if (search) {
        conditions.push(`(ec.customer_name ILIKE $${index} OR e.occasion ILIKE $${index} OR e.event_type ILIKE $${index} OR e.source ILIKE $${index} OR e.enquiry_status ILIKE $${index})`);
        values.push(`%${search}%`);
        index++;
      }

      const whereClause = `WHERE ${conditions.join(" AND ")}`;

      const { rows: countRows } = await query(
        `SELECT COUNT(DISTINCT e.enquiry_id) AS total
        FROM hdr_enquiry e
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id=e.enquiry_id
        LEFT JOIN det_enquiry_event_date ed ON ed.enquiry_id=e.enquiry_id
        ${whereClause}`,
        values
      );

      const total = parseInt(countRows[0]?.total || 0, 10);

      const { rows: countRowsTotal } = await query(
        `SELECT COUNT(*) AS total
        FROM hdr_enquiry`
      );

      const allTotal = parseInt(countRowsTotal[0]?.total || 0, 10);

      const { rows } = await query(
        `SELECT DISTINCT ON (e.enquiry_id) e.enquiry_id, e.enquiry_code, ec.customer_name, ec.phone_number, e.event_type, e.occasion, e.category, e.source, e.source_email, e.source_mobileno, e.entity, e.reference_name, ed.tentative_date AS first_event_date, e.budget_range, e.priority, e.assigned_to, e.enquiry_status, e.created_at
        FROM hdr_enquiry e
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id=e.enquiry_id
        LEFT JOIN det_enquiry_event_date ed ON ed.enquiry_id=e.enquiry_id
        ${whereClause}
        ORDER BY e.enquiry_id DESC, ed.tentative_date ASC LIMIT $${index} OFFSET $${index + 1}`,
        [...values, perPage, offset]
      );

      const { rows: kpi } = await query(
        `SELECT COUNT(*) AS total_enquiries, COUNT(*) FILTER (WHERE enquiry_status='New') AS new_enquiries, COUNT(*) FILTER (WHERE enquiry_status='Negotiation') AS negotiation_enquiries, COUNT(*) FILTER (WHERE enquiry_status='Confirmed') AS confirmed_enquiries
        FROM hdr_enquiry e WHERE e.status = TRUE ${start_date && end_date ? `AND e.created_at::date BETWEEN $1 AND $2` : ""}`,
        start_date && end_date ? [start_date, end_date] : []
      );

      return res.status(200).json({
        status: true,
        message: "Enquiries fetched successfully",
        kpis: kpi[0],
        data: rows,
        pagination: {
          allTotal,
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
        message: "Unable to get enquiries"
      });
    }
  },

  async downloadEnquiryExcel(req, res) {
    try {
      const { start_date, end_date } = req.body;

      const { rows } = await query(
        `SELECT e.enquiry_id, e.enquiry_code, ec.customer_name, ec.phone_number, ec.whatsapp_number, ec.email, ec.address, ec.preferred_contact_mode, e.category, e.occasion, e.event_type, e.source, e.source_email, e.source_mobileno, e.entity, e.reference_name, e.budget_range, e.priority, CONCAT_WS(' ', assigned.first_name, assigned.middle_name, assigned.last_name) AS assigned_to_name, e.enquiry_status, COALESCE(event_details.tentative_dates, '') AS tentative_dates, COALESCE(event_details.shifts, '') AS shifts, COALESCE(event_details.venues, '') AS venues, COALESCE(event_details.start_times, '') AS start_times, COALESCE(event_details.end_times, '') AS end_times, COALESCE(event_details.dress_codes, '') AS dress_codes, COALESCE(payment.total_percentage, 0) AS payment_percentage, COALESCE(payment.payment_terms, '') AS payment_terms, e.created_at
        FROM hdr_enquiry e
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id=e.enquiry_id
        LEFT JOIN user_details assigned ON assigned.id=e.assigned_to
        LEFT JOIN LATERAL (
          SELECT STRING_AGG(DISTINCT TO_CHAR(ed.tentative_date, 'YYYY-MM-DD'), ', ' ORDER BY TO_CHAR(ed.tentative_date, 'YYYY-MM-DD')) FILTER (WHERE ed.tentative_date IS NOT NULL) AS tentative_dates, STRING_AGG(DISTINCT COALESCE(ed.shift::text, ''), ', ') FILTER (WHERE ed.shift IS NOT NULL AND ed.shift::text <> '') AS shifts, STRING_AGG(DISTINCT COALESCE(ed.venue::text, ''), ', ') FILTER (WHERE ed.venue IS NOT NULL AND ed.venue::text <> '') AS venues, STRING_AGG(DISTINCT COALESCE(ed.start_time::text, ''), ', ') FILTER (WHERE ed.start_time IS NOT NULL) AS start_times, STRING_AGG(DISTINCT COALESCE(ed.end_time::text, ''), ', ') FILTER (WHERE ed.end_time IS NOT NULL) AS end_times, STRING_AGG(DISTINCT COALESCE(ed.dress_code::text, ''), ', ') FILTER (WHERE ed.dress_code IS NOT NULL AND ed.dress_code::text <> '') AS dress_codes
          FROM det_enquiry_event_date ed
          WHERE ed.enquiry_id=e.enquiry_id AND ed.status=true
        ) event_details ON TRUE
        LEFT JOIN LATERAL (
          SELECT SUM(percentage) AS total_percentage, STRING_AGG(CONCAT(COALESCE(percentage::text, '0'), '% - ', COALESCE(description::text, '')), ', ' ORDER BY tentative_date, payment_milestone_id) AS payment_terms
          FROM det_payment_milestone
          WHERE enquiry_id=e.enquiry_id AND status=true
        ) payment ON TRUE
        WHERE e.status=true AND e.created_at::date BETWEEN $1 AND $2
        ORDER BY e.created_at DESC, e.enquiry_id DESC`,
        [start_date, end_date]
      );

      const excelRows = rows.map((row) => ({
        "Enquiry ID": row.enquiry_id,
        "Enquiry Code": row.enquiry_code,
        "Customer Name": row.customer_name,
        "Phone Number": row.phone_number,
        "WhatsApp Number": row.whatsapp_number,
        "Email": row.email,
        "Address": row.address,
        "Preferred Contact Mode": row.preferred_contact_mode,
        "Category": row.category,
        "Source": row.source,
        "Source Email": row.source_email,
        "Source Mobile No": row.source_mobileno,
        "Entity": row.entity,
        "Reference Name": row.reference_name,
        "Budget Range": row.budget_range,
        "Priority": row.priority,
        "Assigned To": row.assigned_to_name,
        "Enquiry Status": row.enquiry_status,
        "Occasion": row.occasion,
        "Event Type": row.event_type,
        "Tentative Date": row.tentative_dates,
        "Shift": row.shifts,
        "Venue": row.venues,
        "Start Time": row.start_times,
        "End Time": row.end_times,
        "Dress Code": row.dress_codes,
        "Payment Percentage": row.payment_percentage,
        "Payment Terms": row.payment_terms,
        "Created At": row.created_at ? new Date(row.created_at).toISOString().slice(0, 19).replace("T", " ") : ""
      }));

      const headers = [
        "Enquiry ID",
        "Enquiry Code",
        "Customer Name",
        "Phone Number",
        "WhatsApp Number",
        "Email",
        "Address",
        "Preferred Contact Mode",
        "Category",
        "Source",
        "Source Email",
        "Source Mobile No",
        "Entity",
        "Reference Name",
        "Budget Range",
        "Priority",
        "Assigned To",
        "Enquiry Status",
        "Occasion",
        "Event Type",
        "Tentative Date",
        "Shift",
        "Venue",
        "Start Time",
        "End Time",
        "Dress Code",
        "Payment Percentage",
        "Payment Terms",
        "Created At"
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
      XLSX.utils.book_append_sheet(workbook, worksheet, "Enquiries");

      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
      const fileName = `enquiries_${formatDateInput(start_date)}_to_${formatDateInput(end_date)}.xlsx`;

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

      return res.status(200).send(buffer);
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to download enquiry excel"
      });
    }
  },

  async getEnquiryById(req, res) {
    try {
      const { enquiry_id } = req.params;

      const { rows: enquiryRows } = await query(
        `SELECT e.enquiry_id, e.enquiry_code, e.category, e.occasion, e.event_type, e.source, e.source_email, e.source_mobileno, e.budget_range, e.priority, e.assigned_to, e.last_activity, e.deliverables, e.enquiry_status, e.entity, e.reference_name, e.status, e.created_by, e.created_at, e.updated_by, e.updated_at, ec.enquiry_customer_id, ec.customer_name, ec.phone_number, ec.whatsapp_number, ec.email, ec.address, ec.preferred_contact_mode
        FROM hdr_enquiry e
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id=e.enquiry_id
        WHERE e.enquiry_id=$1 AND e.status=true`,
        [enquiry_id]
      );

      if (!enquiryRows.length) {
        return res.status(404).json({
          status: false,
          message: "Enquiry not found"
        });
      }

      const { rows: eventRows } = await query(
        `SELECT enquiry_event_date_id, tentative_date, shift, venue, city, start_time, end_time, dress_code
        FROM det_enquiry_event_date
        WHERE enquiry_id=$1 AND status=true
        ORDER BY tentative_date, start_time`,
        [enquiry_id]
      );

      const eventMap = {
        [enquiry_id]: {
          id: enquiry_id,
          occasion: enquiryRows[0].occasion,
          event_type: enquiryRows[0].event_type,
          dates: []
        }
      };
      for (const row of eventRows) {
        if (row.enquiry_event_date_id) {
          eventMap[enquiry_id].dates.push({
            id: row.enquiry_event_date_id,
            tentative_date: row.tentative_date,
            shift: row.shift,
            venue: row.venue,
            city: row.city,
            start_time: row.start_time,
            end_time: row.end_time,
            dress_code: row.dress_code
          });
        }
      }

      const { rows: negotiations } = await query(
        `SELECT enquiry_negotiation_id, quoted_amount, discount_amount, reason, notes, created_by, created_at
        FROM det_enquiry_negotiation
        WHERE enquiry_id=$1 AND status=true
        ORDER BY created_at DESC`,
        [enquiry_id]
      );

      const { rows: followups } = await query(
        `SELECT enquiry_followup_id, followup_datetime, notes, created_by, created_at
        FROM det_enquiry_followup
        WHERE enquiry_id=$1 AND status=true
        ORDER BY followup_datetime DESC`,
        [enquiry_id]
      );

      const { rows: paymentTerms } = await query(
        `SELECT payment_milestone_id, percentage, description, tentative_date
        FROM det_payment_milestone
        WHERE enquiry_id=$1 AND status=true`,
        [enquiry_id]
      );

      const { rows: notes } = await query(
        `SELECT enquiry_note_id, note_type, note
        FROM det_enquiry_note
        WHERE enquiry_id=$1 AND status=true`,
        [enquiry_id]
      );

      return res.status(200).json({
        status: true,
        message: "Enquiry fetched successfully",
        data: {
          enquiry: enquiryRows[0],
          events: Object.values(eventMap),
          deliverables: enquiryRows[0].deliverables || [],
          negotiations,
          notes,
          followups,
          payment_terms: paymentTerms
        }
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to get enquiry"
      });
    }
  },

  async updateEnquiry(req, res) {
    let client;

    try {
      const { enquiry_id } = req.params;

      const { customer_name, phone_number, whatsapp_number, email, address, preferred_contact_mode, category, source, source_email, source_mobileno, entity, reference_name, enquiry_status, budget_range, priority, assigned_to, deliverables = [], negotiations = [], payment_terms = [], followups = [], notes = [] } = req.body;
      const { occasion, event_type } = enquiryEventPayload(req.body);
      const eventDates = enquiryDatePayload(req.body);

      const updated_by = req.user?.id || null;

      client = await pool.connect();
      await client.query("BEGIN");

      const { rows: enquiryRows } = await client.query(
        `SELECT enquiry_id, assigned_to, enquiry_status
        FROM hdr_enquiry
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      if (!enquiryRows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({ status: false, message: "Enquiry not found" });
      }

      await client.query(
        `UPDATE det_enquiry_customer
        SET customer_name=$1, phone_number=$2, whatsapp_number=$3, email=$4, address=$5, preferred_contact_mode=$6, updated_by=$7, updated_at=NOW()
        WHERE enquiry_id=$8`,
        [customer_name, phone_number || null, whatsapp_number || null, email || null, address || null, preferred_contact_mode || null, updated_by, enquiry_id]
      );

      const { rows: updatedRows } = await client.query(
        `UPDATE hdr_enquiry
        SET category=$1, occasion=$2, event_type=$3, source=$4, source_email=$5, source_mobileno=$6, budget_range=$7, priority=$8, assigned_to=$9, deliverables=$10::jsonb, enquiry_status=$11, entity=$12, reference_name=$13, last_activity=NOW(), updated_by=$14, updated_at=NOW()
        WHERE enquiry_id=$15
        RETURNING enquiry_id, enquiry_code, category, occasion, event_type, source, source_email, source_mobileno, budget_range, priority, assigned_to, last_activity, deliverables, enquiry_status, entity, reference_name, status, created_by, created_at, updated_by, updated_at`,
        [category || null, occasion || null, event_type || null, source || null, source_email || null, source_mobileno || null, budget_range || null, priority || null, assigned_to || null, JSON.stringify(deliverables), enquiry_status || "New", entity || null, reference_name || null, updated_by, enquiry_id]
      );

      await client.query(
        `DELETE FROM det_enquiry_event_date
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      await client.query(
        `DELETE FROM det_enquiry_negotiation
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      await client.query(
        `DELETE FROM det_payment_milestone
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      await client.query(
        `DELETE FROM det_enquiry_followup
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      await client.query(
        `DELETE FROM det_enquiry_note
        WHERE enquiry_id=$1`,
        [enquiry_id]
      );

      for (const d of eventDates) {
        await client.query(
          `INSERT INTO det_enquiry_event_date
          (enquiry_id, tentative_date, shift, venue, city, start_time, end_time, dress_code, created_by, updated_by, updated_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())`,
          [enquiry_id, d.tentative_date || null, d.shift || null, d.venue || null, d.city || null, d.start_time || null, d.end_time || null, d.dress_code || null, updated_by, updated_by]
        );
      }

      for (const item of negotiations) {
        await client.query(
          `INSERT INTO det_enquiry_negotiation
          (enquiry_id, quoted_amount, discount_amount, reason, notes, created_by, updated_by, updated_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
          [enquiry_id, item.quoted_amount ?? null, item.discount_amount ?? null, item.reason || null, item.notes || null, updated_by, updated_by]
        );
      }

      for (const item of payment_terms) {
        await client.query(
          `INSERT INTO det_payment_milestone
          (enquiry_id, percentage, description, tentative_date, created_by, updated_by, updated_at)
          VALUES ($1,$2,$3,$4,$5,$6,NOW())`,
          [enquiry_id, item.percentage ?? null, item.description || null, item.tentative_date || null, updated_by, updated_by]
        );
      }

      for (const item of followups) {
        await client.query(
          `INSERT INTO det_enquiry_followup
          (enquiry_id, followup_datetime, notes, created_by, updated_by, updated_at)
          VALUES ($1,$2,$3,$4,$5,NOW())`,
          [enquiry_id, item.followup_datetime || null, item.notes || null, updated_by, updated_by]
        );
      }

      for (const item of notes) {
        await client.query(
          `INSERT INTO det_enquiry_note
          (enquiry_id, note_type, note, created_by, updated_by, updated_at)
          VALUES ($1,$2,$3,$4,$5,NOW())`,
          [enquiry_id, item.note_type || null, item.note || null, updated_by, updated_by]
        );
      }

      const conversion = enquiry_status === "Confirmed" ? await convertConfirmedEnquiryToEvent(client, enquiry_id, updated_by) : null;

      await client.query("COMMIT");

      // Emails: 1B re-assigned, 1D status changed, 1E converted to event
      notifyEnquiryUpdated({ enquiryId: enquiry_id, before: enquiryRows[0], conversion, actorId: updated_by });

      return res.status(200).json({
        status: true,
        message: conversion?.created ? "Enquiry updated and event created successfully" : "Enquiry updated successfully",
        data: {
          ...updatedRows[0],
          converted_event_id: conversion?.event_id || null,
          converted_customer_id: conversion?.customer_id || null
        }
      });

    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Update enquiry rollback failed:", rollbackError);
        }
      }

      console.error(error);

      return res.status(error.statusCode || 500).json({
        status: false,
        message: error.statusCode ? error.message : "Unable to update enquiry"
      });
    } finally {
      client?.release();
    }
  },

  // Soft delete: hides the enquiry everywhere (status = FALSE); the data stays in the database.
  async deleteEnquiry(req, res) {
    try {
      const enquiryId = Number(req.params.enquiry_id);
      if (!Number.isInteger(enquiryId) || enquiryId <= 0) {
        return res.status(400).json({ status: false, message: "Valid enquiry id is required" });
      }

      if (!canDeleteEnquiry(req)) {
        return res.status(403).json({ status: false, message: "You do not have permission to delete enquiries" });
      }

      const { rows } = await query(
        `SELECT e.enquiry_id, e.enquiry_code, e.enquiry_status, e.category, e.event_type, e.source_mobileno,
          ec.customer_name, ec.phone_number, ec.whatsapp_number, ec.email
        FROM hdr_enquiry e
        LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id = e.enquiry_id AND ec.status = TRUE
        WHERE e.enquiry_id = $1 AND e.status = TRUE`,
        [enquiryId]
      );

      if (!rows.length) {
        return res.status(404).json({ status: false, message: "Enquiry not found" });
      }

      const enquiry = rows[0];
      const linkedEvent = await findActiveEventForEnquiry(enquiry);

      // An enquiry that already became an event must not disappear while that event exists.
      if (linkedEvent) {
        const parts = [linkedEvent.event_type, linkedEvent.first_event_date, linkedEvent.event_status].filter(Boolean).join(", ");
        return res.status(400).json({
          status: false,
          message: `This enquiry has been converted into the event "${linkedEvent.event_name}"${parts ? ` (${parts})` : ""}. Delete that event from the Events page first, then delete this enquiry.`,
          data: { event: linkedEvent }
        });
      }

      const { rows: deleted } = await query(
        `UPDATE hdr_enquiry
        SET status = FALSE, updated_by = $2, updated_at = NOW()
        WHERE enquiry_id = $1 AND status = TRUE
        RETURNING enquiry_id, enquiry_code`,
        [enquiryId, req.user?.id || null]
      );

      if (!deleted.length) {
        return res.status(404).json({ status: false, message: "Enquiry not found" });
      }

      return res.status(200).json({
        status: true,
        message: "Enquiry deleted successfully",
        data: deleted[0]
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ status: false, message: "Unable to delete enquiry" });
    }
  }
};

export default ENQUIRY;
