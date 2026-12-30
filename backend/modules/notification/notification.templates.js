// Email templates from "E-mail Template For App", "Email Template For App (2)" and "App Mail File 3.0".
// Every function returns { subject, html, text }.
//
// The HTML uses tables and inline styles only, so it renders the same in Gmail, Outlook,
// Apple Mail and on phones (email apps ignore <style> blocks and modern CSS layout).
import { getNotificationConfig } from "./notification.config.js";

const tz = () => getNotificationConfig().timeZone;

export const escapeHtml = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const isEmpty = (value) => value === undefined || value === null || String(value).trim() === "";
export const show = (value) => (isEmpty(value) ? "-" : String(value));

const toDate = (value) => {
    if (isEmpty(value)) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value) => {
    const date = toDate(value);
    if (!date) return "-";
    return date.toLocaleDateString("en-IN", { timeZone: tz(), day: "2-digit", month: "short", year: "numeric" });
};

export const formatDateTime = (value) => {
    const date = toDate(value);
    if (!date) return "-";
    return date.toLocaleString("en-IN", { timeZone: tz(), day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true })
        .replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
};

// "14:30:00" -> "02:30 PM"
export const formatTime = (value) => {
    if (isEmpty(value)) return "-";
    const match = String(value).match(/^(\d{1,2}):(\d{2})/);
    if (!match) return String(value);
    const hours = Number(match[1]);
    const suffix = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 || 12;
    return `${String(hour12).padStart(2, "0")}:${match[2]} ${suffix}`;
};

export const formatTimeRange = (start, end) => {
    if (isEmpty(start) && isEmpty(end)) return "-";
    if (isEmpty(end)) return formatTime(start);
    if (isEmpty(start)) return formatTime(end);
    return `${formatTime(start)} – ${formatTime(end)}`;
};

export const now = () => formatDateTime(new Date());

// =====================================================================
// LAYOUT
// The wording of every email below is copied word for word from the two template documents.
// Only the visual layout (colours, table, boxes, button) is added here.
// =====================================================================

// Colours match the frontend theme: app purple #5d01a0 (sidebar gradient #260040 -> #5d01a0)
// and the gold of the Rajpal Productions logo.
const C = {
    page: "#f4f0f8",
    card: "#ffffff",
    navy: "#5d01a0",      // primary purple (name kept so the rest of the layout code is unchanged)
    navyDark: "#260040",  // dark purple, start of the header gradient
    gold: "#e8c048",      // logo gold
    ink: "#1f2937",
    text: "#374151",
    muted: "#6b7280",
    line: "#ebe3f3",
    label: "#faf6fd",
    infoBg: "#f4eafd",
    warnBg: "#fff7ed",
    warnLine: "#d97706",
    okBg: "#ecfdf5",
    okLine: "#059669"
};
const FONT = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

const TONES = {
    info: { bg: C.infoBg, line: C.navy },
    warning: { bg: C.warnBg, line: C.warnLine },
    success: { bg: C.okBg, line: C.okLine }
};

// "**text**" inside a sentence is shown in bold (same bold words as in the documents).
const rich = (value) => escapeHtml(value).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${C.ink};">$1</strong>`);
const plain = (value) => String(value ?? "").replace(/\*\*(.+?)\*\*/g, "$1");

const sectionTitle = (title) => `<p style="margin:24px 0 10px;${FONT}font-size:15px;font-weight:700;color:${C.navy};">${escapeHtml(title)}</p>`;

// Blocks:
//  { type: "p", text }                                    paragraph
//  { type: "details", title, rows: [[label, value, opts]] }  opts: { highlight, link }
//  { type: "list", title, items: [] }                     bullet list
//  { type: "callout", title, texts: [], tone }            highlighted box ("Action Required:" etc.)
//  { type: "button", label, url }                         button + the link itself
const blockHtml = (block) => {
    if (!block) return "";
    if (block.type === "p") {
        return `<p style="margin:0 0 16px;${FONT}font-size:15px;line-height:1.65;color:${C.text};">${rich(block.text)}</p>`;
    }
    if (block.type === "details") {
        const rows = block.rows.filter(Boolean);
        return `
        ${block.title ? sectionTitle(block.title) : ""}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border:1px solid ${C.line};margin:0 0 20px;">
            ${rows.map(([label, value, opts = {}], index) => {
                const border = index ? `border-top:1px solid ${C.line};` : "";
                let cell = escapeHtml(show(value));
                if (opts.highlight && !isEmpty(value)) cell = `<span style="display:inline-block;padding:2px 10px;border-radius:12px;background:${C.navy};color:#ffffff;font-size:13px;font-weight:700;">${cell}</span>`;
                if (opts.link && !isEmpty(value)) cell = `<a href="${escapeHtml(value)}" target="_blank" style="color:${C.navy};font-weight:600;word-break:break-all;">${cell}</a>`;
                return `
            <tr>
                <td width="38%" valign="top" style="padding:10px 14px;background:${C.label};${border}${FONT}font-size:13px;font-weight:700;color:${C.ink};">${escapeHtml(label)}</td>
                <td valign="top" style="padding:10px 14px;${border}${FONT}font-size:14px;color:${C.ink};">${cell}</td>
            </tr>`;
            }).join("")}
        </table>`;
    }
    if (block.type === "heading") return sectionTitle(block.text);
    if (block.type === "list") {
        if (!block.items?.length) return "";
        return `
        ${block.title ? sectionTitle(block.title) : ""}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 20px;">
            ${block.items.map((item) => `
            <tr>
                <td width="18" valign="top" style="padding:6px 0;${FONT}font-size:14px;color:${C.gold};">&#9679;</td>
                <td valign="top" style="padding:6px 0;${FONT}font-size:14px;line-height:1.55;color:${C.ink};">${escapeHtml(item)}</td>
            </tr>`).join("")}
        </table>`;
    }
    if (block.type === "callout") {
        const tone = TONES[block.tone] || TONES.info;
        const texts = block.texts.filter(Boolean);
        return `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:4px 0 20px;">
            <tr><td style="background:${tone.bg};border-left:4px solid ${tone.line};padding:14px 16px;">
                ${block.title ? `<p style="margin:0 0 6px;${FONT}font-size:14px;font-weight:700;color:${C.ink};">${escapeHtml(block.title)}</p>` : ""}
                ${texts.map((text, i) => `<p style="margin:${i ? "8px" : "0"} 0 0;${FONT}font-size:14px;line-height:1.6;color:${C.text};">${rich(text)}</p>`).join("")}
            </td></tr>
        </table>`;
    }
    if (block.type === "button") {
        if (isEmpty(block.url)) {
            return `${sectionTitle(`${block.label}:`)}<p style="margin:0 0 20px;${FONT}font-size:14px;color:${C.ink};">-</p>`;
        }
        return `
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 8px;">
            <tr><td align="center" bgcolor="${C.navy}" style="border-radius:6px;">
                <a href="${escapeHtml(block.url)}" target="_blank" style="display:inline-block;padding:12px 26px;${FONT}font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(block.label)}</a>
            </td></tr>
        </table>
        <p style="margin:0 0 20px;${FONT}font-size:12px;line-height:1.5;"><a href="${escapeHtml(block.url)}" target="_blank" style="color:${C.navy};word-break:break-all;">${escapeHtml(block.url)}</a></p>`;
    }
    return "";
};

