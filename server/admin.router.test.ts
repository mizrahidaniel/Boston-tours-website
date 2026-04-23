import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const adminDbMocks = vi.hoisted(() => ({
  blockScheduleDates: vi.fn(),
  createSession: vi.fn(),
  isScheduleDateBlocked: vi.fn(),
  listAdminSessions: vi.fn(),
  updateSession: vi.fn(),
}));

const stripeMocks = vi.hoisted(() => ({
  checkoutSessionsCreate: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...adminDbMocks,
  };
});

vi.mock("./stripe", () => ({
  getStripeClient: () => ({
    checkout: {
      sessions: {
        create: stripeMocks.checkoutSessionsCreate,
      },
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
    adminDbMocks.createSession.mockResolvedValue({ id: 900 });
    adminDbMocks.isScheduleDateBlocked.mockResolvedValue(false);
    stripeMocks.checkoutSessionsCreate.mockResolvedValue({
      id: "cs_test_custom_payment",
      url: "https://checkout.stripe.com/c/pay/cs_test_custom_payment",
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

  it("cancels every active session that belongs to the selected dates and persists those dates as blocked", async () => {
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
      },
    ]);

    adminDbMocks.updateSession.mockImplementation(async (sessionId: number, values: Record<string, unknown>) => ({
      id: sessionId,
      ...values,
    }));
    adminDbMocks.blockScheduleDates.mockResolvedValue([
      { id: 1, dateKey: "2026-04-20" },
      { id: 2, dateKey: "2026-04-21" },
    ]);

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
    expect(result).toEqual({
      affectedDateCount: 2,
      canceledSessionCount: 2,
      blockedDateCount: 2,
      dateKeys: ["2026-04-20", "2026-04-21"],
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
