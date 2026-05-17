import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const adminDbMocks = vi.hoisted(() => ({
  blockScheduleDates: vi.fn(),
  createCancellationRecord: vi.fn(),
  createSession: vi.fn(),
  getTourById: vi.fn(),
  getUserById: vi.fn(),
  isScheduleDateBlocked: vi.fn(),
  listAdminSessions: vi.fn(),
  listBookingsForAdmin: vi.fn(),
  listCancellationRequests: vi.fn(),
  releaseSessionCapacity: vi.fn(),
  updateBooking: vi.fn(),
  updateCancellation: vi.fn(),
  updateSession: vi.fn(),
}));

const stripeMocks = vi.hoisted(() => ({
  checkoutSessionsCreate: vi.fn(),
  refundsCreate: vi.fn(),
}));

const notificationMocks = vi.hoisted(() => ({
  OWNER_BOOKING_NOTIFICATION_RECIPIENT: "moisaza@gmail.com",
  notifyOwnerAboutBooking: vi.fn(),
  sendCustomerEmail: vi.fn(),
  sendOwnerEmail: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...adminDbMocks,
  };
});

vi.mock("./notifications", () => notificationMocks);

vi.mock("./stripe", () => ({
  getStripeClient: () => ({
    checkout: {
      sessions: {
        create: stripeMocks.checkoutSessionsCreate,
      },
    },
    refunds: {
      create: stripeMocks.refundsCreate,
    },
  }),
}));

import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(role: AuthenticatedUser["role"]): TrpcContext {
  return {
    user: {
      id: 7,
      openId: "user-open-id",
      email: "traveler@example.com",
      name: "Traveler",
      loginMethod: "manus",
      role,
      stripeCustomerId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {
        origin: "https://bostontour-gymiweva.manus.space",
      },
    } as TrpcContext["req"],
    res: {
      clearCookie: () => undefined,
    } as TrpcContext["res"],
  };
}