const blockText = (block) => {
    if (!block) return [];
    if (block.type === "p") return [plain(block.text), ""];
    if (block.type === "heading") return [block.text, ""];
    if (block.type === "details") {
        const rows = block.rows.filter(Boolean);
        return [...(block.title ? [block.title] : []), ...rows.map(([label, value]) => `- ${label}: ${show(value)}`), ""];
    }
    if (block.type === "list") return block.items?.length ? [...(block.title ? [block.title] : []), ...block.items.map((item) => `- ${item}`), ""] : [];
    if (block.type === "callout") return [...(block.title ? [block.title] : []), ...block.texts.filter(Boolean).map(plain), ""];
    if (block.type === "button") return [`${block.label}:`, show(block.url), ""];
    return [];
};

const render = ({ subject, greeting, blocks = [], signature = ["Rajpal Productions"], closing = "Regards," }) => {
    const preheader = plain(blocks.find((block) => block?.type === "p")?.text || subject);

    const html = `
<div style="margin:0;padding:0;background:${C.page};">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};border-collapse:collapse;">
<tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;background:${C.card};border:1px solid ${C.line};">
        <tr><td bgcolor="${C.navy}" style="background:${C.navy};background-image:linear-gradient(135deg, ${C.navyDark}, ${C.navy});padding:26px 32px;">
            <p style="margin:0;${FONT}font-size:19px;font-weight:700;letter-spacing:4px;color:${C.gold};">RAJPAL PRODUCTIONS</p>
        </td></tr>
        <tr><td style="height:4px;background:${C.gold};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:30px 32px 32px;">
            <p style="margin:0 0 16px;${FONT}font-size:15px;line-height:1.65;color:${C.ink};">Dear ${escapeHtml(greeting)},</p>
            ${blocks.map(blockHtml).join("\n")}
            <p style="margin:24px 0 0;${FONT}font-size:15px;line-height:1.65;color:${C.ink};">${escapeHtml(closing)}<br><strong style="color:${C.navy};">${escapeHtml(signature[0])}</strong>${signature.slice(1).map((line) => `<br><span style="color:${C.muted};font-size:14px;">${escapeHtml(line)}</span>`).join("")}</p>
        </td></tr>
        <tr><td style="height:4px;background:${C.gold};font-size:0;line-height:0;">&nbsp;</td></tr>
    </table>
</td></tr>
</table>
</div>`;

    const text = [
        `Dear ${greeting},`,
        "",
        ...blocks.flatMap(blockText),
        closing,
        ...signature
    ].join("\n");

    return { subject, html, text };
};

const p = (text) => ({ type: "p", text });
const details = (title, rows) => ({ type: "details", title, rows });
const list = (title, items) => ({ type: "list", title, items });
const callout = (title, texts, tone = "info") => ({ type: "callout", title, texts: Array.isArray(texts) ? texts : [texts], tone });
const button = (label, url) => ({ type: "button", label, url });
const hl = { highlight: true };

const RP = ["Rajpal Productions"];
const SALES_SIGNATURE = ["Rajpal Productions", "Sales & Enquiry Management Team"];
const CUSTOMER_SIGNATURE = ["Rajpal Productions", "Photography & Filmmaking Team"];
const ADMIN_SIGNATURE = ["Rajpal Productions", "Admin & Operations Team"];
// App Mail File 3.0
const RP_CONNECTS_SIGNATURE = ["Rajpal Productions", "RP Connects – Internal Management System"];
const customerGreetingSignature = () => {
    const website = getNotificationConfig().websiteUrl;
    return ["Team Rajpal Productions", "Photography & Cinematography", ...(website ? [`Website: ${website}`] : [])];
};
const loginUrl = () => getNotificationConfig().appLoginUrl;
const nameOr = (value, fallback) => (isEmpty(value) ? fallback : value);

// =====================================================================
// CUSTOMER-FRIENDLY STATUSES
// =====================================================================

export const customerEnquiryStatus = (status) => ({
    "New": "Received",
    "Contacted": "Contacted by our team",
    "In Discussion": "In discussion",
    "Quotation Sent": "Quotation shared",
    "Negotiation": "In discussion",
    "Confirmed": "Confirmed",
    "Completed": "Completed",
    "Closed": "Closed",
    "Rejected": "Closed"
}[status] || show(status));

export const customerEventStatus = (status) => ({
    "In Progress": "Planning in progress",
    "Upcoming": "Upcoming",
    "Confirmed": "Confirmed",
    "Completed": "Completed",
    "Closed": "Completed and closed",
    "Cancelled": "Cancelled"
}[status] || show(status));

const enquiryRows = (e) => [
    ["Client Name", e.customer_name],
    ["Contact Number", e.phone_number],
    ["Email ID", e.email],
    ["Event Type", e.event_type],
    ["Event Date", e.event_dates],
    ["Venue", e.venues]
];

// =====================================================================
// 1. ENQUIRY MANAGEMENT
// =====================================================================

// 1A. New Enquiry Created -> Assigned User / Sales-Ops Team / Department Head
export const enquiryCreatedTemplate = ({ recipientName, enquiry }) => render({
    subject: "New Enquiry Received – Rajpal Productions",
    greeting: nameOr(recipientName, "Sales Team Member"),
    signature: RP,
    blocks: [
        p("A new enquiry has been submitted through the Rajpal Productions App and has been assigned to you for follow-up."),
        details("Enquiry Details:", [
            ...enquiryRows(enquiry),
            ["Enquiry Source", enquiry.source],
            ["Enquiry Date", formatDateTime(enquiry.created_at)]
        ]),
        p("Please review the enquiry and connect with the client at the earliest."),
        p("You can view and update the enquiry details from the **Rajpal Productions App**.")
    ]
});

