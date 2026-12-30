// Automatic email notifications for enquiries, events, editing, inventory, users, leaves and customers.
//
// How it works:
//  - Controllers call notify* functions AFTER their database work is committed.
//  - Every notify* function runs in the background (fire-and-forget): the API response is
//    never delayed, and a mail failure is only logged, never returned to the user.
//  - For updates, controllers take a "before" snapshot (get*State) and pass it in, so we
//    only send mails when something relevant actually changed.
import query from "../../util/db.js";
import sendMail from "../../util/mailer.js";
import { getNotificationConfig } from "./notification.config.js";
import * as T from "./notification.templates.js";
import * as R from "./notification.recipients.js";

const LOG_PREFIX = "[mail]";
const SMTP_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"];
let smtpWarningShown = false;

const canSend = () => {
    const config = getNotificationConfig();
    if (!config.enabled) return false;
    const missing = SMTP_KEYS.filter((key) => !process.env[key]);
    if (missing.length) {
        if (!smtpWarningShown) {
            console.warn(`${LOG_PREFIX} Emails are skipped: missing ${missing.join(", ")} in .env`);
            smtpWarningShown = true;
        }
        return false;
    }
    return true;
};

// Run a notification in the background; never throws.
export const dispatch = (label, task) => {
    setImmediate(async () => {
        try {
            if (!canSend()) return;
            await task();
        } catch (error) {
            console.error(`${LOG_PREFIX} ${label} failed:`, error.message);
        }
    });
};

const deliver = async (label, to, message) => {
    if (!to) return;
    try {
        await sendMail({ to, ...message });
        console.log(`${LOG_PREFIX} ${label} -> ${to}`);
    } catch (error) {
        console.error(`${LOG_PREFIX} ${label} -> ${to} failed:`, error.message);
    }
};

// One email per recipient so each one is greeted by name
const sendToEach = async (label, recipients, buildMessage) => {
    for (const recipient of R.uniqueRecipients(recipients)) {
        await deliver(label, recipient.email, buildMessage(recipient));
    }
};

const sendToCustomer = async (label, email, message) => {
    if (!getNotificationConfig().customerEmailsEnabled || !email) return;
    await deliver(label, email, message);
};

const joinUnique = (values) => [...new Set(values.filter((value) => value && value !== "-"))].join(", ") || "-";
const isUrl = (value) => /^https?:\/\/\S+$/i.test(String(value || "").trim());

// ===================== DATA LOADERS =====================

export const loadEnquiry = async (enquiryId) => {
    const { rows } = await query(
        `SELECT e.enquiry_id, e.enquiry_code, e.event_type, e.occasion, e.category, e.source, e.enquiry_status, e.assigned_to, e.created_by, e.created_at,
                ec.customer_name, ec.phone_number, ec.email,
                TRIM(CONCAT_WS(' ', au.first_name, au.middle_name, au.last_name)) AS assigned_to_name, au.email AS assigned_to_email
         FROM hdr_enquiry e
         LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id = e.enquiry_id
         LEFT JOIN user_details au ON au.id = e.assigned_to
         WHERE e.enquiry_id = $1`,
        [enquiryId]
    );
    if (!rows.length) return null;
    const { rows: dates } = await query(
        `SELECT tentative_date, venue, city
         FROM det_enquiry_event_date
         WHERE enquiry_id = $1 AND status = TRUE
         ORDER BY tentative_date NULLS LAST`,
        [enquiryId]
    );
    return {
        ...rows[0],
        event_dates: joinUnique(dates.map((d) => T.formatDate(d.tentative_date))),
        venues: joinUnique(dates.map((d) => [d.venue, d.city].filter(Boolean).join(", ")))
    };
};

export const loadEvent = async (eventId) => {
    const { rows } = await query(
        `SELECT e.event_id, e.event_name, e.event_type, e.category, e.event_status, e.enquiry_id, e.created_by, e.created_at, e.status,
                c.customer_name, c.email AS customer_email, c.phone_number AS customer_phone,
                TRIM(CONCAT_WS(' ', cu.first_name, cu.middle_name, cu.last_name)) AS coordinator_name
         FROM hdr_event e
         LEFT JOIN mst_customer c ON c.customer_id = e.customer_id
         LEFT JOIN user_details cu ON cu.id = e.created_by
         WHERE e.event_id = $1`,
        [eventId]
    );
    if (!rows.length) return null;
    const [{ rows: schedules }, { rows: deliverables }] = await Promise.all([
        query(
            `SELECT event_schedule_id, tentative_date, start_time, end_time, venue, city
             FROM det_event_schedule
             WHERE event_id = $1 AND status = TRUE
             ORDER BY tentative_date NULLS LAST, start_time NULLS LAST, event_schedule_id`,
            [eventId]
        ),
        query(
            `SELECT event_deliverable_id, deliverable_name, deliverable_category, deliverable_status, remark, sent_to_client_date, client_approval_date
             FROM det_event_deliverable
             WHERE event_id = $1 AND status = TRUE
             ORDER BY event_deliverable_id`,
            [eventId]
        )
    ]);
    return {
        ...rows[0],
        schedules,
        deliverable_rows: deliverables,
        event_dates: joinUnique(schedules.map((s) => T.formatDate(s.tentative_date))),
        event_times: joinUnique(schedules.map((s) => T.formatTimeRange(s.start_time, s.end_time))),
        venues: joinUnique(schedules.map((s) => [s.venue, s.city].filter(Boolean).join(", "))),
        deliverables: joinUnique(deliverables.map((d) => d.deliverable_name))
    };
};

