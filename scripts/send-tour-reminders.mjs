import { sendDueTourReminderEmails } from "../server/reminders.ts";

const result = await sendDueTourReminderEmails();
console.log(JSON.stringify(result, null, 2));