// 1B. Enquiry Assigned to a User -> Assigned User
export const enquiryAssignedTemplate = ({ recipientName, enquiry, assignedByName }) => render({
    subject: "An enquiry has been re-assigned to you for further follow-up.– Rajpal Productions",
    greeting: nameOr(recipientName, "Assigned User"),
    signature: RP,
    blocks: [
        p("A new enquiry has been re-assigned to you through the **Rajpal Productions App** for follow-up."),
        details("Enquiry Details:", [
            ...enquiryRows(enquiry),
            ["Enquiry Source", enquiry.source],
            ["Assigned By", assignedByName],
            ["Assigned Date", now()]
        ]),
        p("Please review the enquiry details and connect with the client at the earliest. Kindly update the enquiry status and follow-up details in the app after contacting the client."),
        callout("Please Note:", "This enquiry has been assigned to you for further action.")
    ]
});

// 1C. Follow-up Reminder Due -> Assigned User
export const followupReminderTemplate = ({ recipientName, enquiry, followup }) => render({
    subject: "Follow-up Reminder Due – Rajpal Productions",
    greeting: nameOr(recipientName, "Assigned User"),
    signature: SALES_SIGNATURE,
    blocks: [
        p("This is a reminder that the scheduled follow-up for the below enquiry is now due."),
        details("Enquiry Details:", [
            ...enquiryRows(enquiry),
            ["Follow-up Date & Time", formatDateTime(followup.followup_datetime), hl],
            ["Previous Notes", followup.notes]
        ]),
        callout(null, "Please contact the client and update the follow-up status and relevant notes in the **Rajpal Productions App**.", "warning")
    ]
});

// 1D-a. Enquiry Status Changed -> Assigned User
export const enquiryStatusInternalTemplate = ({ recipientName, enquiry, previousStatus, newStatus, updatedByName, remarks }) => render({
    subject: `Enquiry Status Updated – ${show(enquiry.customer_name)}`,
    greeting: nameOr(recipientName, "Assigned User"),
    signature: SALES_SIGNATURE,
    blocks: [
        p("The status of the following enquiry has been updated in the **Rajpal Productions App**."),
        details("Enquiry Details:", [
            ...enquiryRows(enquiry),
            ["Previous Status", previousStatus],
            ["New Status", newStatus, hl],
            ["Updated By", updatedByName],
            ["Updated On", now()],
            isEmpty(remarks) ? null : ["Remarks", remarks]
        ]),
        p("Please review the updated enquiry and take the necessary action, if required.")
    ]
});

// 1D-b. Enquiry Status Changed -> Client
export const enquiryStatusCustomerTemplate = ({ enquiry, newStatus }) => render({
    subject: "Your Enquiry Status Has Been Updated – Rajpal Productions",
    greeting: nameOr(enquiry.customer_name, "Client"),
    signature: CUSTOMER_SIGNATURE,
    blocks: [
        p("Thank you for connecting with **Rajpal Productions**."),
        p("We would like to inform you that the status of your enquiry has been updated."),
        details("Enquiry Details:", [
            ["Event Type", enquiry.event_type],
            ["Event Date", enquiry.event_dates],
            ["Venue", enquiry.venues],
            ["Current Status", customerEnquiryStatus(newStatus), hl]
        ]),
        p("Our team will get in touch with you regarding the next steps, if applicable."),
        p("For any questions or additional information, please feel free to contact us.")
    ]
});

// 1E-a. Enquiry Converted to Event -> Operations Team / Event Coordinator
export const enquiryConvertedInternalTemplate = ({ recipientName, event, confirmedByName }) => render({
    subject: `New Event Created from Confirmed Enquiry – ${show(event.customer_name)}`,
    greeting: nameOr(recipientName, "Event Coordinator"),
    signature: RP,
    blocks: [
        p("The following enquiry has been **confirmed** and has been automatically converted into an **Event** in the Rajpal Productions App."),
        p("Please review the event details and proceed with the required operational planning and coordination."),
        details("Event Details:", [
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Event Time", event.event_times],
            ["Venue", event.venues],
            ["Deliverables", event.deliverables],
            ["Event ID", event.event_id],
            ["Assigned Coordinator", event.coordinator_name],
            ["Confirmed By", confirmedByName],
            ["Confirmation Date", now()]
        ]),
        callout("Action Required:", "Please review the event, coordinate with the concerned teams, and complete the necessary planning and assignments through the **Rajpal Productions App**.")
    ]
});

// 1E-b. Enquiry Converted to Event -> Client
export const enquiryConvertedCustomerTemplate = ({ event }) => render({
    subject: "Your Event is Confirmed – Rajpal Productions",
    greeting: nameOr(event.customer_name, "Client"),
    signature: CUSTOMER_SIGNATURE,
    blocks: [
        p("Thank you for choosing **Rajpal Productions**."),
        p("We are pleased to confirm your booking. Your enquiry has been successfully converted into an event in our system."),
        details("Event Details:", [
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Event Time", event.event_times],
            ["Venue", event.venues],
            ["Event ID", event.event_id]
        ]),
        p("Our team will coordinate with you regarding the next steps and any additional requirements before the event."),
        p("We look forward to being a part of your special occasion.")
    ]
});

// =====================================================================
// 2. EVENT MANAGEMENT
// =====================================================================

// 2A. New Event Created -> Event Coordinator / Operations Team
export const eventCreatedTemplate = ({ recipientName, event, createdByName, source }) => render({
    subject: `New Event Created – Action Required | ${show(event.event_name)}`,
    greeting: nameOr(recipientName, "Operations Team"),
    signature: RP,
    blocks: [
        p("A new event has been created in the **Rajpal Productions App** and is now ready for operational planning and coordination."),
        details("Event Details:", [
            ["Event ID", event.event_id],
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Event Time", event.event_times],
            ["Venue", event.venues],
            ["Deliverables", event.deliverables],
            ["Created By", createdByName],
            ["Created On", formatDateTime(event.created_at)],
            ["Source", source]
        ]),
        callout("Action Required:", [
            "Please review the event details and proceed with the required planning, team coordination, equipment allocation, and other operational activities through the **Rajpal Productions App**.",
            "Kindly ensure that all necessary event details and assignments are updated in the app."
        ])
    ]
});