const loadUserProfile = async (userId) => {
    const { rows } = await query(
        `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email, u.user_name, u.phone_number, u.whatsapp_number, u.title, u.employment_type,
                TRIM(CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name)) AS full_name,
                r.role_name, d.department_name, ur.reporting_to,
                TRIM(CONCAT_WS(' ', rm.first_name, rm.middle_name, rm.last_name)) AS reporting_to_name,
                COALESCE((SELECT STRING_AGG(ms.skillset_name::text, ', ' ORDER BY ms.skillset_name)
                          FROM map_skillset_user su JOIN mst_skillset ms ON ms.skillset_id = su.skillset_id
                          WHERE su.user_id = u.id AND COALESCE(su.status, TRUE) = TRUE), '') AS skillsets
         FROM user_details u
         LEFT JOIN user_relational ur ON ur.user_id = u.id
         LEFT JOIN mst_role r ON r.role_id = ur.role_id
         LEFT JOIN mst_department d ON d.department_id = ur.department_id
         LEFT JOIN user_details rm ON rm.id = ur.reporting_to
         WHERE u.id = $1`,
        [userId]
    );
    return rows[0] || null;
};

const loadLeave = async (leaveId) => {
    const { rows } = await query(
        `SELECT l.user_leave_id, l.user_id, l.leave_type, l.start_date, l.end_date, l.leave_status, l.reason, l.created_at,
                TRIM(CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name)) AS employee_name, u.email AS employee_email,
                d.department_name, r.role_name
         FROM trn_user_leave l
         JOIN user_details u ON u.id = l.user_id
         LEFT JOIN user_relational ur ON ur.user_id = l.user_id
         LEFT JOIN mst_department d ON d.department_id = ur.department_id
         LEFT JOIN mst_role r ON r.role_id = ur.role_id
         WHERE l.user_leave_id = $1`,
        [leaveId]
    );
    return rows[0] || null;
};

const loadEquipment = async (equipmentIds) => {
    if (!equipmentIds.length) return [];
    const { rows } = await query(
        `SELECT equipment_id, equipment_name, barcode_value, category, brand, model, serial_no, ownership_type, vendor_name, price_per_day, total_quantity, created_at
         FROM mst_equipment
         WHERE equipment_id = ANY($1::bigint[])
         ORDER BY equipment_id`,
        [equipmentIds]
    );
    return rows;
};

// ===================== "BEFORE" SNAPSHOTS (taken by controllers) =====================

export const getEnquiryState = async (enquiryId) => {
    try {
        const { rows } = await query(`SELECT assigned_to, enquiry_status FROM hdr_enquiry WHERE enquiry_id = $1`, [enquiryId]);
        return rows[0] || null;
    } catch (error) {
        console.error(`${LOG_PREFIX} snapshot enquiry failed:`, error.message);
        return null;
    }
};

export const getEventState = async (eventId) => {
    try {
        return await loadEvent(eventId);
    } catch (error) {
        console.error(`${LOG_PREFIX} snapshot event failed:`, error.message);
        return null;
    }
};

export const getDeliverableState = async (deliverableId) => {
    try {
        const { rows } = await query(
            `SELECT event_deliverable_id, event_id, deliverable_name, deliverable_category, deliverable_status, sent_to_client_date, client_approval_date
             FROM det_event_deliverable WHERE event_deliverable_id = $1`,
            [deliverableId]
        );
        return rows[0] || null;
    } catch (error) {
        console.error(`${LOG_PREFIX} snapshot deliverable failed:`, error.message);
        return null;
    }
};

export const getUserState = async (userId) => {
    try {
        return await loadUserProfile(userId);
    } catch (error) {
        console.error(`${LOG_PREFIX} snapshot user failed:`, error.message);
        return null;
    }
};

export const getLeaveState = async (leaveId) => {
    try {
        return await loadLeave(leaveId);
    } catch (error) {
        console.error(`${LOG_PREFIX} snapshot leave failed:`, error.message);
        return null;
    }
};

// ===================== 1. ENQUIRY =====================

// 1A. createEnquiry
export const notifyEnquiryCreated = ({ enquiryId }) => dispatch("enquiry created", async () => {
    const enquiry = await loadEnquiry(enquiryId);
    if (!enquiry) return;
    const assigned = enquiry.assigned_to ? await R.getUsersByIds([enquiry.assigned_to]) : [];
    const recipients = R.uniqueRecipients(assigned, await R.getSalesOpsRecipients());
    await sendToEach("1A New Enquiry", recipients, (r) => T.enquiryCreatedTemplate({ recipientName: r.name, enquiry }));
});

