import {
  getSessionById,
  getTourById,
  getUserById,
  hasSentCustomerNotification,
  listBookingsForAdmin,
} from "./db";
import { buildBookingReminderEmailHtml } from "./customerEmails";
import { sendCustomerEmail } from "./notifications";

export const TOUR_REMINDER_EVENT_TYPE = "tour_reminder_24h";
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const REMINDER_LOOKBACK_MS = 2 * 60 * 60 * 1000;

export async function sendDueTourReminderEmails(nowUtcMs = Date.now()) {
  const bookings = await listBookingsForAdmin();

  let eligibleCount = 0;
  let sentCount = 0;
  let skippedCount = 0;

  for (const booking of bookings) {
    if (booking.status !== "confirmed" || !booking.customerEmail) {
      continue;
    }

    const alreadySent = await hasSentCustomerNotification(booking.id, TOUR_REMINDER_EVENT_TYPE);
    if (alreadySent) {
      skippedCount += 1;
      continue;
    }

    const [session, tour, user] = await Promise.all([
      getSessionById(booking.sessionId),
      getTourById(booking.tourId),
      getUserById(booking.userId),
    ]);

    if (!session || !tour || !user || session.status !== "scheduled") {
      continue;
    }

    const reminderAtUtcMs = session.startsAtUtcMs - TWENTY_FOUR_HOURS_MS;
    const isDue = reminderAtUtcMs <= nowUtcMs && reminderAtUtcMs > nowUtcMs - REMINDER_LOOKBACK_MS;

    if (!isDue) {
      continue;
    }

    eligibleCount += 1;

    const result = await sendCustomerEmail({
      bookingId: booking.id,
      userId: booking.userId,
      recipient: booking.customerEmail,
      subject: `Recordatorio de tu tour de mañana: ${tour.name}`,
      eventType: TOUR_REMINDER_EVENT_TYPE,
      html: buildBookingReminderEmailHtml({
        customerName: booking.customerName || user.name || "viajero",
        publicReference: booking.publicReference,
        tourName: tour.name,
        startsAtUtcMs: session.startsAtUtcMs,
        attendeeCount: booking.attendeeCount,
        adults: booking.adults,
        kids: booking.kids,
        babies: booking.babies,
        totalPriceCents: booking.totalPriceCents,
        meetingPoint: session.meetingPointOverride || tour.meetingPoint,
        customerPhone: booking.customerPhone,
        attendeeNotes: booking.attendeeNotes,
      }),
    });

    if (result.delivered) {
      sentCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  return {
    scannedCount: bookings.length,
    eligibleCount,
    sentCount,
    skippedCount,
  };
}