// 2B-a. Event Details Updated -> Assigned Team / Operations
export const eventUpdatedInternalTemplate = ({ recipientName, event, changes, updatedByName }) => render({
    subject: `Event Details Updated – ${show(event.event_name)}`,
    greeting: nameOr(recipientName, "Event Coordinator"),
    signature: RP,
    blocks: [
        p("Please note that the details of the following event have been updated in the **Rajpal Productions App**."),
        details("Event Details:", [
            ["Event ID", event.event_id],
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Event Time", event.event_times],
            ["Venue", event.venues],
            ["Updated By", updatedByName],
            ["Updated On", now()]
        ]),
        list("Changes Made:", changes.map((change) => (/^(.*\s)?(Date|Time|Venue): /.test(change) ? change : `Schedule / Other Changes: ${change}`))),
        callout("Action Required:", "Please review the updated details and make the necessary changes to the team schedule, equipment allocation, assignments, and other operational arrangements.", "warning")
    ]
});

// 2B-b. Event Details Updated -> Client (only for customer-facing changes)
export const eventUpdatedCustomerTemplate = ({ event, changes }) => render({
    subject: "Your Event Details Have Been Updated – Rajpal Productions",
    greeting: nameOr(event.customer_name, "Client"),
    signature: CUSTOMER_SIGNATURE,
    blocks: [
        p("We would like to inform you that the details of your upcoming event have been updated in our system."),
        details("Updated Event Details:", [
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Event Time", event.event_times],
            ["Venue", event.venues]
        ]),
        list("Updated Information:", changes),
        p("Our team has updated the event details accordingly and will coordinate with you regarding any further requirements."),
        p("If you have any questions or would like to make any additional changes, please feel free to contact us.")
    ]
});

// 2C-a. Event Status Changed -> Event Coordinator
export const eventStatusInternalTemplate = ({ recipientName, event, previousStatus, newStatus, updatedByName }) => render({
    subject: `Event Status Updated – ${show(event.event_name)}`,
    greeting: nameOr(recipientName, "Event Coordinator"),
    signature: RP,
    blocks: [
        p("The status of the following event has been updated in the **Rajpal Productions App**."),
        details("Event Details:", [
            ["Event ID", event.event_id],
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Venue", event.venues],
            ["Previous Status", previousStatus],
            ["New Status", newStatus, hl],
            ["Updated By", updatedByName],
            ["Updated On", now()]
        ]),
        p("Please review the updated status and proceed with the required operational activities for the current stage of the event.")
    ]
});

// 2C-b. Event Status Changed -> Client
export const eventStatusCustomerTemplate = ({ event, newStatus }) => render({
    subject: "Your Event Status Has Been Updated – Rajpal Productions",
    greeting: nameOr(event.customer_name, "Client"),
    signature: CUSTOMER_SIGNATURE,
    blocks: [
        p("We would like to inform you that the status of your event with **Rajpal Productions** has been updated."),
        details("Event Details:", [
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Venue", event.venues],
            ["Current Status", customerEventStatus(newStatus), hl]
        ]),
        p("Our team is coordinating the next steps according to your event schedule."),
        p("Thank you for choosing **Rajpal Productions**. We look forward to providing you with our photography and filmmaking services.")
    ]
});

// 2D. Deliverable Sent to Client -> Client
export const deliverableSentTemplate = ({ event, deliverable, link }) => render({
    subject: "Your Deliverables Are Ready – Rajpal Productions",
    greeting: nameOr(event.customer_name, "Client"),
    closing: "Warm regards,",
    signature: CUSTOMER_SIGNATURE,
    blocks: [
        p(`We are pleased to inform you that your **${show(deliverable.deliverable_name || deliverable.deliverable_category)}** has been completed and sent to you by the Rajpal Productions team.`),
        details("Event Details:", [
            ["Event", event.event_name],
            ["Event Type", event.event_type],
            ["Event Date", event.event_dates],
            ["Deliverable", [deliverable.deliverable_name, deliverable.deliverable_category].filter(Boolean).join(" / ")],
            ["Sent on", formatDate(deliverable.sent_to_client_date)]
        ]),
        button("Access Your Deliverables", link),
        p("Please use the above link to access your deliverables. We recommend downloading and saving a copy for your records."),
        p("If you have any questions regarding the deliverables or face any difficulty accessing the link, please feel free to contact us."),
        p("Thank you for choosing **Rajpal Productions**. We hope you enjoy your photographs and films.")
    ]
});

// 2E. Deliverable Approved by Client -> Internal Team (Editing / Operations)
export const deliverableApprovedTemplate = ({ recipientName, event, deliverable }) => render({
    subject: `Deliverable Approved by Client – ${show(event.event_name)}`,
    greeting: nameOr(recipientName, "Team"),
    signature: RP,
    blocks: [
        p("The client has approved the following deliverable through the **Rajpal Productions App**."),
        details("Deliverable Details:", [
            ["Event ID", event.event_id],
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Type", event.event_type],
            ["Deliverable", [deliverable.deliverable_name, deliverable.deliverable_category].filter(Boolean).join(" / ")],
            ["Client Approval Date", formatDateTime(deliverable.client_approval_date)],
            ["Approved By", event.customer_name]
        ]),
        callout("Action Required:", [
            "The deliverable has been marked as **Approved by Client**. Please review the updated status in the app and proceed with the next applicable stage of the workflow.",
            "Kindly ensure that any required editing, finalisation, export, delivery, or archival activities are updated in the **Rajpal Productions App**."
        ], "success")
    ]
});

// =====================================================================
// 8. CALENDAR
// =====================================================================