// 1B, 1D, 1E. updateEnquiry
export const notifyEnquiryUpdated = ({ enquiryId, before, conversion, actorId }) => dispatch("enquiry updated", async () => {
    const enquiry = await loadEnquiry(enquiryId);
    if (!enquiry) return;
    const actorName = await R.getUserName(actorId);
    const assigned = enquiry.assigned_to ? await R.getUsersByIds([enquiry.assigned_to]) : [];

    // 1B. Re-assigned to a different user
    if (before && enquiry.assigned_to && Number(enquiry.assigned_to) !== Number(before.assigned_to)) {
        await sendToEach("1B Enquiry Assigned", assigned, (r) => T.enquiryAssignedTemplate({ recipientName: r.name, enquiry, assignedByName: actorName }));
    }

    // 1D. Status changed
    const statusChanged = before && String(before.enquiry_status || "") !== String(enquiry.enquiry_status || "");
    if (statusChanged) {
        await sendToEach("1D Enquiry Status (internal)", assigned, (r) => T.enquiryStatusInternalTemplate({
            recipientName: r.name, enquiry, previousStatus: before.enquiry_status, newStatus: enquiry.enquiry_status, updatedByName: actorName
        }));
        // The customer gets the "Event Confirmed" mail instead when the enquiry became an event
        if (!conversion?.created) {
            await sendToCustomer("1D Enquiry Status (customer)", enquiry.email, T.enquiryStatusCustomerTemplate({ enquiry, newStatus: enquiry.enquiry_status }));
        }
    }

    // 1E. Converted to an event
    if (conversion?.created && conversion.event_id) {
        const event = await loadEvent(conversion.event_id);
        if (!event) return;
        const coordinators = await R.getEventCoordinatorRecipients(event);
        await sendToEach("1E Enquiry Converted (internal)", R.uniqueRecipients(coordinators, assigned), (r) => T.enquiryConvertedInternalTemplate({ recipientName: r.name, event, confirmedByName: actorName }));
        await sendToCustomer("1E Enquiry Converted (customer)", event.customer_email || enquiry.email, T.enquiryConvertedCustomerTemplate({ event }));
        // 12.1 The conversion created a brand-new customer profile -> welcome mail
        if (conversion.new_customer && conversion.customer_id) notifyCustomersCreated({ customerIds: [conversion.customer_id] });
    }
});

// 1C. Scheduler: follow-ups due between "from" and "to"
export const sendDueFollowupReminders = async ({ from, to }) => {
    if (!canSend()) return 0;
    const { rows } = await query(
        `SELECT f.enquiry_followup_id, f.enquiry_id, f.followup_datetime, f.notes
         FROM det_enquiry_followup f
         JOIN hdr_enquiry e ON e.enquiry_id = f.enquiry_id AND e.status = TRUE
         WHERE f.status = TRUE AND f.followup_datetime IS NOT NULL
           AND f.followup_datetime > $1::timestamp AND f.followup_datetime <= $2::timestamp
           AND e.assigned_to IS NOT NULL
           AND e.enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')
         ORDER BY f.followup_datetime`,
        [from, to]
    );
    for (const followup of rows) {
        const enquiry = await loadEnquiry(followup.enquiry_id);
        if (!enquiry) continue;
        const assigned = await R.getUsersByIds([enquiry.assigned_to]);
        await sendToEach("1C Follow-up Reminder", assigned, (r) => T.followupReminderTemplate({ recipientName: r.name, enquiry, followup }));
    }
    return rows.length;
};

// ===================== 2. EVENT =====================

// 2A. createEvent (manual)
export const notifyEventCreated = ({ eventId, actorId }) => dispatch("event created", async () => {
    const event = await loadEvent(eventId);
    if (!event) return;
    const createdByName = await R.getUserName(actorId || event.created_by);
    const source = event.enquiry_id ? "Confirmed Enquiry" : "Manual";
    const recipients = await R.getEventCoordinatorRecipients(event);
    await sendToEach("2A New Event", recipients, (r) => T.eventCreatedTemplate({ recipientName: r.name, event, createdByName, source }));
});

const scheduleSignature = (s) => [T.formatDate(s.tentative_date), T.formatTimeRange(s.start_time, s.end_time), [s.venue, s.city].filter(Boolean).join(", ") || "-"];

// Human-readable list of schedule changes (date / time / venue). Works even when schedules were re-created.
const describeScheduleChanges = (beforeSchedules = [], afterSchedules = []) => {
    const before = beforeSchedules.map(scheduleSignature);
    const after = afterSchedules.map(scheduleSignature);
    if (JSON.stringify(before) === JSON.stringify(after)) return [];

    const changes = [];
    if (before.length === after.length) {
        before.forEach((old, index) => {
            const next = after[index];
            const prefix = before.length > 1 ? `Schedule ${index + 1} – ` : "";
            if (old[0] !== next[0]) changes.push(`${prefix}Date: ${old[0]} → ${next[0]}`);
            if (old[1] !== next[1]) changes.push(`${prefix}Time: ${old[1]} → ${next[1]}`);
            if (old[2] !== next[2]) changes.push(`${prefix}Venue: ${old[2]} → ${next[2]}`);
        });
    } else {
        const beforeKeys = before.map((s) => s.join(" | "));
        const afterKeys = after.map((s) => s.join(" | "));
        beforeKeys.filter((key) => !afterKeys.includes(key)).forEach((key) => changes.push(`Schedule removed: ${key}`));
        afterKeys.filter((key) => !beforeKeys.includes(key)).forEach((key) => changes.push(`Schedule added: ${key}`));
    }
    return changes;
};

