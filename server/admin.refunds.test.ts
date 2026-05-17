import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const refundDbMocks = vi.hoisted(() => ({
  createCancellationRecord: vi.fn(),
  getCancellationById: vi.fn(),
  getBookingById: vi.fn(),
  updateCancellation: vi.fn(),
  updateBooking: vi.fn(),
  releaseSessionCapacity: vi.fn(),
  getTourById: vi.fn(),
  getSessionById: vi.fn(),
  getUserById: vi.fn(),
}));

const stripeRefundCreate = vi.hoisted(() => vi.fn());

const notificationMocks = vi.hoisted(() => ({
  OWNER_BOOKING_NOTIFICATION_RECIPIENT: "moisaza@gmail.com",
  sendCustomerEmail: vi.fn(),
  sendOwnerEmail: vi.fn(),
  notifyOwnerAboutBooking: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...refundDbMocks,
  };
});

vi.mock("./stripe", () => ({
  getStripeClient: () => ({
    refunds: {
      create: stripeRefundCreate,
    },
  }),
}));

vi.mock("./notifications", () => notificationMocks);

import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(role: AuthenticatedUser["role"]): TrpcContext {
  return {
    user: {
      id: 99,
      openId: "admin-open-id",
      email: "admin@example.com",
      name: "Admin",
      loginMethod: "manus",
      role,
      stripeCustomerId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => undefined,
    } as TrpcContext["res"],
  };
}