// 8A. Upcoming Event Reminder
export const upcomingEventsTemplate = ({ enquiries = [], events = [] }) => render({
    subject: "Daily Reminder – Upcoming Enquiries & Events | RP Connects",
    greeting: "Team",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("This is your daily reminder regarding the upcoming enquiries and scheduled events recorded in the RP Connects application."),
        p("Please find below the upcoming enquiries and event schedule for your reference."),
        ...enquiries.map((enquiry, index) => details(enquiries.length === 1 ? "Upcoming Enquiry Details:" : `Upcoming Enquiry Details (${index + 1}/${enquiries.length}):`, [
            ["Customer Name", enquiry.customer_name],
            ["Enquiry Type", enquiry.event_type || enquiry.category],
            ["Enquiry Date", formatDate(enquiry.tentative_date)],
            ["Assigned To", enquiry.assigned_to_name],
            ["Follow-up Date", formatDateTime(enquiry.next_followup)]
        ])),
        ...events.map((event, index) => details(events.length === 1 ? "Upcoming Event Details:" : `Upcoming Event Details (${index + 1}/${events.length}):`, [
            ["Event Name", event.event_name],
            ["Client Name", event.customer_name],
            ["Event Date", formatDate(event.tentative_date)],
            ["Event Venue", [event.venue, event.city].filter(Boolean).join(", ")],
            ["Event Type", event.event_type],
            ["Assigned Team", event.team_details]
        ])),
        p("You are requested to review the upcoming schedule, check the respective responsibilities, and ensure that all necessary preparations and follow-ups are completed on time."),
        p("Please log in to the RP Connects application for complete details and updates."),
        p("Stay updated, plan ahead, and ensure smooth coordination.")
    ]
});

// =====================================================================
// 9. INVENTORY MANAGEMENT
// =====================================================================

const equipmentRows = (item) => [
    ["Equipment Name", item.equipment_name],
    ["Equipment ID / Asset ID", [item.equipment_id, item.barcode_value].filter(Boolean).join(" / ")],
    ["Category", item.category],
    ["Brand", item.brand],
    ["Model", item.model],
    ["Serial Number", item.serial_no]
];

// 9A. New Equipment Added -> Inventory Admin (bulk upload lists every item)
export const equipmentAddedTemplate = ({ recipientName, items, addedByName }) => render({
    subject: `New Equipment Added to Inventory – ${items.map((item) => show(item.equipment_name)).join(", ")}`,
    greeting: nameOr(recipientName, "Inventory Admin"),
    signature: RP,
    blocks: [
        p("A new equipment item has been added to the **Rajpal Productions Inventory** through the app."),
        ...items.map((item, index) => details(items.length === 1 ? "Equipment Details:" : `${index + 1}. ${show(item.equipment_name)}`, [
            ...equipmentRows(item),
            ["Quantity", item.total_quantity],
            ["Condition", item.condition],
            ["Purchase Date", item.purchase_date ? formatDate(item.purchase_date) : null],
            ["Purchase Value", item.purchase_value],
            ["Added By", addedByName],
            ["Added On", formatDateTime(item.created_at || new Date())],
            ["Storage / Location", item.storage_location]
        ])),
        callout("Action Required:", "Please review and verify the equipment details in the **Rajpal Productions App** and ensure that the inventory record is complete and accurate.")
    ]
});

// 9B. Equipment Marked Under Maintenance -> Inventory Admin
// NOTE: no API currently marks equipment as under maintenance; this template is ready for when one is added.
export const equipmentMaintenanceTemplate = ({ recipientName, item, previousStatus, reason, markedByName }) => render({
    subject: `Equipment Marked Under Maintenance – ${show(item.equipment_name)}`,
    greeting: nameOr(recipientName, "Inventory Admin"),
    signature: RP,
    blocks: [
        p("Please be informed that the following equipment has been marked as **Under Maintenance** in the **Rajpal Productions Inventory App**."),
        details("Equipment Details:", [
            ...equipmentRows(item),
            ["Current Status", "Under Maintenance", hl],
            ["Previous Status", previousStatus],
            ["Maintenance Reason", reason],
            ["Marked By", markedByName],
            ["Date & Time", now()]
        ]),
        callout("Action Required:", [
            "Please review the equipment record and arrange the required maintenance or servicing.",
            "The equipment should be considered **unavailable for allocation** until its maintenance is completed and its status is updated in the app."
        ], "warning")
    ]
});

// 9C. Equipment Overdue for Return -> Assigned User / Inventory Admin
export const equipmentOverdueTemplate = ({ recipientName, item }) => render({
    subject: `Equipment Overdue for Return – Action Required | ${show(item.equipment_name)}`,
    greeting: nameOr(recipientName, "Inventory Admin"),
    signature: RP,
    blocks: [
        p("This is to inform you that the following equipment has **not been returned by the expected return date and time** and is now marked as overdue in the **Rajpal Productions Inventory App**."),
        details("Equipment Details:", [
            ["Equipment Name", item.equipment_name],
            ["Equipment ID / Asset ID", [item.equipment_id, item.barcode_value].filter(Boolean).join(" / ")],
            ["Category", item.category],
            ["Event Name", item.event_name],
            ["Event ID", item.event_id],
            ["Client Name", item.customer_name],
            ["Assigned To", item.assigned_user_name],
            ["Issue / Allocation Date", formatDateTime(item.assigned_at)],
            ["Expected Return Date & Time", formatDate(item.expected_return_date)],
            ["Current Status", "Overdue", hl],
            ["Overdue Since", formatDate(item.overdue_since)],
            ["Overdue Duration", `${item.overdue_days} day(s)`]
        ]),
        callout("Action Required:", [
            "If the equipment has already been returned, please update the return details in the **Rajpal Productions App** immediately.",
            "If the equipment is still with the assigned user, please arrange for its return at the earliest and update the equipment status accordingly."
        ], "warning")
    ]
});

// =====================================================================
// 10. USER MANAGEMENT
// =====================================================================

const userLogin = (user) => [user.email, user.user_name].filter(Boolean).join(" / ");

// 10A. New User Account Created -> New User
export const userCreatedTemplate = ({ user, password }) => render({
    subject: "Your Rajpal Productions App Account Has Been Created",
    greeting: nameOr(user.full_name, user.user_name),
    signature: ADMIN_SIGNATURE,
    blocks: [
        p("Welcome to the **Rajpal Productions App**."),
        p("Your user account has been successfully created. You can now use the following credentials to log in to the app."),
        details("Login Details:", [
            ["Name", user.full_name],
            ["Email / Username", userLogin(user)],
            ["Temporary Password", password, hl],
            ["Role", user.role_name],
            ["Department", user.department_name],
            ["App / Login Link", loginUrl(), { link: true }]
        ]),
        callout("Important:", "For security purposes, please log in using the above credentials and change your temporary password after your first login. Please do not share your login credentials with anyone.", "warning"),
        p("If you face any issue while accessing your account, please contact the Rajpal Productions Admin Team.")
    ]
});

