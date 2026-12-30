import sendMail from "../../util/mailer.js";
// Email content and layout live with the other app emails, so every email looks the same.
import { teamAssignmentTemplate, teamResponseTemplate } from "../notification/notification.templates.js";

export const sendTeamAssignmentEmails = async ({ users = [], team }) => {
    const recipients = users.filter((user) => user.email);
    const results = await Promise.allSettled(
        recipients.map((user) => {
            const message = teamAssignmentTemplate({ user, team });
            return sendMail({ to: user.email, ...message });
        })
    );

    return {
        total_users: users.length,
        total_recipients: recipients.length,
        sent: results.filter((item) => item.status === "fulfilled").length,
        failed: results.filter((item) => item.status === "rejected").length,
        skipped: users.length - recipients.length,
        errors: results
            .filter((item) => item.status === "rejected")
            .map((item) => item.reason?.message || "Unable to send mail")
    };
};

export const sendTeamResponseEmail = async ({ assignment }) => {
    if (!assignment?.assigned_by_email) {
        return { skipped: true, reason: "Assigned by email is missing" };
    }

    const message = teamResponseTemplate({ assignment });
    await sendMail({ to: assignment.assigned_by_email, ...message });

    return { sent: true, to: assignment.assigned_by_email };
};
