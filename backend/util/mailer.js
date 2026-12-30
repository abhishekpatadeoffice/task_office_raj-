import nodemailer from "nodemailer";

// Mail settings come from .env.development:
//   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS   (required)
//   SMTP_FROM       (optional, defaults to SMTP_USER)
//   SMTP_FROM_NAME  (optional, defaults to "Rajpal Productions")
// For Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_SECURE=true,
//            SMTP_PASS = 16-character Google "App Password" (not the normal Gmail password).
const requiredConfig = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"];

let cachedTransporter = null;
let cachedKey = "";

export const getMissingMailConfig = () => requiredConfig.filter((key) => !String(process.env[key] || "").trim());

const getTransporter = () => {
    const missing = getMissingMailConfig();
    if (missing.length) {
        throw new Error(`Missing mail configuration: ${missing.join(", ")}`);
    }

    const host = String(process.env.SMTP_HOST).trim();
    const port = Number(process.env.SMTP_PORT);
    const secure = String(process.env.SMTP_SECURE || (port === 465 ? "true" : "false")).toLowerCase() === "true";
    const user = String(process.env.SMTP_USER).trim();
    // Google shows App Passwords in groups of 4 ("abcd efgh ijkl mnop"); spaces are not part of the password
    const pass = String(process.env.SMTP_PASS).replace(/\s+/g, "");

    // Re-use one connection pool; rebuild only if the settings change
    const key = [host, port, secure, user, pass].join("|");
    if (!cachedTransporter || cachedKey !== key) {
        cachedTransporter = nodemailer.createTransport({
            host,
            port,
            secure,
            pool: true,
            maxConnections: 3,
            auth: { user, pass }
        });
        cachedKey = key;
    }
    return cachedTransporter;
};

const getFromAddress = () => {
    const address = String(process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();
    const name = String(process.env.SMTP_FROM_NAME || "Rajpal Productions").trim();
    if (!address) return undefined;
    if (address.includes("<")) return address; // already "Name <email>"
    return name ? { name, address } : address;
};

// Checks the SMTP login without sending anything. Never throws.
export const verifyMailer = async () => {
    const missing = getMissingMailConfig();
    if (missing.length) {
        return { ok: false, reason: `missing ${missing.join(", ")} in .env.development` };
    }
    try {
        await getTransporter().verify();
        return { ok: true };
    } catch (error) {
        return { ok: false, reason: error.message };
    }
};

// TESTING ONLY: when MAIL_REDIRECT_ALL_TO is set, every email goes to that address instead of the
// real recipient. The real recipient is shown in the subject and at the top of the email.
// Leave it empty (or remove it) in production.
const getRedirectAddress = () => String(process.env.MAIL_REDIRECT_ALL_TO || "").trim();
let redirectWarningShown = false;

const listAddresses = (value) => (Array.isArray(value) ? value : [value])
    .filter(Boolean)
    .map((item) => (typeof item === "object" ? item.address : String(item)))
    .join(", ");

const escapeHtml = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export const sendMail = async ({ to, subject, html, text, cc, bcc, attachments = [] }) => {
    if (!to) {
        return { skipped: true, reason: "Recipient email is missing" };
    }

    const transporter = getTransporter();

    let finalTo = to;
    let finalCc = cc;
    let finalBcc = bcc;
    let finalSubject = subject;
    let finalHtml = html;
    let finalText = text;

    const redirectTo = getRedirectAddress();
    if (redirectTo) {
        if (!redirectWarningShown) {
            console.warn(`[mail] TEST MODE: all emails are redirected to ${redirectTo} (MAIL_REDIRECT_ALL_TO)`);
            redirectWarningShown = true;
        }
        const originalTo = listAddresses(to);
        const originalCopies = [cc && `cc: ${listAddresses(cc)}`, bcc && `bcc: ${listAddresses(bcc)}`].filter(Boolean).join(" | ");
        const original = originalCopies ? `${originalTo} | ${originalCopies}` : originalTo;

        finalTo = redirectTo;
        finalCc = undefined;
        finalBcc = undefined;
        finalSubject = `[TEST → ${originalTo}] ${subject || ""}`;
        if (html) {
            finalHtml = `<div style="padding:10px 12px;margin:0 0 14px;background:#fff4e5;border:1px solid #f5a623;font-family:Arial,sans-serif;font-size:13px;">`
                + `<strong>TEST MODE</strong> – this email would have been sent to: <strong>${escapeHtml(original)}</strong></div>${html}`;
        }
        if (text) {
            finalText = `[TEST MODE – this email would have been sent to: ${original}]\n\n${text}`;
        }
    }

    return transporter.sendMail({
        from: getFromAddress(),
        to: finalTo,
        cc: finalCc,
        bcc: finalBcc,
        subject: finalSubject,
        html: finalHtml,
        text: finalText,
        attachments
    });
};

export default sendMail;