// 10B. User Details Updated -> Affected User
export const userUpdatedTemplate = ({ user, changes, updatedByName }) => render({
    subject: "Your User Details Have Been Updated – Rajpal Productions",
    greeting: nameOr(user.full_name, user.user_name),
    signature: RP,
    blocks: [
        p("This is to inform you that your user details have been updated in the **Rajpal Productions App**."),
        details("Updated Account Details:", [
            ["Name", user.full_name],
            ["Email / Username", userLogin(user)],
            ["Role", user.role_name],
            ["Department", user.department_name],
            ["Skillset", user.skillsets],
            changes?.length ? ["Other Updated Details", changes.join("; ")] : null,
            ["Updated By", updatedByName],
            ["Updated On", now()]
        ]),
        p("Please review your updated information the next time you log in to the **Rajpal Productions App**."),
        p("If any of the updated details appear incorrect or you have questions regarding the changes, please contact the Admin Team.")
    ]
});

// 10C. Password Reset -> User
export const passwordResetTemplate = ({ user, resetByName }) => render({
    subject: "Your Password Has Been Reset – Rajpal Productions",
    greeting: nameOr(user.full_name, user.user_name),
    signature: RP,
    blocks: [
        p("Your password for the **Rajpal Productions App** has been reset successfully as per your request."),
        details("Account Details:", [
            ["Name", user.full_name],
            ["Email / Username", userLogin(user)],
            ["Reset Date & Time", now()],
            ["Reset By", resetByName]
        ]),
        p("You can now access your account using the new password."),
        button("Login / Reset Password", loginUrl()),
        p("For security reasons, please do not share your password with anyone."),
        callout(null, "If you did not request or expect this password reset, please contact the **Rajpal Productions Admin Team** immediately.", "warning")
    ]
});

// =====================================================================
// 11. LEAVE MANAGEMENT
// =====================================================================

const leaveDays = (leave) => {
    const start = toDate(leave.start_date);
    const end = toDate(leave.end_date);
    if (!start || !end) return "-";
    return String(Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
};

// System statuses are Requested / Approved / Rejected; the document uses Approved / Pending / In Discussion.
const leaveStatusLabel = (status) => (status === "Requested" ? "Pending" : show(status));

// 11A. New Leave Request Submitted -> Reporting Manager / Approver
export const leaveRequestedTemplate = ({ recipientName, leave }) => render({
    subject: `New Leave Request Submitted – ${show(leave.employee_name)}`,
    greeting: nameOr(recipientName, "Approver"),
    signature: RP,
    blocks: [
        p(`A new leave request has been submitted by **${show(leave.employee_name)}** through the **Rajpal Productions App** and is awaiting your review.`),
        details("Leave Request Details:", [
            ["Employee Name", leave.employee_name],
            ["Department", leave.department_name],
            ["Leave Type", leave.leave_type],
            ["From Date", formatDate(leave.start_date)],
            ["To Date", formatDate(leave.end_date)],
            ["Number of Days", leaveDays(leave)],
            ["Reason", leave.reason],
            ["Submitted On", formatDateTime(leave.created_at)],
            ["Current Status", "Pending Approval", hl]
        ]),
        callout("Action Required:", "Please review the leave request and approve or reject it through the **Rajpal Productions App**."),
        button("Review Request", loginUrl())
    ]
});

// 11B. Leave Status Updated -> Employee
export const leaveStatusTemplate = ({ leave, updatedByName, remarks }) => {
    const nextStep = {
        Approved: { text: "Your leave has been approved. Please plan accordingly.", tone: "success" },
        Requested: { text: "Your leave request is still under review.", tone: "info" }
    }[leave.leave_status] || { text: "Your leave request requires further discussion with your Reporting Manager / Approver.", tone: "warning" };

    return render({
        subject: `Leave Request Status Updated – ${leaveStatusLabel(leave.leave_status)}`,
        greeting: show(leave.employee_name),
        signature: RP,
        blocks: [
            p("The status of your leave request has been updated in the **Rajpal Productions App**."),
            details("Leave Request Details:", [
                ["Leave Type", leave.leave_type],
                ["From Date", formatDate(leave.start_date)],
                ["To Date", formatDate(leave.end_date)],
                ["Number of Days", leaveDays(leave)],
                ["Reason", leave.reason],
                ["Current Status", leaveStatusLabel(leave.leave_status), hl],
                ["Updated By", updatedByName],
                ["Updated On", now()],
                isEmpty(remarks) ? null : ["Remarks", remarks]
            ]),
            callout("Next Step:", nextStep.text, nextStep.tone),
            p("You can view the latest leave request status and details in the **Rajpal Productions App**.")
        ]
    });
};

// 11C. Leave Conflicts with Assigned Event -> Event Coordinator
export const leaveConflictTemplate = ({ recipientName, conflict, leave }) => {
    const leaveStatus = leave.leave_status === "Approved" ? "Approved" : "Pending";
    const startDate = formatDate(leave.start_date);
    const endDate = formatDate(leave.end_date);
    return render({
        subject: `Leave & Event Assignment Conflict – Action Required | ${show(conflict.event_name)}`,
        greeting: nameOr(recipientName, "Event Coordinator"),
        signature: RP,
        blocks: [
            p("A scheduling conflict has been identified in the **Rajpal Productions App**."),
            p(`An employee who has **${leaveStatus} leave** is currently assigned to the following event on the same date.`),
            details("Event Details:", [
                ["Event ID", conflict.event_id],
                ["Event Name", conflict.event_name],
                ["Client Name", conflict.customer_name],
                ["Event Type", conflict.event_type],
                ["Event Date", formatDate(conflict.tentative_date), hl],
                ["Event Time", formatTimeRange(conflict.start_time, conflict.end_time)],
                ["Venue", [conflict.venue, conflict.city].filter(Boolean).join(", ")]
            ]),
            details("Employee Details:", [
                ["Employee Name", leave.employee_name],
                ["Department", leave.department_name],
                ["Assigned Role", [leave.role_name, conflict.team_name].filter(Boolean).join(" / ")],
                ["Leave Status", leaveStatus, hl],
                ["Leave Date", startDate === endDate ? startDate : `${startDate} - ${endDate}`],
                ["Leave Reason", leave.reason]
            ]),
            callout("Action Required:", [
                "Please review the employee's leave and event assignment and take the necessary action. If required, reassign the employee to another available team member and update the event allocation in the **Rajpal Productions App**.",
                "Please ensure the conflict is resolved before the event date."
            ], "warning")
        ]
    });
};

// =====================================================================
// TEAM ASSIGNMENT (sent from modules/event/event.mail.js)
// Same wording as the original team emails, in the common layout.
// =====================================================================

const teamRows = (team) => [
    ["Team Name", team.team_name],
    ["Event Name", team.event_name],
    ["Event Type", team.event_type],
    ["Occasion", team.occasion],
    ["Event Date", formatDate(team.tentative_date), hl],
    ["Shift", team.shift],
    ["Venue", team.venue],
    ["City", team.city],
    ["Schedule Start Time", formatTime(team.start_time)],
    ["Schedule End Time", formatTime(team.end_time)],
    ["Departure Time", formatTime(team.departure_time)],
    ["Event Time", formatTime(team.event_time)]
];

// Team member added to an event team -> that member
export const teamAssignmentTemplate = ({ user, team }) => render({
    subject: `Event Team Assignment – ${show(team.event_name)}`,
    greeting: nameOr(user.user_name, "Team Member"),
    signature: RP,
    blocks: [
        p("You have been added to an event team. Please review the event and team details below."),
        details("Team & Event Details:", [
            ...teamRows(team),
            ["Dress Code", team.dress_code]
        ]),
        callout(null, "Please coordinate with your team lead/admin for any final instructions.")
    ]
});

// Team member accepted / rejected the request -> user who assigned them
export const teamResponseTemplate = ({ assignment }) => {
    const userName = nameOr(assignment.user_name, "Team Member");
    const status = show(assignment.assignment_status);
    const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
    const rejected = String(assignment.assignment_status || "").toLowerCase() === "rejected";
    return render({
        subject: `Team Request ${statusLabel} – ${show(assignment.event_name)}`,
        greeting: nameOr(assignment.assigned_by_name, "Admin"),
        signature: RP,
        blocks: [
            p(`**${userName}** has replied to the team assignment request.`),
            details("Reply Details:", [
                ["Reply Status", statusLabel, hl],
                ["Team Member", userName],
                ...teamRows(assignment),
                rejected ? ["Rejection Reason", assignment.rejection_reason] : null,
                ["Responded At", formatDateTime(assignment.responded_at)]
            ])
        ]
    });
};

// =====================================================================
// 7. EDITING MANAGEMENT  (App Mail File 3.0)
// =====================================================================

// "2026-12-03" + "18:00:00" -> "03 Dec 2026, 06:00 PM"
const formatDeadline = (date, time) => {
    const day = formatDate(date);
    if (day === "-") return "-";
    return isEmpty(time) ? day : `${day}, ${formatTime(time)}`;
};

// "Photo & Video Editing (500 Photos, 20 Videos)"
export const editingWorkLabel = (photos, videos) => {
    const counts = [Number(photos) ? `${Number(photos)} Photos` : null, Number(videos) ? `${Number(videos)} Videos` : null].filter(Boolean);
    const kind = Number(photos) && Number(videos) ? "Photo & Video Editing" : Number(videos) ? "Video Editing" : Number(photos) ? "Photo Editing" : "Editing";
    return counts.length ? `${kind} (${counts.join(", ")})` : kind;
};

const taskLabel = (task) => (isEmpty(task.task_name) ? editingWorkLabel(task.photos_count, task.videos_count) : task.task_name);

// 7.1 Editing Task Created -> Team Lead assigned to the event
export const editingTaskCreatedTemplate = ({ assignment, assignedByName }) => render({
    subject: "New Editing Task Assigned – Action Required | RP Connects",
    greeting: "Team Lead",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("This is to inform you that a new editing task has been created by the administrator for an upcoming event in the RP Connects application."),
        p("You are requested to review the task details, coordinate with the assigned editing team, and ensure that the work is completed within the given timeline."),
        details("Editing Task Details:", [
            ["Event Name", assignment.event_name],
            ["Event Date", assignment.event_dates],
            ["Task Name", editingWorkLabel(assignment.total_photos, assignment.total_videos)],
            ["Assigned By", assignedByName],
            ["Assigned Team Lead", assignment.team_lead_name],
            ["Deadline", formatDeadline(assignment.end_date, assignment.end_time)]
        ]),
        p("Please log in to the RP Connects application to review the task details and take the necessary action."),
        p("Your timely coordination and completion of the assigned task are appreciated.")
    ]
});