describe("admin refundable cancellations", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    refundDbMocks.createCancellationRecord.mockResolvedValue({ id: 71 });
    refundDbMocks.updateCancellation.mockResolvedValue({ id: 41 });
    refundDbMocks.updateBooking.mockResolvedValue({ id: 5001 });
    refundDbMocks.releaseSessionCapacity.mockResolvedValue(undefined);
    notificationMocks.sendCustomerEmail.mockResolvedValue(undefined);
    notificationMocks.sendOwnerEmail.mockResolvedValue({ delivered: true, skipped: false });
    notificationMocks.notifyOwnerAboutBooking.mockResolvedValue(true);
  });

  it("creates a Stripe refund and persists the refund state when an admin approves a refundable cancellation", async () => {
    const caller = appRouter.createCaller(createContext("admin"));

    refundDbMocks.getCancellationById.mockResolvedValue({
      id: 41,
      bookingId: 5001,
      requestedByUserId: 7,
      requestReason: "Cambio de plan",
      eligibleForRefund: 1,
      refundStatus: "pending",
      refundAmountCents: null,
      stripeRefundId: null,
      adminNotes: null,
      requestedAt: new Date("2026-04-12T10:00:00.000Z"),
      resolvedAt: null,
      createdAt: new Date("2026-04-12T10:00:00.000Z"),
      updatedAt: new Date("2026-04-12T10:00:00.000Z"),
    });

    refundDbMocks.getBookingById.mockResolvedValue({
      id: 5001,
      userId: 7,
      tourId: 1,
      sessionId: 101,
      publicReference: "BOS-REFUND-1",
      attendeeCount: 2,
      adults: 2,
      kids: 0,
      babies: 0,
      totalPriceCents: 15000,
      currency: "USD",
      status: "cancellation_requested",
      customerName: "Lucía Gómez",
      customerEmail: null,
      customerPhone: null,
      attendeeNotes: null,
      stripeCheckoutSessionId: "cs_live_123",
      stripePaymentIntentId: "pi_live_123",
      paidAt: new Date("2026-04-10T14:05:00.000Z"),
      createdAt: new Date("2026-04-10T14:00:00.000Z"),
      updatedAt: new Date("2026-04-10T14:05:00.000Z"),
    });

    refundDbMocks.getTourById.mockResolvedValue({
      id: 1,
      name: "Visita guiada por Boston",
      slug: "visita-guiada-por-boston",
      meetingPoint: "Boston Common",
      freeCancellationHours: 24,
    });
    refundDbMocks.getSessionById.mockResolvedValue({
      id: 101,
      startsAtUtcMs: new Date("2026-04-20T14:00:00.000Z").getTime(),
      meetingPointOverride: null,
    });
    refundDbMocks.getUserById.mockResolvedValue({
      id: 7,
      name: "Lucía Gómez",
      email: "lucia@example.com",
    });

    stripeRefundCreate.mockResolvedValue({
      id: "re_live_123",
      status: "succeeded",
      amount: 15000,
    });

    const result = await caller.admin.resolveCancellation({
      cancellationId: 41,
      approve: true,
      adminNotes: "Reembolso aprobado por soporte.",
    });

    expect(stripeRefundCreate).toHaveBeenCalledWith({
      payment_intent: "pi_live_123",
      reason: "requested_by_customer",
      metadata: {
        booking_id: "5001",
        user_id: "7",
        refund_source: "admin_approved_cancellation",
        cancellation_id: "41",
      },
    });
    expect(refundDbMocks.updateCancellation).toHaveBeenCalledWith(41, {
      adminNotes: "Reembolso aprobado por soporte.",
      resolvedAt: expect.any(Date),
      refundStatus: "succeeded",
      refundAmountCents: 15000,
      stripeRefundId: "re_live_123",
    });
    expect(refundDbMocks.updateBooking).toHaveBeenCalledWith(5001, {
      status: "canceled_refunded",
    });
    expect(refundDbMocks.releaseSessionCapacity).toHaveBeenCalledWith(101, 2);
    expect(notificationMocks.sendOwnerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 5001,
      userId: 7,
      recipient: "moisaza@gmail.com",
      eventType: "owner_refund_processed",
      subject: expect.stringContaining("Visita guiada por Boston"),
      html: expect.stringContaining("BOS-REFUND-1"),
    }));
    expect(result).toEqual({ approved: true, refunded: true });
  });

  it("sends María Olga an owner email when a traveler requests a late cancellation without refund", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-19T09:00:00.000Z"));

    const caller = appRouter.createCaller(createContext("user"));

    refundDbMocks.getBookingById.mockResolvedValue({
      id: 6002,
      userId: 99,
      tourId: 2,
      sessionId: 202,
      publicReference: "BOS-CANCEL-2",
      attendeeCount: 3,
      adults: 2,
      kids: 1,
      babies: 0,
      totalPriceCents: 22500,
      currency: "USD",
      status: "confirmed",
      customerName: "Carlos Díaz",
      customerEmail: "carlos@example.com",
      customerPhone: "+1 617-555-0101",
      attendeeNotes: "Llegaremos unos minutos antes.",
      stripeCheckoutSessionId: "cs_live_456",
      stripePaymentIntentId: "pi_live_456",
      paidAt: new Date("2026-04-18T08:00:00.000Z"),
      createdAt: new Date("2026-04-18T07:50:00.000Z"),
      updatedAt: new Date("2026-04-18T08:00:00.000Z"),
    });
    refundDbMocks.getTourById.mockResolvedValue({
      id: 2,
      name: "Visita guiada por el MIT",
      slug: "visita-guiada-por-el-mit",
      meetingPoint: "77 Massachusetts Ave, Cambridge, MA",
      freeCancellationHours: 24,
    });
    refundDbMocks.getSessionById.mockResolvedValue({
      id: 202,
      startsAtUtcMs: new Date("2026-04-19T18:00:00.000Z").getTime(),
      meetingPointOverride: null,
    });
    refundDbMocks.getUserById.mockResolvedValue({
      id: 99,
      name: "Carlos Díaz",
      email: "carlos@example.com",
    });

    const result = await caller.bookings.requestCancellation({
      bookingId: 6002,
      reason: "Cambio de vuelo de último momento.",
    });

    expect(refundDbMocks.createCancellationRecord).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 6002,
      eligibleForRefund: 0,
      refundStatus: "not_applicable",
      requestReason: "Cambio de vuelo de último momento.",
    }));
    expect(refundDbMocks.updateBooking).toHaveBeenCalledWith(6002, {
      status: "cancellation_requested",
    });
    expect(notificationMocks.sendOwnerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 6002,
      userId: 99,
      recipient: "moisaza@gmail.com",
      eventType: "owner_cancellation_requested",
      subject: expect.stringContaining("Visita guiada por el MIT"),
      html: expect.stringContaining("Cambio de vuelo de último momento."),
    }));
    expect(result).toEqual({ refunded: false, requestOnly: true });
  });
});
