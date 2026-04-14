import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const refundDbMocks = vi.hoisted(() => ({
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
  sendCustomerEmail: vi.fn(),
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
    vi.clearAllMocks();
    refundDbMocks.updateCancellation.mockResolvedValue({ id: 41 });
    refundDbMocks.updateBooking.mockResolvedValue({ id: 5001 });
    refundDbMocks.releaseSessionCapacity.mockResolvedValue(undefined);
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
    expect(result).toEqual({ approved: true, refunded: true });
  });
});