// 7.2 Task Assigned to Editor -> every editor who got a task (one mail per editor, all their new tasks)
export const editingTaskAssignedTemplate = ({ assignment, tasks }) => render({
    subject: "New Editing Task Assigned to You | RP Connects",
    greeting: "Editor",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("This is to inform you that a new editing task has been assigned to you by your Team Lead through the RP Connects application."),
        p("You are requested to review the task details, understand the requirements, and begin the assigned work within the specified timeline."),
        ...tasks.map((task, index) => details(tasks.length === 1 ? "Task Details:" : `Task Details (${index + 1}/${tasks.length}):`, [
            ["Event Name", assignment.event_name],
            ["Event Date", assignment.event_dates],
            ["Editing Task", taskLabel(task)],
            ["Assigned By", assignment.team_lead_name],
            ["Assigned Editor", task.editor_name],
            ["Task Deadline", formatDeadline(task.weekly_deadline, task.deadline_time)]
            // Not on the Team Lead's "create task" form yet (priority is always sent as "High",
            // there is no instructions field). Uncomment once the frontend has these fields:
            // ["Priority", task.priority],
            // ["Special Instructions", task.remarks]
        ])),
        p("Please log in to the RP Connects application to check the complete task details and proceed accordingly."),
        p("Ensure that the assigned work is completed within the given deadline while maintaining the expected quality standards.")
    ]
});

// 7.3 Task Status Updated -> Administrator + Team Lead
export const editingTaskStatusTemplate = ({ assignment, task, previousStatus, updatedByName }) => render({
    subject: "Editing Task Status Updated | RP Connects",
    greeting: "Team",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("This is to inform you that the status of an assigned editing task has been updated in the RP Connects application."),
        p("Please find the updated task details below:"),
        details("Task Update Details:", [
            ["Event Name", assignment.event_name],
            ["Event Date", assignment.event_dates],
            ["Editing Task", taskLabel(task)],
            ["Assigned Editor", task.editor_name],
            ["Previous Status", previousStatus],
            ["Current Status", task.task_status],
            ["Updated By", updatedByName],
            ["Updated On", now()]
        ]),
        // In the document this line sits on its own below the details, so it is shown as a highlighted box
        callout(null, `Current Task Status: **${show(task.task_status)}**`),
        p("You are requested to review the updated status and take any necessary action to ensure smooth workflow coordination and timely task completion."),
        p("Please log in to the RP Connects application for further details.")
    ]
});

