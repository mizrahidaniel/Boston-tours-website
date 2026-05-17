import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  blockScheduleDates,
  createCancellationRecord,
  createPendingBooking,
  createReview,
  createSession,
  ensureSeedData,
  getBookingById,
  getCancellationById,
  getPublishedTourBySlug,
  getReviewByUserAndTour,
  getReviewSummaryForTour,
  getSessionById,
  getTourById,
  getUserById,
  isScheduleDateBlocked,
  listAdminSessions,
  listBookingsForAdmin,
  listBookingsForUser,
  listCancellationRequests,
  listPublishedTours,
  listRecentReviews,
  listReviewsByTourId,
  listUpcomingSessionsByTourId,
  releaseSessionCapacity,
  reserveSessionCapacity,
  updateBooking,
  updateCancellation,
  updateSession,
  updateUserProfile,
  updateUserStripeCustomerId,
} from "./db";
import { buildCheckoutLineItems, getCheckoutTotalAmount } from "./products";
import {
  OWNER_BOOKING_NOTIFICATION_RECIPIENT,
  notifyOwnerAboutBooking,
  sendCustomerEmail,
  sendOwnerEmail,
} from "./notifications";
import { getStripeClient } from "./stripe";
import { isBookingOpen, isEligibleForFreeCancellation } from "./policies";
import { formatRatingText, getReviewEligibility, getReviewEligibilityMessage } from "./reviews";
import { renderBrandedEmail } from "./emailBranding";
import {
  buildOwnerCancellationApprovedWithoutRefundEmailHtml,
  buildOwnerCancellationRequestedEmailHtml,
  buildOwnerRefundProcessedEmailHtml,
} from "./customerEmails";
import { MAX_BOOKING_ATTENDEES, formatBookingPartyLabel, getTotalAttendees, normalizeBookingParty } from "../shared/booking";

const sessionInputSchema = z.object({
  tourId: z.number().int().positive(),
  startsAtUtcMs: z.number().int().positive(),
  endsAtUtcMs: z.number().int().positive(),
  maxAttendees: z.number().int().min(1).max(100),
  priceOverrideCents: z.number().int().positive().nullable().optional(),
  meetingPointOverride: z.string().trim().max(500).nullable().optional(),
});