// 2B, 2C (+ 2D, 2E for deliverables saved through updateEvent)
export const notifyEventUpdated = ({ eventId, before, actorId }) => dispatch("event updated", async () => {
    if (!before) return;
    const event = await loadEvent(eventId);
    if (!event) return;
    const actorName = await R.getUserName(actorId);

    const scheduleChanges = describeScheduleChanges(before.schedules, event.schedules);
    const otherChanges = [];
    if (String(before.event_name || "") !== String(event.event_name || "")) otherChanges.push(`Event Name: ${T.show(before.event_name)} → ${T.show(event.event_name)}`);
    if (String(before.event_type || "") !== String(event.event_type || "")) otherChanges.push(`Event Type: ${T.show(before.event_type)} → ${T.show(event.event_type)}`);

    // 2B. Details updated
    const internalChanges = [...scheduleChanges, ...otherChanges];
    if (internalChanges.length) {
        const recipients = R.uniqueRecipients(await R.getEventTeamRecipients(eventId), await R.getEventCoordinatorRecipients(event));
        await sendToEach("2B Event Updated (team)", recipients, (r) => T.eventUpdatedInternalTemplate({ recipientName: r.name, event, changes: internalChanges, updatedByName: actorName }));
    }
    if (scheduleChanges.length) {
        await sendToCustomer("2B Event Updated (customer)", event.customer_email, T.eventUpdatedCustomerTemplate({ event, changes: scheduleChanges }));
    }

    // 2C. Status changed
    if (String(before.event_status || "") !== String(event.event_status || "")) {
        const coordinators = await R.getEventCoordinatorRecipients(event);
        await sendToEach("2C Event Status (internal)", coordinators, (r) => T.eventStatusInternalTemplate({
            recipientName: r.name, event, previousStatus: before.event_status, newStatus: event.event_status, updatedByName: actorName
        }));
        await sendToCustomer("2C Event Status (customer)", event.customer_email, T.eventStatusCustomerTemplate({ event, newStatus: event.event_status }));
    }

    // 2D / 2E. Deliverables sent or approved in this update
    await sendDeliverableMails(event, before.deliverable_rows || [], event.deliverable_rows || []);
});

const wasSent = (d) => Boolean(d?.sent_to_client_date) || ["Delivered", "Approved"].includes(d?.deliverable_status);
const wasApproved = (d) => Boolean(d?.client_approval_date) || d?.deliverable_status === "Approved";

const findPrevious = (beforeRows, row) => beforeRows.find((b) => Number(b.event_deliverable_id) === Number(row.event_deliverable_id))
    // Deliverables re-created without their id: match by name + category
    || beforeRows.find((b) => String(b.deliverable_name) === String(row.deliverable_name) && String(b.deliverable_category || "") === String(row.deliverable_category || ""));

const sendDeliverableMails = async (event, beforeRows, afterRows) => {
    for (const row of afterRows) {
        const previous = findPrevious(beforeRows, row);

        // 2D. Newly sent to client -> customer
        if (wasSent(row) && !wasSent(previous)) {
            const link = isUrl(row.remark) ? row.remark.trim() : null;
            await sendToCustomer("2D Deliverable Sent", event.customer_email, T.deliverableSentTemplate({ event, deliverable: row, link }));
        }

        // 2E. Newly approved by client -> editing + operations
        if (wasApproved(row) && !wasApproved(previous)) {
            const recipients = R.uniqueRecipients(await R.getEditingTeamRecipients(), await R.getEventCoordinatorRecipients(event));
            await sendToEach("2E Deliverable Approved", recipients, (r) => T.deliverableApprovedTemplate({ recipientName: r.name, event, deliverable: row }));
        }
    }
};

// 2D, 2E. updateEventDeliverableDatesForAdmin
export const notifyDeliverableUpdated = ({ deliverableId, before }) => dispatch("deliverable updated", async () => {
    const after = await getDeliverableState(deliverableId);
    if (!after) return;
    const event = await loadEvent(after.event_id);
    if (!event || event.status === false) return;
    const fullRow = (event.deliverable_rows || []).find((d) => Number(d.event_deliverable_id) === Number(deliverableId)) || after;
    await sendDeliverableMails(event, before ? [before] : [], [fullRow]);
});

// 8A. Scheduler: daily reminder of upcoming enquiries & events (App Mail File 3.0 – 8. Calendar).
// Recipients are "yet to be decided" in the document, so it only goes to MAIL_TO_UPCOMING_EVENTS.
export const sendUpcomingEventsSummary = async ({ days }) => {
    if (!canSend()) return 0;
    const recipients = R.getUpcomingEventsRecipients();
    if (!recipients.length) return 0;
    const [{ rows: events }, { rows: enquiries }] = await Promise.all([
        query(
            `SELECT e.event_id, e.event_name, e.event_type, e.event_status, c.customer_name,
                    s.tentative_date, s.start_time, s.end_time, s.venue, s.city,
                    (SELECT STRING_AGG(team_label, '; ' ORDER BY team_label)
                     FROM (SELECT CONCAT(t.team_name::text, ' (',
                                  COALESCE((SELECT STRING_AGG(TRIM(CONCAT_WS(' ', u.first_name, u.last_name)), ', ')
                                            FROM det_event_team_assignment a
                                            JOIN user_details u ON u.id = a.user_id
                                            WHERE a.event_team_id = t.event_team_id AND a.status = TRUE
                                              AND a.assignment_status IN ('pending', 'accepted')), '-'), ')') AS team_label
                           FROM hdr_event_team t
                           WHERE t.event_schedule_id = s.event_schedule_id AND t.status = TRUE) teams) AS team_details
             FROM det_event_schedule s
             JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE AND e.event_status NOT IN ('Cancelled', 'Closed', 'Completed')
             LEFT JOIN mst_customer c ON c.customer_id = e.customer_id
             WHERE s.status = TRUE AND s.tentative_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ($1::int * INTERVAL '1 day')
             ORDER BY s.tentative_date, s.start_time NULLS LAST`,
            [days]
        ),
        query(
            `SELECT e.enquiry_id, e.event_type, e.category, ec.customer_name, d.tentative_date,
                    TRIM(CONCAT_WS(' ', au.first_name, au.middle_name, au.last_name)) AS assigned_to_name,
                    (SELECT MIN(f.followup_datetime) FROM det_enquiry_followup f
                     WHERE f.enquiry_id = e.enquiry_id AND f.status = TRUE AND f.followup_datetime >= NOW()) AS next_followup
             FROM det_enquiry_event_date d
             JOIN hdr_enquiry e ON e.enquiry_id = d.enquiry_id AND e.status = TRUE
                  AND e.enquiry_status NOT IN ('Confirmed', 'Completed', 'Closed', 'Rejected')
             LEFT JOIN det_enquiry_customer ec ON ec.enquiry_id = e.enquiry_id
             LEFT JOIN user_details au ON au.id = e.assigned_to
             WHERE d.status = TRUE AND d.tentative_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ($1::int * INTERVAL '1 day')
             ORDER BY d.tentative_date, e.enquiry_id`,
            [days]
        )
    ]);
    if (!events.length && !enquiries.length) return 0;
    await sendToEach("8A Upcoming Enquiries & Events", recipients, () => T.upcomingEventsTemplate({ enquiries, events }));
    return events.length + enquiries.length;
};