// 7.4 Task Overdue -> assigned Editor + Team Lead (daily scheduler)
export const editingTaskOverdueTemplate = ({ task }) => render({
    subject: "Reminder: Editing Task Overdue – Immediate Action Required | RP Connects",
    greeting: "Team",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("This is a reminder that an assigned editing task has crossed its due date and is still marked as incomplete in the RP Connects application."),
        p("You are requested to review the pending task and take immediate action to ensure its completion at the earliest."),
        details("Overdue Task Details:", [
            ["Event Name", task.event_name],
            ["Event Date", task.event_dates],
            ["Editing Task", taskLabel(task)],
            ["Assigned Editor", task.editor_name],
            ["Team Lead", task.team_lead_name],
            ["Due Date", formatDeadline(task.weekly_deadline, task.deadline_time)],
            ["Current Status", task.task_status],
            ["Overdue Since", `${task.overdue_days} day${Number(task.overdue_days) === 1 ? "" : "s"}`, hl]
        ]),
        p("Please log in to the RP Connects application, review the task, and update its status accordingly."),
        p("The assigned editor and Team Lead are requested to coordinate and ensure that the pending work is completed without further delay.")
    ]
});

// 7.5 All Editing Tasks Completed -> Administrator + Event Coordinator
export const editingCompletedTemplate = ({ summary }) => render({
    subject: "All Editing Tasks Completed – Event Update | RP Connects",
    greeting: "Team",
    signature: RP_CONNECTS_SIGNATURE,
    blocks: [
        p("We are pleased to inform you that all editing tasks assigned for the event have been successfully marked as Completed in the RP Connects application."),
        p("The editing stage for this event is now officially closed."),
        details("Event & Editing Details:", [
            ["Event Name", summary.event_name],
            ["Event Date", summary.event_dates],
            ["Total Editing Tasks", summary.total_tasks],
            ["Completed Tasks", summary.completed_tasks],
            ["Editing Team Lead", summary.team_lead_names],
            ["Completed By", summary.completed_by],
            ["Completion Date", now()]
        ]),
        p("All editing tasks have been completed, and the event is ready to proceed to the next stage of the workflow."),
        p("The Administrator / Event Coordinator is requested to review the completion status and take the necessary next steps."),
        p("Thank you to the entire editing team for your coordination and efforts.")
    ]
});

// =====================================================================
// 12. CUSTOMER MANAGEMENT  (App Mail File 3.0 – all three are "Optional")
// =====================================================================

// 12.1 New Customer Created -> the customer
export const customerWelcomeTemplate = ({ customer }) => render({
    subject: "Welcome to Rajpal Productions – Your Journey with Us Begins Here!",
    greeting: nameOr(customer.customer_name, "Customer"),
    closing: "Warm Regards,",
    signature: customerGreetingSignature(),
    blocks: [
        p("Greetings from Rajpal Productions!"),
        p("We are delighted to welcome you and thank you for choosing us for your photography and videography requirements."),
        p("Your customer profile has been successfully registered in our system. Our team looks forward to connecting with you and assisting you throughout the process."),
        details("Customer Registration Details:", [
            ["Customer Name", customer.customer_name],
            ["Contact Number", customer.phone_number],
            ["Email Address", customer.email],
            ["Customer ID", customer.customer_id],
            ["Registration Date", formatDate(customer.created_at || new Date())]
        ]),
        p("For any queries or further assistance, please feel free to connect with our team."),
        p("Thank you for being a part of the Rajpal Productions family. We look forward to creating memorable experiences with you.")
    ]
});

// 12.2 Customer Birthday -> the customer (daily scheduler)
export const customerBirthdayTemplate = ({ customer }) => render({
    subject: "Happy Birthday! Warm Wishes from Rajpal Productions",
    greeting: nameOr(customer.customer_name, "Customer"),
    closing: "Warm Regards,",
    signature: customerGreetingSignature(),
    blocks: [
        p("Wishing you a very Happy Birthday from the entire team at Rajpal Productions!"),
        p("May your special day be filled with happiness, laughter, love, and countless beautiful moments. May the year ahead bring you success, good health, and wonderful new beginnings."),
        p("Thank you for being a part of the Rajpal Productions family. We truly appreciate your association with us."),
        p("Have a wonderful birthday and an amazing year ahead!")
    ]
});

// 12.3 Customer Anniversary -> the customer (daily scheduler)
export const customerAnniversaryTemplate = ({ customer }) => render({
    subject: "Happy Anniversary! Warm Wishes from Rajpal Productions",
    greeting: nameOr(customer.customer_name, "Customer"),
    closing: "Warm Regards,",
    signature: customerGreetingSignature(),
    blocks: [
        p("Warm anniversary wishes from the entire team at Rajpal Productions!"),
        p("May this special occasion bring back beautiful memories and remind you of all the wonderful moments you have shared together."),
        p("Wishing you both endless happiness, love, togetherness, and many more beautiful years ahead."),
        p("Thank you for being a part of the Rajpal Productions family. We truly appreciate your association with us."),
        p("Have a wonderful anniversary celebration!")
    ]
});

// =====================================================================
// FORGOT PASSWORD OTP (sent from modules/user/user.controller.js)
// =====================================================================

export const forgotPasswordOtpTemplate = ({ userName, otp, expiryMinutes }) => render({
    subject: "Password Reset OTP – Rajpal Productions",
    greeting: nameOr(userName, "User"),
    signature: RP,
    blocks: [
        p("We received a request to reset the password for your **Rajpal Productions App** account. Please use the OTP below to continue."),
        details("Password Reset Details:", [
            ["OTP", otp, hl],
            ["Valid For", `${expiryMinutes} minutes`]
        ]),
        callout("Important:", [
            "For security reasons, please do not share this OTP with anyone.",
            "If you did not request a password reset, please ignore this email. Your password will remain unchanged."
        ], "warning")
    ]
});
