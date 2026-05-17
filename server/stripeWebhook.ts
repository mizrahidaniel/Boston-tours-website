import type { Request, Response } from "express";
import {
  getBookingByCheckoutSessionId,
  getSessionById,
  getTourById,
  getUserById,
  releaseSessionCapacity,
  updateBooking,
} from "./db";
import {
  OWNER_BOOKING_NOTIFICATION_RECIPIENT,
  notifyOwnerAboutBooking,
  sendCustomerEmail,
  sendOwnerEmail,
} from "./notifications";
import { getStripeClient, requireStripeWebhookSecret } from "./stripe";
import { formatBookingPartyLabel, normalizeBookingParty } from "../shared/booking";
import {
  buildBookingConfirmationEmailHtml,
  buildOwnerBookingNotificationEmailHtml,
} from "./customerEmails";

export async function handleStripeWebhook(req: Request, res: Response) {
  const stripe = getStripeClient();
  const signature = req.headers["stripe-signature"];

  if (!signature || Array.isArray(signature)) {
    return res.status(400).json({ error: "Missing Stripe signature" });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, requireStripeWebhookSecret());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature";
    return res.status(400).json({ error: message });
  }

  if (event.id.startsWith("evt_test_")) {
    console.log("[Webhook] Test event detected, returning verification response");
    return res.json({ verified: true });
  }

  if (event.type === "checkout.session.completed") {
    const checkoutSession = event.data.object;
    const booking = await getBookingByCheckoutSessionId(checkoutSession.id);

    if (booking && booking.status === "pending_payment") {
      const confirmedTotalPriceCents = typeof checkoutSession.amount_total === "number"
        ? checkoutSession.amount_total
        : booking.totalPriceCents;

      await updateBooking(booking.id, {
        status: "confirmed",
        totalPriceCents: confirmedTotalPriceCents,
        stripePaymentIntentId:
          typeof checkoutSession.payment_intent === "string"
            ? checkoutSession.payment_intent
            : booking.stripePaymentIntentId,
        paidAt: new Date(),
      });

      const confirmedBooking = {
        ...booking,
        totalPriceCents: confirmedTotalPriceCents,
        stripePaymentIntentId:
          typeof checkoutSession.payment_intent === "string"
            ? checkoutSession.payment_intent
            : booking.stripePaymentIntentId,
        paidAt: new Date(),
        status: "confirmed" as const,
      };

      const [tour, session, user] = await Promise.all([
        getTourById(booking.tourId),
        getSessionById(booking.sessionId),
        getUserById(booking.userId),
      ]);

      if (tour && session && confirmedBooking.customerEmail && user) {
        await sendCustomerEmail({
          bookingId: confirmedBooking.id,
          userId: confirmedBooking.userId,
          recipient: confirmedBooking.customerEmail,
          subject: `Reserva confirmada: ${tour.name}`,
          eventType: "booking_confirmed",
          html: buildBookingConfirmationEmailHtml({
            customerName: confirmedBooking.customerName || user.name || "viajero",
            publicReference: confirmedBooking.publicReference,
            tourName: tour.name,
            startsAtUtcMs: session.startsAtUtcMs,
            attendeeCount: confirmedBooking.attendeeCount,
            adults: confirmedBooking.adults,
            kids: confirmedBooking.kids,
            babies: confirmedBooking.babies,
            totalPriceCents: confirmedBooking.totalPriceCents,
            meetingPoint: session.meetingPointOverride || tour.meetingPoint,
            customerPhone: confirmedBooking.customerPhone,
            attendeeNotes: confirmedBooking.attendeeNotes,
          }),
        });
      }

      if (tour && session) {
        await sendOwnerEmail({
          bookingId: confirmedBooking.id,
          userId: confirmedBooking.userId,
          recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
          subject: `Nueva reserva confirmada: ${tour.name}`,
          eventType: "booking_confirmed_owner",
          html: buildOwnerBookingNotificationEmailHtml({
            customerName: confirmedBooking.customerName || user?.name || "Cliente sin nombre",
            customerEmail: confirmedBooking.customerEmail,
            publicReference: confirmedBooking.publicReference,
            tourName: tour.name,
            startsAtUtcMs: session.startsAtUtcMs,
            attendeeCount: confirmedBooking.attendeeCount,
            adults: confirmedBooking.adults,
            kids: confirmedBooking.kids,
            babies: confirmedBooking.babies,
            totalPriceCents: confirmedBooking.totalPriceCents,
            meetingPoint: session.meetingPointOverride || tour.meetingPoint,
            customerPhone: confirmedBooking.customerPhone,
            attendeeNotes: confirmedBooking.attendeeNotes,
          }),
        });
      }

      const partyLabel = formatBookingPartyLabel(
        normalizeBookingParty(
          {
            adults: confirmedBooking.adults,
            kids: confirmedBooking.kids,
            babies: confirmedBooking.babies,
          },
          confirmedBooking.attendeeCount,
        ),
      );

      await notifyOwnerAboutBooking(
        `Nueva reserva confirmada: ${tour?.name ?? "Tour"}`,
        `Se confirmó la reserva ${confirmedBooking.publicReference} para ${partyLabel}.`,
        confirmedBooking.id,
        confirmedBooking.userId,
      );
    }
  }

  if (event.type === "checkout.session.expired") {
    const checkoutSession = event.data.object;
    const booking = await getBookingByCheckoutSessionId(checkoutSession.id);

    if (booking && booking.status === "pending_payment") {
      await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);
      await updateBooking(booking.id, {
        status: "canceled_no_refund",
      });
    }
  }

  return res.json({ received: true });
}