const bookingPartyInputSchema = z.object({
  adults: z.number().int().min(0).max(MAX_BOOKING_ATTENDEES).default(0),
  kids: z.number().int().min(0).max(MAX_BOOKING_ATTENDEES).default(0),
  babies: z.number().int().min(0).max(MAX_BOOKING_ATTENDEES).default(0),
}).superRefine((value, ctx) => {
  const totalAttendees = getTotalAttendees(value);

  if (totalAttendees < 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Debes indicar al menos un asistente para completar la reserva.",
      path: ["adults"],
    });
  }

  if (totalAttendees > MAX_BOOKING_ATTENDEES) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Puedes reservar como máximo ${MAX_BOOKING_ATTENDEES} asistentes en una sola operación.`,
      path: ["adults"],
    });
  }
});

function parseJsonArray(value: string) {
  try {
    return JSON.parse(value) as string[];
  } catch {
    return [];
  }
}

function getOrigin(req: { headers: Record<string, unknown> }) {
  const origin = req.headers.origin;
  return typeof origin === "string" && origin.length > 0 ? origin : "http://localhost:3000";
}

function isMissingStripeCustomerError(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const typedError = error as {
    code?: string;
    param?: string;
    message?: string;
  };
  const message = typeof typedError.message === "string" ? typedError.message : "";

  return (
    (typedError.code === "resource_missing" && typedError.param === "customer")
    || /No such customer/i.test(message)
  );
}

function bookingDateLabel(startsAtUtcMs: number) {
  return new Date(startsAtUtcMs).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

function sessionDateKey(startsAtUtcMs: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(startsAtUtcMs));
}

function getBookingParty(booking: {
  attendeeCount: number;
  adults: number;
  kids: number;
  babies: number;
}) {
  return normalizeBookingParty(
    {
      adults: booking.adults,
      kids: booking.kids,
      babies: booking.babies,
    },
    booking.attendeeCount,
  );
}

async function createStripeRefundForBooking(
  booking: {
    id: number;
    userId: number;
    stripePaymentIntentId: string | null;
    totalPriceCents: number;
  },
  options?: {
    cancellationId?: number;
    refundSource?: "customer_self_service" | "admin_approved_cancellation" | "admin_session_cancellation";
  },
) {
  if (!booking.stripePaymentIntentId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "No se encontró el pago asociado a esta reserva.",
    });
  }

  const stripe = getStripeClient();
  const refund = await stripe.refunds.create({
    payment_intent: booking.stripePaymentIntentId,
    reason: "requested_by_customer",
    metadata: {
      booking_id: String(booking.id),
      user_id: String(booking.userId),
      refund_source: options?.refundSource ?? "customer_self_service",
      ...(options?.cancellationId ? { cancellation_id: String(options.cancellationId) } : {}),
    },
  });

  return {
    stripeRefundId: refund.id,
    refundStatus: refund.status === "succeeded" ? "succeeded" : "pending",
    refundAmountCents: typeof refund.amount === "number" ? refund.amount : booking.totalPriceCents,
  } as const;
}

type AdminCancelableSessionRecord = Awaited<ReturnType<typeof listAdminSessions>>[number];
type AdminCancellationRecord = Awaited<ReturnType<typeof listCancellationRequests>>[number];

function buildLatestCancellationMap(records: AdminCancellationRecord[]) {
  const latestByBookingId = new Map<number, AdminCancellationRecord>();

  for (const record of records) {
    const existing = latestByBookingId.get(record.bookingId);
    if (!existing || existing.requestedAt.getTime() < record.requestedAt.getTime()) {
      latestByBookingId.set(record.bookingId, record);
    }
  }

  return latestByBookingId;
}

async function processAdminCanceledSessionBookings(input: {
  sessions: AdminCancelableSessionRecord[];
  actorUserId: number;
  reason: string;
}) {
  if (input.sessions.length === 0) {
    return {
      affectedBookingCount: 0,
      refundedBookingCount: 0,
      canceledPendingBookingCount: 0,
    };
  }

  const [bookings, cancellations] = await Promise.all([listBookingsForAdmin(), listCancellationRequests()]);
  const sessionById = new Map(input.sessions.map(session => [session.id, session]));
  const latestCancellationByBookingId = buildLatestCancellationMap(cancellations);
  const targetBookings = bookings.filter(
    booking =>
      sessionById.has(booking.sessionId) &&
      (booking.status === "pending_payment" || booking.status === "confirmed" || booking.status === "cancellation_requested"),
  );

  let refundedBookingCount = 0;
  let canceledPendingBookingCount = 0;

  for (const booking of targetBookings) {
    const session = sessionById.get(booking.sessionId);
    if (!session) continue;

    if (booking.status === "pending_payment") {
      await updateBooking(booking.id, { status: "canceled_no_refund" });
      await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);
      canceledPendingBookingCount += 1;
      continue;
    }

    const [tour, user] = await Promise.all([getTourById(booking.tourId), getUserById(booking.userId)]);
    if (!tour || !user) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No se pudo procesar la cancelación administrativa." });
    }

    const existingCancellation = latestCancellationByBookingId.get(booking.id);
    const refund: Awaited<ReturnType<typeof createStripeRefundForBooking>> = existingCancellation?.stripeRefundId
      ? {
          stripeRefundId: existingCancellation.stripeRefundId,
          refundStatus: existingCancellation.refundStatus === "succeeded" ? "succeeded" : "pending",
          refundAmountCents: existingCancellation.refundAmountCents ?? booking.totalPriceCents,
        }
      : await createStripeRefundForBooking(booking, {
          cancellationId: existingCancellation?.id,
          refundSource: "admin_session_cancellation",
        });

    if (existingCancellation) {
      await updateCancellation(existingCancellation.id, {
        requestedByUserId: input.actorUserId,
        requestReason: existingCancellation.requestReason ?? input.reason,
        eligibleForRefund: 1,
        refundStatus: refund.refundStatus,
        refundAmountCents: refund.refundAmountCents,
        stripeRefundId: refund.stripeRefundId,
        adminNotes: input.reason,
        resolvedAt: new Date(),
      });
    } else {
      await createCancellationRecord({
        bookingId: booking.id,
        requestedByUserId: input.actorUserId,
        requestReason: input.reason,
        eligibleForRefund: 1,
        refundStatus: refund.refundStatus,
        refundAmountCents: refund.refundAmountCents,
        stripeRefundId: refund.stripeRefundId,
        adminNotes: input.reason,
        resolvedAt: new Date(),
      });
    }

    await updateBooking(booking.id, { status: "canceled_refunded" });
    await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);

    if (booking.customerEmail) {
      await sendCustomerEmail({
        bookingId: booking.id,
        userId: booking.userId,
        recipient: booking.customerEmail,
        subject: `Reembolso procesado: ${tour.name}`,
        eventType: "refund_processed",
        html: renderBrandedEmail({
          title: `Reembolso procesado: ${tour.name}`,
          greetingName: booking.customerName || user.name || "viajero",
          introHtml: `<p>Tu reserva para <strong>${tour.name}</strong> del ${bookingDateLabel(session.startsAtUtcMs)} fue cancelada por administración y el reembolso ya fue procesado.</p>`,
          details: [
            { label: "Referencia", value: booking.publicReference },
            { label: "Asistentes", value: formatBookingPartyLabel(getBookingParty(booking)) },
            { label: "Importe reembolsado", value: `US$ ${(refund.refundAmountCents / 100).toFixed(2)}` },
          ],
        }),
      });
    }

    await sendOwnerEmail({
      bookingId: booking.id,
      userId: booking.userId,
      recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
      subject: `Reembolso procesado: ${tour.name}`,
      eventType: "owner_refund_processed",
      html: buildOwnerRefundProcessedEmailHtml({
        customerName: booking.customerName || user.name || "Cliente sin nombre",
        customerEmail: booking.customerEmail,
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
        refundAmountCents: refund.refundAmountCents,
        requestReason: existingCancellation?.requestReason ?? input.reason,
        adminNotes: input.reason,
      }),
    });

    await notifyOwnerAboutBooking(
      `Reserva cancelada con reembolso: ${tour.name}`,
      `La reserva ${booking.publicReference} fue cancelada por administración y recibió un reembolso completo.`,
      booking.id,
      booking.userId,
    );

    refundedBookingCount += 1;
  }

  return {
    affectedBookingCount: targetBookings.length,
    refundedBookingCount,
    canceledPendingBookingCount,
  };
}

async function buildTourReviewSummary(tourId: number) {
  const summary = await getReviewSummaryForTour(tourId);
  return {
    averageRating: summary.averageRating,
    ratingText: formatRatingText(summary.averageRating),
    reviewCount: summary.reviewCount,
  };
}

async function buildPublicReview(review: Awaited<ReturnType<typeof listReviewsByTourId>>[number]) {
  const [user, booking] = await Promise.all([
    getUserById(review.userId),
    getBookingById(review.bookingId),
  ]);

  return {
    id: review.id,
    bookingId: review.bookingId,
    tourId: review.tourId,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    authorName: booking?.customerName || user?.name || "Viajero verificado",
  };
}

async function enrichBookings(bookings: Awaited<ReturnType<typeof listBookingsForUser>>) {
  const enriched = [];
  for (const booking of bookings) {
    const [tour, session, review] = await Promise.all([
      getTourById(booking.tourId),
      getSessionById(booking.sessionId),
      getReviewByUserAndTour(booking.userId, booking.tourId),
    ]);

    const reviewEligibility = getReviewEligibility({
      bookingStatus: booking.status,
      paidAt: booking.paidAt,
      sessionEndsAtUtcMs: session?.endsAtUtcMs ?? null,
      hasExistingReview: Boolean(review),
    });

    enriched.push({
      booking,
      tour,
      session,
      review: review
        ? {
            id: review.id,
            bookingId: review.bookingId,
            tourId: review.tourId,
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
          }
        : null,
      reviewEligibility,
      reviewEligibilityMessage: getReviewEligibilityMessage(reviewEligibility.reason),
    });
  }
  return enriched;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    updateProfile: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(2).max(120),
          email: z.string().trim().email(),
          phone: z.string().trim().min(7).max(40),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const updatedUser = await updateUserProfile(ctx.user.id, {
          name: input.name,
          email: input.email,
          phone: input.phone,
        });
        if (!updatedUser) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No se pudo actualizar el perfil." });
        }
        return updatedUser;
      }),
  }),
  tours: router({
    list: publicProcedure.query(async () => {
      await ensureSeedData();
      const records = await listPublishedTours();
        const result = [];
        for (const tour of records) {
          const [sessions, reviewSummary] = await Promise.all([
            listUpcomingSessionsByTourId(tour.id),
            buildTourReviewSummary(tour.id),
          ]);

          result.push({
            ...tour,
            ...reviewSummary,
            gallery: parseJsonArray(tour.galleryJson),
            highlights: parseJsonArray(tour.highlightsJson),
            itinerary: parseJsonArray(tour.itineraryJson),
            nextSessions: sessions.slice(0, 3).map(session => ({
              ...session,
              availableSpots: Math.max(0, session.maxAttendees - session.bookedAttendees),
            })),
          });
        }
        return result;

    }),
    bySlug: publicProcedure
      .input(z.object({ slug: z.string().trim().min(1) }))
      .query(async ({ input }) => {
        await ensureSeedData();
        const tour = await getPublishedTourBySlug(input.slug);
        if (!tour) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Tour no encontrado." });
        }

        const [sessions, reviewSummary, reviewRecords] = await Promise.all([
          listUpcomingSessionsByTourId(tour.id),
          buildTourReviewSummary(tour.id),
          listReviewsByTourId(tour.id),
        ]);

        return {
          ...tour,
          ...reviewSummary,
          gallery: parseJsonArray(tour.galleryJson),
          highlights: parseJsonArray(tour.highlightsJson),
          itinerary: parseJsonArray(tour.itineraryJson),
          sessions: sessions.map(session => ({
            ...session,
            availableSpots: Math.max(0, session.maxAttendees - session.bookedAttendees),
          })),
          reviews: await Promise.all(reviewRecords.map(buildPublicReview)),
        };
      }),
  }),
  bookings: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      const records = await listBookingsForUser(ctx.user.id);
      return enrichBookings(records);
    }),
    createCheckout: protectedProcedure
      .input(
        bookingPartyInputSchema.safeExtend({
          sessionId: z.number().int().positive(),
          attendeeCount: z.number().int().min(1).max(MAX_BOOKING_ATTENDEES).optional(),
          customerName: z.string().trim().min(2).max(120).optional(),
          customerEmail: z.string().trim().email().optional(),
          customerPhone: z.string().trim().min(7).max(40).optional(),
          attendeeNotes: z.string().trim().max(1000).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const session = await getSessionById(input.sessionId);
        if (!session) {
          throw new TRPCError({ code: "NOT_FOUND", message: "La salida seleccionada no existe." });
        }

        const [tour, user] = await Promise.all([
          getTourById(session.tourId),
          getUserById(ctx.user.id),
        ]);
        if (!tour || !user) {
          throw new TRPCError({ code: "NOT_FOUND", message: "No se pudo preparar la reserva." });
        }

        if (!isBookingOpen(session.startsAtUtcMs, tour.bookingCutoffHours)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "La reserva para esta salida ya está cerrada." });
        }

        const party = normalizeBookingParty({
          adults: input.adults,
          kids: input.kids,
          babies: input.babies,
        }, input.attendeeCount ?? 1);
        const attendeeCount = getTotalAttendees(party);
        const customerEmail = input.customerEmail || user.email || undefined;
        if (!customerEmail) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Necesitamos un correo electrónico para completar la reserva.",
          });
        }

        const customerPhone = input.customerPhone || user.phone || undefined;
        if (!customerPhone) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Necesitamos un teléfono de contacto para completar la reserva.",
          });
        }

        await reserveSessionCapacity(session.id, attendeeCount);

        const booking = await createPendingBooking({
          publicReference: `BOS-${nanoid(10).toUpperCase()}`,
          userId: ctx.user.id,
          tourId: tour.id,
          sessionId: session.id,
          attendeeCount,
          adults: party.adults,
          kids: party.kids,
          babies: party.babies,
          totalPriceCents: getCheckoutTotalAmount(tour, session, party),
          currency: tour.currency,
          status: "pending_payment",
          customerName: input.customerName || user.name || "",
          customerEmail,
          customerPhone,
          attendeeNotes: input.attendeeNotes,
        });

        const stripe = getStripeClient();
        const origin = getOrigin(ctx.req as unknown as { headers: Record<string, unknown> });
        let stripeCustomerId = user.stripeCustomerId || undefined;

        try {
          await updateUserProfile(ctx.user.id, {
            name: input.customerName || user.name || null,
            email: customerEmail,
            phone: customerPhone,
          });

          if (stripeCustomerId) {
            try {
              const existingCustomer = await stripe.customers.retrieve(stripeCustomerId);

              if ("deleted" in existingCustomer && existingCustomer.deleted) {
                stripeCustomerId = undefined;
                await updateUserStripeCustomerId(ctx.user.id, null);
              } else {
                await stripe.customers.update(stripeCustomerId, {
                  email: customerEmail,
                  name: input.customerName || user.name || undefined,
                  phone: customerPhone,
                  metadata: {
                    user_id: String(ctx.user.id),
                  },
                });
              }
            } catch (error) {
              if (!isMissingStripeCustomerError(error)) {
                throw error;
              }

              stripeCustomerId = undefined;
              await updateUserStripeCustomerId(ctx.user.id, null);
            }
          }

          if (!stripeCustomerId) {
            const customer = await stripe.customers.create({
              email: customerEmail,
              name: input.customerName || user.name || undefined,
              phone: customerPhone,
              metadata: {
                user_id: String(ctx.user.id),
              },
            });
            stripeCustomerId = customer.id;
            await updateUserStripeCustomerId(ctx.user.id, customer.id);
          }

          const checkoutSession = await stripe.checkout.sessions.create({
            mode: "payment",
            ui_mode: "embedded_page" as never,
            redirect_on_completion: "always",
            return_url: `${origin}/cuenta?checkout=success&booking=${booking.publicReference}&session_id={CHECKOUT_SESSION_ID}`,
            allow_promotion_codes: true,
            line_items: buildCheckoutLineItems({ tour, session, party }),
            customer: stripeCustomerId,
            customer_email: stripeCustomerId ? undefined : customerEmail,
            client_reference_id: ctx.user.id.toString(),
            metadata: {
              booking_id: String(booking.id),
              user_id: String(ctx.user.id),
              customer_email: customerEmail,
              customer_name: input.customerName || user.name || "",
              customer_phone: customerPhone,
              session_id: String(session.id),
              tour_slug: tour.slug,
              adults: String(party.adults),
              kids: String(party.kids),
              babies: String(party.babies),
            },
          });

          if (!checkoutSession.client_secret) {
            throw new Error("Stripe no devolvió el client secret de la sesión embebida.");
          }

          await updateBooking(booking.id, { stripeCheckoutSessionId: checkoutSession.id });

          return {
            bookingReference: booking.publicReference,
            checkoutSessionId: checkoutSession.id,
            clientSecret: checkoutSession.client_secret,
            tourSlug: tour.slug,
          };
        } catch (error) {
          await releaseSessionCapacity(session.id, attendeeCount);
          await updateBooking(booking.id, { status: "canceled_no_refund" });
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: error instanceof Error ? error.message : "No se pudo iniciar el pago.",
          });
        }
      }),
    requestCancellation: protectedProcedure
      .input(
        z.object({
          bookingId: z.number().int().positive(),
          reason: z.string().trim().max(1000).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const booking = await getBookingById(input.bookingId);
        if (!booking || booking.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Reserva no encontrada." });
        }
        if (booking.status !== "confirmed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Esta reserva no puede cancelarse en su estado actual.",
          });
        }

        const [tour, session, user] = await Promise.all([
          getTourById(booking.tourId),
          getSessionById(booking.sessionId),
          getUserById(booking.userId),
        ]);
        if (!tour || !session || !user) {
          throw new TRPCError({ code: "NOT_FOUND", message: "No se pudo procesar la cancelación." });
        }

        const eligibleForRefund = isEligibleForFreeCancellation(
          session.startsAtUtcMs,
          tour.freeCancellationHours,
        );

        if (eligibleForRefund) {
          const refund = await createStripeRefundForBooking(booking, {
            refundSource: "customer_self_service",
          });

          await createCancellationRecord({
            bookingId: booking.id,
            requestedByUserId: booking.userId,
            requestReason: input.reason,
            eligibleForRefund: 1,
            refundStatus: refund.refundStatus,
            refundAmountCents: refund.refundAmountCents,
            stripeRefundId: refund.stripeRefundId,
            resolvedAt: new Date(),
          });
          await updateBooking(booking.id, { status: "canceled_refunded" });
          await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);

          if (booking.customerEmail) {
            await sendCustomerEmail({
              bookingId: booking.id,
              userId: booking.userId,
              recipient: booking.customerEmail,
              subject: `Reembolso procesado: ${tour.name}`,
              eventType: "refund_processed",
              html: renderBrandedEmail({
                title: `Reembolso procesado: ${tour.name}`,
                greetingName: booking.customerName || user.name || "viajero",
                introHtml: `<p>Tu reserva para <strong>${tour.name}</strong> del ${bookingDateLabel(session.startsAtUtcMs)} ha sido cancelada con reembolso completo.</p>`,
                details: [
                  { label: "Referencia", value: booking.publicReference },
                  { label: "Asistentes", value: formatBookingPartyLabel(getBookingParty(booking)) },
                  { label: "Importe reembolsado", value: `US$ ${(refund.refundAmountCents / 100).toFixed(2)}` },
                ],
              }),
            });
          }

          await sendOwnerEmail({
            bookingId: booking.id,
            userId: booking.userId,
            recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
            subject: `Reembolso procesado: ${tour.name}`,
            eventType: "owner_refund_processed",
            html: buildOwnerRefundProcessedEmailHtml({
              customerName: booking.customerName || user.name || "Cliente sin nombre",
              customerEmail: booking.customerEmail,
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
              refundAmountCents: refund.refundAmountCents,
              requestReason: input.reason,
            }),
          });

          await notifyOwnerAboutBooking(
            `Reserva cancelada con reembolso: ${tour.name}`,
            `La reserva ${booking.publicReference} recibió un reembolso completo por cancelación con más de 24 horas de antelación.`,
            booking.id,
            booking.userId,
          );

          return { refunded: true, requestOnly: false };
        }

        await createCancellationRecord({
          bookingId: booking.id,
          requestedByUserId: booking.userId,
          requestReason: input.reason,
          eligibleForRefund: 0,
          refundStatus: "not_applicable",
        });
        await updateBooking(booking.id, { status: "cancellation_requested" });

        if (booking.customerEmail) {
          await sendCustomerEmail({
            bookingId: booking.id,
            userId: booking.userId,
            recipient: booking.customerEmail,
            subject: `Solicitud de cancelación recibida: ${tour.name}`,
            eventType: "cancellation_requested",
            html: renderBrandedEmail({
              title: `Solicitud de cancelación recibida: ${tour.name}`,
              greetingName: booking.customerName || user.name || "viajero",
              introHtml: `<p>Hemos recibido tu solicitud de cancelación para <strong>${tour.name}</strong>. Como faltan menos de 24 horas para la salida, esta solicitud no genera reembolso automático.</p>`,
              details: [
                { label: "Referencia", value: booking.publicReference },
                { label: "Asistentes", value: formatBookingPartyLabel(getBookingParty(booking)) },
                { label: "Fecha de la salida", value: bookingDateLabel(session.startsAtUtcMs) },
              ],
            }),
          });
        }

        await sendOwnerEmail({
          bookingId: booking.id,
          userId: booking.userId,
          recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
          subject: `Solicitud de cancelación recibida: ${tour.name}`,
          eventType: "owner_cancellation_requested",
          html: buildOwnerCancellationRequestedEmailHtml({
            customerName: booking.customerName || user.name || "Cliente sin nombre",
            customerEmail: booking.customerEmail,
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
            requestReason: input.reason,
          }),
        });

        await notifyOwnerAboutBooking(
          `Solicitud de cancelación sin reembolso: ${tour.name}`,
          `La reserva ${booking.publicReference} ha solicitado cancelación dentro de las 24 horas previas.`,
          booking.id,
          booking.userId,
        );

        return { refunded: false, requestOnly: true };
      }),
  }),
  reviews: router({
    featured: publicProcedure.query(async () => {
      const reviewRecords = await listRecentReviews(3);
      const featured = [];

      for (const review of reviewRecords) {
        const [tour, publicReview] = await Promise.all([
          getTourById(review.tourId),
          buildPublicReview(review),
        ]);

        if (!tour || tour.isPublished !== 1) {
          continue;
        }

        featured.push({
          ...publicReview,
          tourName: tour.name,
          tourSlug: tour.slug,
        });
      }

      return featured;
    }),
    create: protectedProcedure
      .input(
        z.object({
          bookingId: z.number().int().positive(),
          rating: z.number().int().min(1).max(5),
          comment: z.string().trim().min(20).max(1200),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const booking = await getBookingById(input.bookingId);
        if (!booking || booking.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Reserva no encontrada." });
        }

        const [tour, session, existingReview] = await Promise.all([
          getTourById(booking.tourId),
          getSessionById(booking.sessionId),
          getReviewByUserAndTour(ctx.user.id, booking.tourId),
        ]);

        if (!tour || !session) {
          throw new TRPCError({ code: "NOT_FOUND", message: "No se encontró la información del tour asociado a la reserva." });
        }

        const reviewEligibility = getReviewEligibility({
          bookingStatus: booking.status,
          paidAt: booking.paidAt,
          sessionEndsAtUtcMs: session.endsAtUtcMs,
          hasExistingReview: Boolean(existingReview),
        });

        if (!reviewEligibility.canLeaveReview) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: getReviewEligibilityMessage(reviewEligibility.reason),
          });
        }

        const created = await createReview({
          userId: ctx.user.id,
          tourId: booking.tourId,
          bookingId: booking.id,
          rating: input.rating,
          comment: input.comment,
        });

        return {
          review: await buildPublicReview(created),
          summary: await buildTourReviewSummary(booking.tourId),
        };
      }),
  }),
  admin: router({
    dashboard: adminProcedure.query(async () => {
      const [sessions, bookingRecords, cancellations] = await Promise.all([
        listAdminSessions(),
        listBookingsForAdmin(),
        listCancellationRequests(),
      ]);
      return {
        sessions,
        bookings: await enrichBookings(bookingRecords),
        cancellations,
      };
    }),
    createCustomPaymentLink: adminProcedure
      .input(
        z.object({
          amountCents: z.number().int().min(50).max(500000),
          description: z.string().trim().min(3).max(160),
          customerEmail: z.string().trim().email().max(320).optional().or(z.literal("")),
          customerName: z.string().trim().max(120).optional().or(z.literal("")),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const stripe = getStripeClient();
        const origin = getOrigin(ctx.req);
        const checkoutSession = await stripe.checkout.sessions.create({
          mode: "payment",
          success_url: `${origin}/admin/resumen?customPayment=success`,
          cancel_url: `${origin}/admin/resumen?customPayment=cancelled`,
          allow_promotion_codes: false,
          billing_address_collection: "auto",
          customer_email: input.customerEmail || undefined,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "usd",
                unit_amount: input.amountCents,
                product_data: {
                  name: input.description,
                },
              },
            },
          ],
          metadata: {
            created_by_user_id: String(ctx.user.id),
            created_by_name: ctx.user.name || "Administrador",
            custom_payment: "true",
            customer_name: input.customerName || "",
            customer_email: input.customerEmail || "",
          },
        });

        if (!checkoutSession.url) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Stripe no devolvió una URL válida para el cobro personalizado.",
          });
        }

        return {
          url: checkoutSession.url,
          paymentReference: checkoutSession.id,
        };
      }),
    createSession: adminProcedure
      .input(sessionInputSchema)
      .mutation(async ({ ctx, input }) => {
        const dateKey = sessionDateKey(input.startsAtUtcMs);
        if (await isScheduleDateBlocked(dateKey)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "La fecha seleccionada está bloqueada por administración y no admite nuevas reservas.",
          });
        }

        return createSession({
          ...input,
          status: "scheduled",
          bookedAttendees: 0,
          createdByUserId: ctx.user.id,
        });
      }),
    updateSession: adminProcedure
      .input(sessionInputSchema.extend({ sessionId: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        return updateSession(input.sessionId, {
          tourId: input.tourId,
          startsAtUtcMs: input.startsAtUtcMs,
          endsAtUtcMs: input.endsAtUtcMs,
          maxAttendees: input.maxAttendees,
          priceOverrideCents: input.priceOverrideCents ?? null,
          meetingPointOverride: input.meetingPointOverride ?? null,
        });
      }),
    cancelSession: adminProcedure
      .input(
        z.object({
          sessionId: z.number().int().positive(),
          reason: z.string().trim().max(1000).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const cancelReason = input.reason ?? "Cancelada por administración";
        const updatedSession = await updateSession(input.sessionId, {
          status: "canceled",
          cancelReason,
        });
        const refundSummary = updatedSession
          ? await processAdminCanceledSessionBookings({
              sessions: [updatedSession],
              actorUserId: ctx.user.id,
              reason: cancelReason,
            })
          : {
              affectedBookingCount: 0,
              refundedBookingCount: 0,
              canceledPendingBookingCount: 0,
            };

        return {
          ...updatedSession,
          ...refundSummary,
        };
      }),
    cancelDates: adminProcedure
      .input(
        z.object({
          dateKeys: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1),
          reason: z.string().trim().max(1000).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const uniqueDateKeys = Array.from(new Set(input.dateKeys));
        const cancelReason = input.reason ?? "Fecha bloqueada por administración";
        const sessions = await listAdminSessions();
        const targetSessions = sessions.filter(
          session => uniqueDateKeys.includes(sessionDateKey(session.startsAtUtcMs)) && session.status !== "canceled",
        );

        const canceledSessions = await Promise.all(
          targetSessions.map(session =>
            updateSession(session.id, {
              status: "canceled",
              cancelReason,
            }),
          ),
        );

        const refundSummary = await processAdminCanceledSessionBookings({
          sessions: canceledSessions.filter(Boolean),
          actorUserId: ctx.user.id,
          reason: cancelReason,
        });
        const blockedDates = await blockScheduleDates(uniqueDateKeys, ctx.user.id, input.reason ?? null);

        return {
          affectedDateCount: uniqueDateKeys.length,
          canceledSessionCount: targetSessions.length,
          blockedDateCount: blockedDates.length,
          dateKeys: uniqueDateKeys,
          ...refundSummary,
        };
      }),
    resolveCancellation: adminProcedure
      .input(
        z.object({
          cancellationId: z.number().int().positive(),
          approve: z.boolean(),
          adminNotes: z.string().trim().max(1000).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const cancellation = await getCancellationById(input.cancellationId);
        if (!cancellation) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Solicitud de cancelación no encontrada." });
        }
        const booking = await getBookingById(cancellation.bookingId);
        if (!booking) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Reserva no encontrada." });
        }

        if (!input.approve) {
          await updateCancellation(cancellation.id, {
            adminNotes: input.adminNotes,
            resolvedAt: new Date(),
          });
          await updateBooking(booking.id, { status: "confirmed" });
          return { approved: false };
        }

        if (cancellation.eligibleForRefund) {
          const refund: Awaited<ReturnType<typeof createStripeRefundForBooking>> = cancellation.stripeRefundId
            ? {
                stripeRefundId: cancellation.stripeRefundId,
                refundStatus: cancellation.refundStatus === "succeeded" ? "succeeded" : "pending",
                refundAmountCents: cancellation.refundAmountCents ?? booking.totalPriceCents,
              }
            : await createStripeRefundForBooking(booking, {
                cancellationId: cancellation.id,
                refundSource: "admin_approved_cancellation",
              });

          await updateCancellation(cancellation.id, {
            adminNotes: input.adminNotes,
            resolvedAt: new Date(),
            refundStatus: refund.refundStatus,
            refundAmountCents: refund.refundAmountCents,
            stripeRefundId: refund.stripeRefundId,
          });
          await updateBooking(booking.id, { status: "canceled_refunded" });
          await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);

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
              subject: `Reembolso procesado: ${tour.name}`,
              eventType: "refund_processed",
              html: renderBrandedEmail({
                title: `Reembolso procesado: ${tour.name}`,
                greetingName: booking.customerName || user.name || "viajero",
                introHtml: `<p>Tu solicitud de cancelación para <strong>${tour.name}</strong> del ${bookingDateLabel(session.startsAtUtcMs)} ha sido aprobada y el reembolso ya fue solicitado en Stripe.</p>`,
                details: [
                  { label: "Referencia", value: booking.publicReference },
                  { label: "Asistentes", value: formatBookingPartyLabel(getBookingParty(booking)) },
                  { label: "Importe reembolsado", value: `US$ ${(refund.refundAmountCents / 100).toFixed(2)}` },
                ],
              }),
            });
          }

          if (tour && session && user) {
            await sendOwnerEmail({
              bookingId: booking.id,
              userId: booking.userId,
              recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
              subject: `Reembolso procesado: ${tour.name}`,
              eventType: "owner_refund_processed",
              html: buildOwnerRefundProcessedEmailHtml({
                customerName: booking.customerName || user.name || "Cliente sin nombre",
                customerEmail: booking.customerEmail,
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
                refundAmountCents: refund.refundAmountCents,
                requestReason: cancellation.requestReason,
                adminNotes: input.adminNotes,
              }),
            });
          }

          return { approved: true, refunded: true };
        }

        await updateCancellation(cancellation.id, {
          adminNotes: input.adminNotes,
          resolvedAt: new Date(),
        });
        await updateBooking(booking.id, { status: "canceled_no_refund" });
        await releaseSessionCapacity(booking.sessionId, booking.attendeeCount);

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
            subject: `Cancelación aprobada sin reembolso: ${tour.name}`,
            eventType: "cancellation_approved_without_refund",
            html: renderBrandedEmail({
              title: `Cancelación aprobada sin reembolso: ${tour.name}`,
              greetingName: booking.customerName || user.name || "viajero",
              introHtml: `<p>Tu solicitud de cancelación para <strong>${tour.name}</strong> del ${bookingDateLabel(session.startsAtUtcMs)} ha sido aprobada. Según la política vigente, no corresponde reembolso al haberse solicitado dentro de las 24 horas previas.</p>`,
              details: [
                { label: "Referencia", value: booking.publicReference },
                { label: "Asistentes", value: formatBookingPartyLabel(getBookingParty(booking)) },
                { label: "Importe", value: `US$ ${(booking.totalPriceCents / 100).toFixed(2)}` },
              ],
            }),
          });
        }

        if (tour && session && user) {
          await sendOwnerEmail({
            bookingId: booking.id,
            userId: booking.userId,
            recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
            subject: `Cancelación aprobada sin reembolso: ${tour.name}`,
            eventType: "owner_cancellation_approved_without_refund",
            html: buildOwnerCancellationApprovedWithoutRefundEmailHtml({
              customerName: booking.customerName || user.name || "Cliente sin nombre",
              customerEmail: booking.customerEmail,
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
              requestReason: cancellation.requestReason,
              adminNotes: input.adminNotes,
            }),
          });
        }

        return { approved: true, refunded: false };
      }),
  }),
});

export type AppRouter = typeof appRouter;
