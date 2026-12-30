// Timed emails that are not triggered by an API call:
//  1C Follow-up Reminder Due      -> checked every MAIL_FOLLOWUP_CHECK_MINUTES (default 15)
//  9C Equipment Overdue for Return -> once a day at MAIL_OVERDUE_EQUIPMENT_HOUR (default 10:00)
//  8A Upcoming Enquiries & Events  -> once a day at MAIL_UPCOMING_EVENTS_HOUR (default 09:00),
//                                     only when MAIL_TO_UPCOMING_EVENTS has recipients
//  7.4 Editing Task Overdue        -> once a day at MAIL_EDITING_OVERDUE_HOUR (default 10:00)
//  12.2/12.3 Birthday/Anniversary  -> once a day at MAIL_CUSTOMER_GREETINGS_HOUR (default 09:00)
// Runs inside the backend process (no extra package needed). Started from server.js.
import { getNotificationConfig } from "./notification.config.js";
import { sendDueFollowupReminders, sendOverdueEquipmentReminders, sendUpcomingEventsSummary, sendEditingOverdueReminders, sendCustomerGreetings } from "./notification.service.js";

const LOG_PREFIX = "[mail-scheduler]";
const TICK_MS = 60 * 1000;

// "YYYY-MM-DD HH:mm:ss" of a Date in the given IANA time zone
const formatInZone = (date, timeZone) => {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
            .formatToParts(date)
            .map((part) => [part.type, part.value])
    );
    const hour = parts.hour === "24" ? "00" : parts.hour;
    return `${parts.year}-${parts.month}-${parts.day} ${hour}:${parts.minute}:${parts.second}`;
};

let started = false;
let lastFollowupCheck = null;
const lastDailyRun = { overdue: null, upcoming: null, editingOverdue: null, customerGreetings: null };

const runFollowups = async (config) => {
    const nowDate = new Date();
    const from = lastFollowupCheck || new Date(nowDate.getTime() - config.scheduler.followupCheckMinutes * 60000);
    // Follow-up times are stored without a time zone; MAIL_FOLLOWUP_STORED_TZ says which zone they are in (default UTC).
    const storedZone = process.env.MAIL_FOLLOWUP_STORED_TZ || "UTC";
    const count = await sendDueFollowupReminders({ from: formatInZone(from, storedZone), to: formatInZone(nowDate, storedZone) });
    lastFollowupCheck = nowDate;
    if (count) console.log(`${LOG_PREFIX} follow-up reminders sent for ${count} follow-up(s)`);
};

const runDaily = async (key, hour, task, config) => {
    const localNow = formatInZone(new Date(), config.timeZone); // YYYY-MM-DD HH:mm:ss
    const today = localNow.slice(0, 10);
    const currentHour = Number(localNow.slice(11, 13));
    if (currentHour < hour || lastDailyRun[key] === today) return;
    lastDailyRun[key] = today;
    const count = await task();
    if (count) console.log(`${LOG_PREFIX} ${key}: ${count} item(s)`);
};

let followupTimer = 0;

const tick = async () => {
    const config = getNotificationConfig();
    if (!config.enabled || !config.scheduler.enabled) return;

    try {
        followupTimer += 1;
        if (followupTimer >= config.scheduler.followupCheckMinutes) {
            followupTimer = 0;
            await runFollowups(config);
        }
    } catch (error) {
        console.error(`${LOG_PREFIX} follow-up reminders failed:`, error.message);
    }

    try {
        await runDaily("overdue", config.scheduler.overdueEquipmentHour, () => sendOverdueEquipmentReminders(), config);
    } catch (error) {
        console.error(`${LOG_PREFIX} overdue equipment failed:`, error.message);
    }

    try {
        if (config.extraEmails.upcomingEvents.length) {
            await runDaily("upcoming", config.scheduler.upcomingEventsHour, () => sendUpcomingEventsSummary({ days: config.scheduler.upcomingEventsDays }), config);
        }
    } catch (error) {
        console.error(`${LOG_PREFIX} upcoming events failed:`, error.message);
    }

    try {
        await runDaily("editingOverdue", config.scheduler.editingOverdueHour, () => sendEditingOverdueReminders(), config);
    } catch (error) {
        console.error(`${LOG_PREFIX} editing overdue failed:`, error.message);
    }

    try {
        await runDaily("customerGreetings", config.scheduler.customerGreetingsHour, () => sendCustomerGreetings(), config);
    } catch (error) {
        console.error(`${LOG_PREFIX} customer greetings failed:`, error.message);
    }
};

export const startNotificationScheduler = () => {
    if (started) return;
    started = true;
    const config = getNotificationConfig();
    if (!config.enabled || !config.scheduler.enabled) {
        console.log(`${LOG_PREFIX} disabled`);
        return;
    }
    // Start the follow-up window now so a restart does not resend old reminders
    lastFollowupCheck = new Date();
    // Do not send today's daily mails again if the server restarts after the scheduled hour
    const today = formatInZone(new Date(), config.timeZone).slice(0, 10);
    const currentHour = Number(formatInZone(new Date(), config.timeZone).slice(11, 13));
    if (currentHour > config.scheduler.overdueEquipmentHour) lastDailyRun.overdue = today;
    if (currentHour > config.scheduler.upcomingEventsHour) lastDailyRun.upcoming = today;
    if (currentHour > config.scheduler.editingOverdueHour) lastDailyRun.editingOverdue = today;
    if (currentHour > config.scheduler.customerGreetingsHour) lastDailyRun.customerGreetings = today;

    setInterval(() => { tick(); }, TICK_MS).unref?.();
    console.log(`${LOG_PREFIX} started`);
};

export default startNotificationScheduler;
