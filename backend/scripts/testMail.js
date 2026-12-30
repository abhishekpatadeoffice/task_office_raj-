// Checks the email (SMTP) settings and sends one test email.
//
// Usage (from the project folder):
//   npm run test-mail                      -> sends to SMTP_USER (yourself)
//   npm run test-mail -- someone@mail.com  -> sends to that address
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env.development"), quiet: true });

const { verifyMailer, sendMail, getMissingMailConfig } = await import("../util/mailer.js");

const to = process.argv[2] || process.env.SMTP_USER;

const fail = (message) => {
    console.error(`\n❌ ${message}\n`);
    process.exit(1);
};

const missing = getMissingMailConfig();
if (missing.length) {
    fail(`These settings are empty in .env.development: ${missing.join(", ")}`);
}

console.log(`Checking login to ${process.env.SMTP_HOST}:${process.env.SMTP_PORT} as ${process.env.SMTP_USER} ...`);
const check = await verifyMailer();
if (!check.ok) {
    const hint = /Invalid login|Username and Password not accepted|535/i.test(check.reason)
        ? "\n   Gmail rejected the login. Use a Google App Password (Google Account > Security > 2-Step Verification > App passwords), not your normal Gmail password."
        : "";
    fail(`Login failed: ${check.reason}${hint}`);
}
console.log("✅ Login OK");

try {
    const info = await sendMail({
        to,
        subject: "Test email – Rajpal Productions App",
        text: "This is a test email from the Rajpal Productions backend. If you received it, email notifications are working.",
        html: "<p>This is a test email from the <strong>Rajpal Productions</strong> backend.</p><p>If you received it, email notifications are working.</p>"
    });
    console.log(`✅ Test email sent to ${to} (message id: ${info.messageId})`);
    process.exit(0);
} catch (error) {
    fail(`Sending failed: ${error.message}`);
}
