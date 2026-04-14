import type { Request, Response } from "express";
import {
  getBookingByCheckoutSessionId,
  getSessionById,
  getTourById,
  getUserById,
  releaseSessionCapacity,
  updateBooking,
} from "./db";
import { sendCustomerEmail, notifyOwnerAboutBooking } from "./notifications";
import { getStripeClient, requireStripeWebhookSecret } from "./stripe";
import { formatBookingPartyLabel, normalizeBookingParty } from "../shared/booking";
import { renderBrandedEmail } from "./emailBranding";

function buildBookingEmailHtml(params: {
  customerName: string;
  tourName: string;
  startsAtUtcMs: number;
  attendeeCount: number;
  adults: number;
  kids: number;
  babies: number;
  totalPriceCents: number;
  statusLabel: string;
}) {
  const party = normalizeBookingParty(
    {
      adults: params.adults,
      kids: params.kids,
      babies: params.babies,
    },
    params.attendeeCount,
  );

  return renderBrandedEmail({
    title: params.statusLabel,
    greetingName: params.customerName,
    introHtml: `<p>Tu reserva para <strong>${params.tourName}</strong> ha sido actualizada correctamente.</p>`,
    details: [
      {
        label: "Fecha",
        value: new Date(params.startsAtUtcMs).toLocaleString("es-ES", {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: "America/New_York",
        }),
      },
      {
        label: "Asistentes",
        value: formatBookingPartyLabel(party),
      },
      {
        label: "Total",
        value: `US$ ${(params.totalPriceCents / 100).toFixed(2)}`,
      },
    ],
  });
}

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
      await updateBooking(booking.id, {
        status: "confirmed",
        stripePaymentIntentId:
          typeof checkoutSession.payment_intent === "string"
            ? checkoutSession.payment_intent
            : booking.stripePaymentIntentId,
        paidAt: new Date(),
      });

      const [tour, session, user] = await Promise.all([
        getTourById(booking.tourId),
        getSessionById(booking.sessionId),
        getUserById(booking.userId),
      ]);

      if (tour && session && booking.customerEmail && user) {
        await sendCustomerEmail({
          bookingId: booking.id,
          userId: booking.userId,
          recipient: booking.customerEmail,
          subject: `Reserva confirmada: ${tour.name}`,
          eventType: "booking_confirmed",
          html: buildBookingEmailHtml({
            customerName: booking.customerName || user.name || "viajero",
            tourName: tour.name,
            startsAtUtcMs: session.startsAtUtcMs,
            attendeeCount: booking.attendeeCount,
            adults: booking.adults,
            kids: booking.kids,
            babies: booking.babies,
            totalPriceCents: booking.totalPriceCents,
            statusLabel: "Reserva confirmada",
          }),
        });
      }

      const partyLabel = formatBookingPartyLabel(
        normalizeBookingParty(
          {
            adults: booking.adults,
            kids: booking.kids,
            babies: booking.babies,
          },
          booking.attendeeCount,
        ),
      );

      await notifyOwnerAboutBooking(
        `Nueva reserva confirmada: ${tour?.name ?? "Tour"}`,
        `Se confirmó la reserva ${booking.publicReference} para ${partyLabel}.`,
        booking.id,
        booking.userId,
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