// ===================== 9. INVENTORY =====================

// 9A. createEquipment / bulkUploadEquipment
export const notifyEquipmentAdded = ({ equipmentIds, actorId }) => dispatch("equipment added", async () => {
    const items = await loadEquipment(equipmentIds);
    if (!items.length) return;
    const addedByName = await R.getUserName(actorId);
    const recipients = await R.getInventoryAdminRecipients();
    await sendToEach("9A Equipment Added", recipients, (r) => T.equipmentAddedTemplate({ recipientName: r.name, items, addedByName }));
});

// 9B. Ready for a future "mark under maintenance" API (none exists today)
export const notifyEquipmentMaintenance = ({ equipmentId, previousStatus, reason, actorId }) => dispatch("equipment maintenance", async () => {
    const [item] = await loadEquipment([equipmentId]);
    if (!item) return;
    const markedByName = await R.getUserName(actorId);
    const recipients = await R.getInventoryAdminRecipients();
    await sendToEach("9B Equipment Maintenance", recipients, (r) => T.equipmentMaintenanceTemplate({ recipientName: r.name, item, previousStatus, reason, markedByName }));
});

// 9C. Scheduler: equipment still "Assigned" after the event date
export const sendOverdueEquipmentReminders = async () => {
    if (!canSend()) return 0;
    const { rows } = await query(
        `SELECT ea.event_equipment_assignment_id, ea.assigned_at, eq.equipment_id, eq.equipment_name, eq.barcode_value, eq.category,
                e.event_id, e.event_name, c.customer_name, ta.user_id,
                TRIM(CONCAT_WS(' ', u.first_name, u.middle_name, u.last_name)) AS assigned_user_name, u.email AS assigned_user_email,
                s.tentative_date AS expected_return_date,
                (s.tentative_date + INTERVAL '1 day')::date AS overdue_since,
                (CURRENT_DATE - s.tentative_date)::int AS overdue_days
         FROM det_event_equipment_assignment ea
         JOIN det_event_team_assignment ta ON ta.event_team_assignment_id = ea.event_team_assignment_id
         JOIN hdr_event_team t ON t.event_team_id = ta.event_team_id
         JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id
         JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE
         JOIN mst_equipment eq ON eq.equipment_id = ea.equipment_id
         LEFT JOIN mst_customer c ON c.customer_id = e.customer_id
         LEFT JOIN user_details u ON u.id = ta.user_id
         WHERE ea.status = TRUE AND ea.assignment_status = 'Assigned' AND ea.returned_at IS NULL
           AND s.tentative_date < CURRENT_DATE
         ORDER BY s.tentative_date, eq.equipment_name`
    );
    if (!rows.length) return 0;
    const admins = await R.getInventoryAdminRecipients();
    for (const item of rows) {
        const assignedUser = item.assigned_user_email ? [{ name: item.assigned_user_name, email: item.assigned_user_email }] : [];
        await sendToEach("9C Equipment Overdue", R.uniqueRecipients(assignedUser, admins), (r) => T.equipmentOverdueTemplate({ recipientName: r.name, item }));
    }
    return rows.length;
};

// ===================== 10. USERS =====================

// 10A. createUser / bulkUploadUsers (password is the plain temporary password)
export const notifyUserCreated = ({ userId, password }) => dispatch("user created", async () => {
    const user = await loadUserProfile(userId);
    if (!user?.email) return;
    await deliver("10A User Created", user.email, T.userCreatedTemplate({ user, password }));
});

const USER_FIELD_LABELS = [
    ["full_name", "Name"], ["email", "Email"], ["user_name", "Username"], ["phone_number", "Phone Number"],
    ["whatsapp_number", "WhatsApp Number"], ["title", "Title"], ["employment_type", "Employment Type"],
    ["role_name", "Role"], ["department_name", "Department"], ["reporting_to_name", "Reporting To"], ["skillsets", "Skillset"]
];

// 10B. updateUser
export const notifyUserUpdated = ({ userId, before, actorId }) => dispatch("user updated", async () => {
    const user = await loadUserProfile(userId);
    if (!user?.email) return;
    const changes = before
        ? USER_FIELD_LABELS
            .filter(([key]) => String(before[key] ?? "") !== String(user[key] ?? ""))
            .map(([key, label]) => `${label}: ${T.show(before[key])} → ${T.show(user[key])}`)
        : [];
    if (before && !changes.length) return; // nothing actually changed
    const updatedByName = await R.getUserName(actorId, "Administrator");
    await deliver("10B User Updated", user.email, T.userUpdatedTemplate({ user, changes, updatedByName }));
    // If the email address itself changed, let the old address know too
    if (before?.email && String(before.email).toLowerCase() !== String(user.email).toLowerCase()) {
        await deliver("10B User Updated (old email)", before.email, T.userUpdatedTemplate({ user, changes, updatedByName }));
    }
});