describe("admin router permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminDbMocks.blockScheduleDates.mockResolvedValue([]);
    adminDbMocks.createCancellationRecord.mockResolvedValue({ id: 301 });
    adminDbMocks.createSession.mockResolvedValue({ id: 900 });
    adminDbMocks.getTourById.mockResolvedValue({
      id: 1,
      name: "Visita guiada por Boston",
      slug: "visita-guiada-por-boston",
      meetingPoint: "Boston Common",
      freeCancellationHours: 24,
    });
    adminDbMocks.getUserById.mockResolvedValue({
      id: 70,
      name: "Lucía Gómez",
      email: "lucia@example.com",
    });
    adminDbMocks.isScheduleDateBlocked.mockResolvedValue(false);
    adminDbMocks.listAdminSessions.mockResolvedValue([]);
    adminDbMocks.listBookingsForAdmin.mockResolvedValue([]);
    adminDbMocks.listCancellationRequests.mockResolvedValue([]);
    adminDbMocks.releaseSessionCapacity.mockResolvedValue(undefined);
    adminDbMocks.updateBooking.mockResolvedValue(undefined);
    adminDbMocks.updateCancellation.mockResolvedValue(undefined);
    adminDbMocks.updateSession.mockImplementation(async (sessionId: number, values: Record<string, unknown>) => ({
      id: sessionId,
      tourId: 1,
      startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z"),
      endsAtUtcMs: Date.parse("2026-04-20T15:30:00.000Z"),
      maxAttendees: 18,
      bookedAttendees: 6,
      priceOverrideCents: null,
      meetingPointOverride: null,
      ...values,
    }));
    notificationMocks.notifyOwnerAboutBooking.mockResolvedValue(true);
    notificationMocks.sendCustomerEmail.mockResolvedValue({ delivered: true, skipped: false });
    notificationMocks.sendOwnerEmail.mockResolvedValue({ delivered: true, skipped: false });
    stripeMocks.checkoutSessionsCreate.mockResolvedValue({
      id: "cs_test_custom_payment",
      url: "https://checkout.stripe.com/c/pay/cs_test_custom_payment",
    });
    stripeMocks.refundsCreate.mockResolvedValue({
      id: "re_test_123",
      status: "succeeded",
      amount: 15000,
    });
  });

  it("rejects dashboard access for non-admin users", async () => {
    const caller = appRouter.createCaller(createContext("user"));

    await expect(caller.admin.dashboard()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("creates a custom Stripe payment link for special admin charges", async () => {
    const caller = appRouter.createCaller(createContext("admin"));

    const result = await caller.admin.createCustomPaymentLink({
      amountCents: 27500,
      description: "Tour privado de día completo",
      customerEmail: "vip@example.com",
      customerName: "Cliente VIP",
    });

    expect(stripeMocks.checkoutSessionsCreate).toHaveBeenCalledWith({
      mode: "payment",
      success_url: "https://bostontour-gymiweva.manus.space/admin/resumen?customPayment=success",
      cancel_url: "https://bostontour-gymiweva.manus.space/admin/resumen?customPayment=cancelled",
      allow_promotion_codes: false,
      billing_address_collection: "auto",
      customer_email: "vip@example.com",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 27500,
            product_data: {
              name: "Tour privado de día completo",
            },
          },
        },
      ],
      metadata: {
        created_by_user_id: "7",
        created_by_name: "Traveler",
        custom_payment: "true",
        customer_name: "Cliente VIP",
        customer_email: "vip@example.com",
      },
    });
    expect(result).toEqual({
      url: "https://checkout.stripe.com/c/pay/cs_test_custom_payment",
      paymentReference: "cs_test_custom_payment",
    });
  });

  it("cancels a single session and automatically refunds paid bookings while releasing pending holds", async () => {
    const caller = appRouter.createCaller(createContext("admin"));

    adminDbMocks.listBookingsForAdmin.mockResolvedValue([
      {
        id: 501,
        userId: 70,
        tourId: 1,
        sessionId: 101,
        publicReference: "BOS-SESSION-1",
        attendeeCount: 2,
        adults: 2,
        kids: 0,
        babies: 0,
        totalPriceCents: 15000,
        currency: "USD",
        status: "confirmed",
        customerName: "Lucía Gómez",
        customerEmail: "lucia@example.com",
        customerPhone: "+1 617-555-0100",
        attendeeNotes: "Vamos con tiempo.",
        stripeCheckoutSessionId: "cs_live_101",
        stripePaymentIntentId: "pi_live_101",
        paidAt: new Date("2026-04-18T14:10:00.000Z"),
        createdAt: new Date("2026-04-18T14:00:00.000Z"),
        updatedAt: new Date("2026-04-18T14:10:00.000Z"),
      },
      {
        id: 502,
        userId: 71,
        tourId: 1,
        sessionId: 101,
        publicReference: "BOS-SESSION-2",
        attendeeCount: 1,
        adults: 1,
        kids: 0,
        babies: 0,
        totalPriceCents: 7500,
        currency: "USD",
        status: "pending_payment",
        customerName: "Pendiente",
        customerEmail: "pendiente@example.com",
        customerPhone: null,
        attendeeNotes: null,
        stripeCheckoutSessionId: "cs_pending_101",
        stripePaymentIntentId: null,
        paidAt: null,
        createdAt: new Date("2026-04-18T15:00:00.000Z"),
        updatedAt: new Date("2026-04-18T15:00:00.000Z"),
      },
    ]);

    const result = await caller.admin.cancelSession({
      sessionId: 101,
      reason: "Cancelada por tormenta.",
    });

    expect(adminDbMocks.updateSession).toHaveBeenCalledWith(101, {
      status: "canceled",
      cancelReason: "Cancelada por tormenta.",
    });
    expect(stripeMocks.refundsCreate).toHaveBeenCalledWith({
      payment_intent: "pi_live_101",
      reason: "requested_by_customer",
      metadata: {
        booking_id: "501",
        user_id: "70",
        refund_source: "admin_session_cancellation",
      },
    });
    expect(adminDbMocks.createCancellationRecord).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 501,
      requestedByUserId: 7,
      requestReason: "Cancelada por tormenta.",
      eligibleForRefund: 1,
      refundStatus: "succeeded",
      refundAmountCents: 15000,
      stripeRefundId: "re_test_123",
      adminNotes: "Cancelada por tormenta.",
      resolvedAt: expect.any(Date),
    }));
    expect(adminDbMocks.updateBooking).toHaveBeenCalledWith(501, { status: "canceled_refunded" });
    expect(adminDbMocks.updateBooking).toHaveBeenCalledWith(502, { status: "canceled_no_refund" });
    expect(adminDbMocks.releaseSessionCapacity).toHaveBeenCalledWith(101, 2);
    expect(adminDbMocks.releaseSessionCapacity).toHaveBeenCalledWith(101, 1);
    expect(notificationMocks.sendCustomerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 501,
      recipient: "lucia@example.com",
      eventType: "refund_processed",
    }));
    expect(notificationMocks.sendOwnerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 501,
      recipient: "moisaza@gmail.com",
      eventType: "owner_refund_processed",
    }));
    expect(result).toMatchObject({
      id: 101,
      status: "canceled",
      cancelReason: "Cancelada por tormenta.",
      affectedBookingCount: 2,
      refundedBookingCount: 1,
      canceledPendingBookingCount: 1,
    });
  });

  it("cancels every active session that belongs to the selected dates, blocks those dates, and refunds affected bookings", async () => {
    const caller = appRouter.createCaller(createContext("admin"));

    adminDbMocks.listAdminSessions.mockResolvedValue([
      {
        id: 101,
        tourId: 1,
        startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-20T15:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 6,
        status: "scheduled",
        cancelReason: null,
        priceOverrideCents: null,
        meetingPointOverride: null,
      },
      {
        id: 102,
        tourId: 2,
        startsAtUtcMs: Date.parse("2026-04-21T16:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-21T17:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 9,
        status: "sold_out",
        cancelReason: null,
        priceOverrideCents: null,
        meetingPointOverride: "MIT Welcome Center",
      },
      {
        id: 103,
        tourId: 2,
        startsAtUtcMs: Date.parse("2026-04-21T19:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-21T20:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 0,
        status: "canceled",
        cancelReason: "Ya cancelada",
        priceOverrideCents: null,
        meetingPointOverride: null,
      },
      {
        id: 104,
        tourId: 3,
        startsAtUtcMs: Date.parse("2026-04-22T14:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-22T15:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 2,
        status: "scheduled",
        cancelReason: null,
        priceOverrideCents: null,
        meetingPointOverride: null,
      },
    ]);
    adminDbMocks.listBookingsForAdmin.mockResolvedValue([
      {
        id: 601,
        userId: 70,
        tourId: 1,
        sessionId: 101,
        publicReference: "BOS-DATE-1",
        attendeeCount: 2,
        adults: 2,
        kids: 0,
        babies: 0,
        totalPriceCents: 15000,
        currency: "USD",
        status: "confirmed",
        customerName: "Lucía Gómez",
        customerEmail: "lucia@example.com",
        customerPhone: "+1 617-555-0100",
        attendeeNotes: null,
        stripeCheckoutSessionId: "cs_live_201",
        stripePaymentIntentId: "pi_live_201",
        paidAt: new Date("2026-04-18T14:10:00.000Z"),
        createdAt: new Date("2026-04-18T14:00:00.000Z"),
        updatedAt: new Date("2026-04-18T14:10:00.000Z"),
      },
      {
        id: 602,
        userId: 71,
        tourId: 2,
        sessionId: 102,
        publicReference: "MIT-DATE-1",
        attendeeCount: 3,
        adults: 2,
        kids: 1,
        babies: 0,
        totalPriceCents: 22500,
        currency: "USD",
        status: "cancellation_requested",
        customerName: "Carlos Díaz",
        customerEmail: "carlos@example.com",
        customerPhone: "+1 617-555-0199",
        attendeeNotes: "Hay un menor en el grupo.",
        stripeCheckoutSessionId: "cs_live_202",
        stripePaymentIntentId: "pi_live_202",
        paidAt: new Date("2026-04-18T15:10:00.000Z"),
        createdAt: new Date("2026-04-18T15:00:00.000Z"),
        updatedAt: new Date("2026-04-18T15:10:00.000Z"),
      },
    ]);
    adminDbMocks.getTourById.mockImplementation(async (tourId: number) =>
      tourId === 2
        ? {
            id: 2,
            name: "Visita guiada por el MIT",
            slug: "visita-guiada-por-el-mit",
            meetingPoint: "77 Massachusetts Ave, Cambridge, MA",
            freeCancellationHours: 24,
          }
        : {
            id: 1,
            name: "Visita guiada por Boston",
            slug: "visita-guiada-por-boston",
            meetingPoint: "Boston Common",
            freeCancellationHours: 24,
          },
    );
    adminDbMocks.blockScheduleDates.mockResolvedValue([
      { id: 1, dateKey: "2026-04-20" },
      { id: 2, dateKey: "2026-04-21" },
    ]);
    stripeMocks.refundsCreate
      .mockResolvedValueOnce({ id: "re_test_201", status: "succeeded", amount: 15000 })
      .mockResolvedValueOnce({ id: "re_test_202", status: "succeeded", amount: 22500 });

    const result = await caller.admin.cancelDates({
      dateKeys: ["2026-04-20", "2026-04-21", "2026-04-21"],
      reason: "Bloqueadas por mantenimiento operativo.",
    });

    expect(adminDbMocks.updateSession).toHaveBeenCalledTimes(2);
    expect(adminDbMocks.updateSession).toHaveBeenNthCalledWith(1, 101, {
      status: "canceled",
      cancelReason: "Bloqueadas por mantenimiento operativo.",
    });
    expect(adminDbMocks.updateSession).toHaveBeenNthCalledWith(2, 102, {
      status: "canceled",
      cancelReason: "Bloqueadas por mantenimiento operativo.",
    });
    expect(adminDbMocks.blockScheduleDates).toHaveBeenCalledWith(
      ["2026-04-20", "2026-04-21"],
      7,
      "Bloqueadas por mantenimiento operativo.",
    );
    expect(stripeMocks.refundsCreate).toHaveBeenCalledTimes(2);
    expect(adminDbMocks.updateBooking).toHaveBeenCalledWith(601, { status: "canceled_refunded" });
    expect(adminDbMocks.updateBooking).toHaveBeenCalledWith(602, { status: "canceled_refunded" });
    expect(result).toEqual({
      affectedDateCount: 2,
      canceledSessionCount: 2,
      blockedDateCount: 2,
      dateKeys: ["2026-04-20", "2026-04-21"],
      affectedBookingCount: 2,
      refundedBookingCount: 2,
      canceledPendingBookingCount: 0,
    });
  });

  it("rejects manual session creation on an administratively blocked date", async () => {
    const caller = appRouter.createCaller(createContext("admin"));
    adminDbMocks.isScheduleDateBlocked.mockResolvedValue(true);

    await expect(
      caller.admin.createSession({
        tourId: 1,
        startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-20T15:30:00.000Z"),
        maxAttendees: 18,
        priceOverrideCents: null,
        meetingPointOverride: null,
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "La fecha seleccionada está bloqueada por administración y no admite nuevas reservas.",
    });

    expect(adminDbMocks.createSession).not.toHaveBeenCalled();
  });
});