// 10C. resetForgotPassword (self-service reset using OTP)
export const notifyPasswordReset = ({ userId, resetByName = "You (Forgot Password)" }) => dispatch("password reset", async () => {
    const user = await loadUserProfile(userId);
    if (!user?.email) return;
    await deliver("10C Password Reset", user.email, T.passwordResetTemplate({ user, resetByName }));
});

// ===================== 11. LEAVES =====================

const findLeaveConflicts = async (leave) => {
    const { rows } = await query(
        `SELECT e.event_id, e.event_name, e.event_type, e.created_by, c.customer_name,
                s.tentative_date, s.start_time, s.end_time, s.venue, s.city, t.team_name, a.assigned_by
         FROM trn_user_leave l
         JOIN det_event_team_assignment a ON a.user_id = l.user_id
         JOIN hdr_event_team t ON t.event_team_id = a.event_team_id AND t.status = TRUE
         JOIN det_event_schedule s ON s.event_schedule_id = t.event_schedule_id AND s.status = TRUE
         JOIN hdr_event e ON e.event_id = s.event_id AND e.status = TRUE AND e.event_status NOT IN ('Cancelled', 'Closed', 'Completed')
         LEFT JOIN mst_customer c ON c.customer_id = e.customer_id
         WHERE l.user_leave_id = $1 AND a.status = TRUE AND a.assignment_status IN ('pending', 'accepted')
           AND s.tentative_date BETWEEN l.start_date AND l.end_date
         ORDER BY s.tentative_date`,
        [leave.user_leave_id]
    );
    return rows;
};

// 11C. Leave clashes with an event assignment -> event coordinator
const sendLeaveConflictMails = async (leave) => {
    if (!["Requested", "Approved"].includes(leave.leave_status)) return;
    const conflicts = await findLeaveConflicts(leave);
    for (const conflict of conflicts) {
        const assignedBy = conflict.assigned_by ? await R.getUsersByIds([conflict.assigned_by]) : [];
        const coordinators = await R.getEventCoordinatorRecipients({ created_by: conflict.created_by });
        await sendToEach("11C Leave Conflict", R.uniqueRecipients(assignedBy, coordinators), (r) => T.leaveConflictTemplate({ recipientName: r.name, conflict, leave }));
    }
};

// 11A (+11C). createUserLeaves
export const notifyLeaveCreated = ({ leaveId, actorId }) => dispatch("leave created", async () => {
    const leave = await loadLeave(leaveId);
    if (!leave) return;
    if (leave.leave_status === "Requested") {
        const approvers = await R.getLeaveApproverRecipients(leave.user_id);
        await sendToEach("11A Leave Requested", approvers, (r) => T.leaveRequestedTemplate({ recipientName: r.name, leave }));
    } else if (leave.employee_email) {
        // Created directly as Approved / Rejected (e.g. by HR): tell the employee
        const updatedByName = await R.getUserName(actorId, "Administrator");
        await deliver("11B Leave Status", leave.employee_email, T.leaveStatusTemplate({ leave, updatedByName }));
    }
    await sendLeaveConflictMails(leave);
});

// 11B (+11C). updateUserLeaves
export const notifyLeaveUpdated = ({ leaveId, before, actorId }) => dispatch("leave updated", async () => {
    const leave = await loadLeave(leaveId);
    if (!leave) return;
    const statusChanged = !before || String(before.leave_status) !== String(leave.leave_status);
    if (statusChanged && leave.employee_email) {
        const updatedByName = await R.getUserName(actorId, "Administrator");
        await deliver("11B Leave Status", leave.employee_email, T.leaveStatusTemplate({ leave, updatedByName }));
    }
    const datesChanged = !before
        || T.formatDate(before.start_date) !== T.formatDate(leave.start_date)
        || T.formatDate(before.end_date) !== T.formatDate(leave.end_date)
        || Number(before.user_id) !== Number(leave.user_id);
    if (statusChanged || datesChanged) {
        await sendLeaveConflictMails(leave);
    }
});

// ===================== 7. EDITING (App Mail File 3.0) =====================

const EVENT_DATES_SQL = `(SELECT STRING_AGG(DISTINCT TO_CHAR(sd.tentative_date, 'DD Mon YYYY'), ', ')
                          FROM det_event_schedule sd
                          WHERE sd.event_id = e.event_id AND sd.status = TRUE)`;

const loadEditingAssignment = async (assignmentId) => {
    const { rows } = await query(
        `SELECT a.event_editing_assignment_id, a.event_id, a.team_lead_id, a.total_photos, a.total_videos, a.assignment_status,
                a.start_date, a.start_time, a.end_date, a.end_time, a.assigned_by,
                e.event_name, e.created_by, ${EVENT_DATES_SQL} AS event_dates,
                TRIM(CONCAT_WS(' ', tl.first_name, tl.middle_name, tl.last_name)) AS team_lead_name, tl.email AS team_lead_email
         FROM hdr_event_editing_assignment a
         JOIN hdr_event e ON e.event_id = a.event_id
         LEFT JOIN user_details tl ON tl.id = a.team_lead_id
         WHERE a.event_editing_assignment_id = $1`,
        [assignmentId]
    );
    return rows[0] || null;
};

const loadEditingTasks = async (taskIds) => {
    if (!taskIds.length) return [];
    const { rows } = await query(
        `SELECT t.event_editing_task_id, t.event_editing_assignment_id, t.task_name, t.editor_id, t.photos_count, t.videos_count,
                t.priority, t.task_status, t.weekly_deadline, t.deadline_time, t.remarks,
                TRIM(CONCAT_WS(' ', ed.first_name, ed.middle_name, ed.last_name)) AS editor_name, ed.email AS editor_email
         FROM det_event_editing_task t
         LEFT JOIN user_details ed ON ed.id = t.editor_id
         WHERE t.event_editing_task_id = ANY($1::bigint[])
         ORDER BY t.event_editing_task_id`,
        [taskIds]
    );
    return rows;
};

const teamLeadOf = (assignment) => (assignment?.team_lead_email ? [{ name: assignment.team_lead_name, email: assignment.team_lead_email }] : []);

// Administrator = Admin-role users + the user who created the editing assignment
const editingAdminRecipients = async (assignment) => R.uniqueRecipients(
    await R.getAdminRecipients(),
    assignment?.assigned_by ? await R.getUsersByIds([assignment.assigned_by]) : []
);

// 7.1 createEditingAssignment -> Team Lead
export const notifyEditingAssignmentCreated = ({ assignmentId, actorId }) => dispatch("editing assignment created", async () => {
    const assignment = await loadEditingAssignment(assignmentId);
    if (!assignment) return;
    const assignedByName = await R.getUserName(actorId || assignment.assigned_by, "Administrator");
    await sendToEach("7.1 Editing Task Created", teamLeadOf(assignment), () => T.editingTaskCreatedTemplate({ assignment, assignedByName }));
});

// 7.2 createEditingTasks -> each editor (one mail per editor listing all of their new tasks)
export const notifyEditingTasksAssigned = ({ assignmentId, taskIds }) => dispatch("editing tasks assigned", async () => {
    const assignment = await loadEditingAssignment(assignmentId);
    if (!assignment) return;
    const tasks = (await loadEditingTasks(taskIds)).filter((task) => task.editor_email);
    const byEditor = new Map();
    for (const task of tasks) {
        const key = String(task.editor_email).trim().toLowerCase();
        if (!byEditor.has(key)) byEditor.set(key, []);
        byEditor.get(key).push(task);
    }
    for (const editorTasks of byEditor.values()) {
        const editor = { name: editorTasks[0].editor_name, email: editorTasks[0].editor_email };
        await sendToEach("7.2 Task Assigned to Editor", [editor], () => T.editingTaskAssignedTemplate({ assignment, tasks: editorTasks }));
    }
});

// 7.5 Sent once every editing assignment of the event is Completed
const sendEditingCompletedIfDone = async (eventId) => {
    const { rows: [summary] } = await query(
        `SELECT e.event_id, e.event_name, e.created_by, ${EVENT_DATES_SQL} AS event_dates,
                COUNT(DISTINCT a.event_editing_assignment_id)::int AS assignments,
                COUNT(DISTINCT a.event_editing_assignment_id) FILTER (WHERE a.assignment_status != 'Completed')::int AS open_assignments,
                COUNT(DISTINCT t.event_editing_task_id)::int AS total_tasks,
                COUNT(DISTINCT t.event_editing_task_id) FILTER (WHERE t.task_status = 'Completed')::int AS completed_tasks,
                STRING_AGG(DISTINCT TRIM(CONCAT_WS(' ', tl.first_name, tl.last_name)), ', ') AS team_lead_names,
                STRING_AGG(DISTINCT TRIM(CONCAT_WS(' ', ed.first_name, ed.last_name)), ', ') AS editor_names
         FROM hdr_event e
         JOIN hdr_event_editing_assignment a ON a.event_id = e.event_id
         LEFT JOIN user_details tl ON tl.id = a.team_lead_id
         LEFT JOIN det_event_editing_task t ON t.event_editing_assignment_id = a.event_editing_assignment_id
         LEFT JOIN user_details ed ON ed.id = t.editor_id
         WHERE e.event_id = $1
         GROUP BY e.event_id`,
        [eventId]
    );
    if (!summary || !summary.assignments || summary.open_assignments) return;
    summary.completed_by = summary.editor_names || "Editing Team";
    const { rows: assignedBy } = await query(
        `SELECT DISTINCT assigned_by FROM hdr_event_editing_assignment WHERE event_id = $1 AND assigned_by IS NOT NULL`,
        [eventId]
    );
    const recipients = R.uniqueRecipients(
        await R.getAdminRecipients(),
        await R.getUsersByIds(assignedBy.map((row) => row.assigned_by)),
        await R.getEventCoordinatorRecipients({ created_by: summary.created_by })
    );
    await sendToEach("7.5 All Editing Tasks Completed", recipients, () => T.editingCompletedTemplate({ summary }));
};

// 7.3 (+7.5) updateEditingTaskStatus -> Administrator + Team Lead
export const notifyEditingTaskStatusUpdated = ({ taskId, previousStatus, actorId, assignmentJustCompleted }) => dispatch("editing task status", async () => {
    const [task] = await loadEditingTasks([taskId]);
    if (!task) return;
    const assignment = await loadEditingAssignment(task.event_editing_assignment_id);
    if (!assignment) return;
    if (String(previousStatus || "").toLowerCase() !== String(task.task_status || "").toLowerCase()) {
        const updatedByName = await R.getUserName(actorId, task.editor_name || "Editor");
        const recipients = R.uniqueRecipients(await editingAdminRecipients(assignment), teamLeadOf(assignment));
        await sendToEach("7.3 Editing Task Status Updated", recipients, () => T.editingTaskStatusTemplate({ assignment, task, previousStatus, updatedByName }));
    }
    if (assignmentJustCompleted) await sendEditingCompletedIfDone(assignment.event_id);
});

// 7.5 completeEditingAssignment (manual "complete" by the Team Lead / Admin)
export const notifyEditingAssignmentCompleted = ({ eventId }) => dispatch("editing assignment completed", async () => {
    await sendEditingCompletedIfDone(eventId);
});

// 7.4 Scheduler: editing tasks past their deadline and not completed -> Editor + Team Lead (daily)
export const sendEditingOverdueReminders = async () => {
    if (!canSend()) return 0;
    const { rows } = await query(
        `SELECT t.event_editing_task_id, t.task_name, t.photos_count, t.videos_count, t.task_status, t.weekly_deadline, t.deadline_time,
                (CURRENT_DATE - t.weekly_deadline)::int AS overdue_days,
                e.event_name, ${EVENT_DATES_SQL} AS event_dates,
                TRIM(CONCAT_WS(' ', ed.first_name, ed.middle_name, ed.last_name)) AS editor_name, ed.email AS editor_email,
                TRIM(CONCAT_WS(' ', tl.first_name, tl.middle_name, tl.last_name)) AS team_lead_name, tl.email AS team_lead_email
         FROM det_event_editing_task t
         JOIN hdr_event_editing_assignment a ON a.event_editing_assignment_id = t.event_editing_assignment_id
         JOIN hdr_event e ON e.event_id = a.event_id AND e.status = TRUE
         LEFT JOIN user_details ed ON ed.id = t.editor_id
         LEFT JOIN user_details tl ON tl.id = a.team_lead_id
         WHERE t.task_status NOT IN ('Completed', 'Rejected')
           AND t.weekly_deadline IS NOT NULL AND t.weekly_deadline < CURRENT_DATE
         ORDER BY t.weekly_deadline, t.event_editing_task_id`
    );
    for (const task of rows) {
        const recipients = R.uniqueRecipients(
            task.editor_email ? [{ name: task.editor_name, email: task.editor_email }] : [],
            task.team_lead_email ? [{ name: task.team_lead_name, email: task.team_lead_email }] : []
        );
        await sendToEach("7.4 Editing Task Overdue", recipients, () => T.editingTaskOverdueTemplate({ task }));
    }
    return rows.length;
};

// ===================== 12. CUSTOMERS (App Mail File 3.0, all "Optional") =====================

const CUSTOMER_SQL = `SELECT customer_id, customer_name, phone_number, email, dob, anniversary, created_at FROM mst_customer`;

// Stored as 919876543210 -> shown as +919876543210
const displayPhone = (value) => {
    const digits = String(value ?? "").replace(/\D/g, "");
    return digits.length > 10 ? `+${digits}` : (digits || null);
};

// 12.1 createCustomer / bulkUploadCustomers / enquiry converted with a new customer -> the customer
export const notifyCustomersCreated = ({ customerIds = [] }) => dispatch("customer created", async () => {
    if (!getNotificationConfig().customerWelcomeEnabled) return;
    const ids = customerIds.filter(Boolean);
    if (!ids.length) return;
    const { rows } = await query(`${CUSTOMER_SQL} WHERE customer_id = ANY($1::bigint[]) AND status = TRUE`, [ids]);
    for (const customer of rows) {
        await sendToCustomer("12.1 New Customer Welcome", customer.email, T.customerWelcomeTemplate({ customer: { ...customer, phone_number: displayPhone(customer.phone_number) } }));
    }
});

// "MM-DD" keys for today in MAIL_TIMEZONE; on 28 Feb of a non-leap year 29 Feb birthdays are included too.
const todayMonthDayKeys = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: getNotificationConfig().timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(new Date()).map((part) => [part.type, part.value]));
    const key = `${parts.month}-${parts.day}`;
    const year = Number(parts.year);
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return key === "02-28" && !leap ? [key, "02-29"] : [key];
};

// 12.2 / 12.3 Scheduler: birthday and anniversary greetings (daily)
export const sendCustomerGreetings = async () => {
    if (!canSend()) return 0;
    const config = getNotificationConfig();
    if (!config.customerEmailsEnabled) return 0;
    const keys = todayMonthDayKeys();
    let count = 0;
    const jobs = [
        { enabled: config.customerBirthdayEnabled, column: "dob", label: "12.2 Customer Birthday", template: T.customerBirthdayTemplate },
        { enabled: config.customerAnniversaryEnabled, column: "anniversary", label: "12.3 Customer Anniversary", template: T.customerAnniversaryTemplate }
    ];
    for (const job of jobs) {
        if (!job.enabled) continue;
        const { rows } = await query(
            `${CUSTOMER_SQL}
             WHERE status = TRUE AND email IS NOT NULL AND ${job.column} IS NOT NULL
               AND TO_CHAR(${job.column}, 'MM-DD') = ANY($1::text[])
             ORDER BY customer_id`,
            [keys]
        );
        for (const customer of rows) {
            await deliver(job.label, customer.email, job.template({ customer }));
        }
        count += rows.length;
    }
    return count;
};

