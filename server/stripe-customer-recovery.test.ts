import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  createPendingBooking: vi.fn(),
  getSessionById: vi.fn(),
  getTourById: vi.fn(),
  getUserById: vi.fn(),
  releaseSessionCapacity: vi.fn(),
  reserveSessionCapacity: vi.fn(),
  updateBooking: vi.fn(),
  updateUserProfile: vi.fn(),
  updateUserStripeCustomerId: vi.fn(),
}));

const stripeMocks = vi.hoisted(() => ({
  checkoutSessionsCreate: vi.fn(),
  customersCreate: vi.fn(),
  customersRetrieve: vi.fn(),
  customersUpdate: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...dbMocks,
  };
});

vi.mock("./products", async () => {
  const actual = await vi.importActual<typeof import("./products")>("./products");
  return {
    ...actual,
    buildCheckoutLineItems: vi.fn(() => ([
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: 5000,
          product_data: {
            name: "Visita guiada por Boston",
          },
        },
      },
    ])),
    getCheckoutTotalAmount: vi.fn(() => 5000),
  };
});

vi.mock("./policies", async () => {
  const actual = await vi.importActual<typeof import("./policies")>("./policies");
  return {
    ...actual,
    isBookingOpen: vi.fn(() => true),
  };
});

vi.mock("./stripe", () => ({
  getStripeClient: () => ({
    customers: {
      create: (...args: unknown[]) => stripeMocks.customersCreate(...args),
      retrieve: (...args: unknown[]) => stripeMocks.customersRetrieve(...args),
      update: (...args: unknown[]) => stripeMocks.customersUpdate(...args),
    },
    checkout: {
      sessions: {
        create: (...args: unknown[]) => stripeMocks.checkoutSessionsCreate(...args),
      },
    },
  }),
}));

import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(userOverrides: Partial<AuthenticatedUser> = {}): TrpcContext {
  return {
    user: {
      id: 7,
      openId: "user-open-id",
      email: "traveler@example.com",
      name: "Traveler",
      phone: "6179013685",
      loginMethod: "manus",
      role: "user",
      stripeCustomerId: "cus_test_old_123",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...userOverrides,
    },
    req: {
      protocol: "https",
      headers: {
        origin: "https://www.bostonurbantours.com",
      },
    } as TrpcContext["req"],
    res: {
      clearCookie: () => undefined,
    } as TrpcContext["res"],
  };
}

describe("bookings.createCheckout Stripe customer recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    dbMocks.getSessionById.mockResolvedValue({
      id: 11,
      tourId: 3,
      startsAtUtcMs: Date.now() + 86_400_000,
      endsAtUtcMs: Date.now() + 91_800_000,
      maxAttendees: 20,
      bookedAttendees: 0,
      status: "scheduled",
      priceOverrideCents: null,
      meetingPointOverride: null,
    });
    dbMocks.getTourById.mockResolvedValue({
      id: 3,
      slug: "visita-guiada-boston",
      name: "Visita guiada por Boston",
      currency: "USD",
      basePriceCents: 5000,
      bookingCutoffHours: 3,
    });
    dbMocks.getUserById.mockResolvedValue({
      id: 7,
      openId: "user-open-id",
      email: "traveler@example.com",
      name: "Traveler",
      phone: "6179013685",
      loginMethod: "manus",
      role: "user",
      stripeCustomerId: "cus_test_old_123",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    });
    dbMocks.reserveSessionCapacity.mockResolvedValue(undefined);
    dbMocks.createPendingBooking.mockResolvedValue({
      id: 51,
      publicReference: "BOS-TEST123",
    });
    dbMocks.updateUserProfile.mockResolvedValue(undefined);
    dbMocks.updateUserStripeCustomerId.mockResolvedValue(undefined);
    dbMocks.updateBooking.mockResolvedValue(undefined);
    dbMocks.releaseSessionCapacity.mockResolvedValue(undefined);
  });

  it("recreates the Stripe customer when the stored ID no longer exists in live mode", async () => {
    const missingCustomerError = Object.assign(new Error("No such customer: 'cus_test_old_123'"), {
      code: "resource_missing",
      param: "customer",
    });

    stripeMocks.customersRetrieve.mockRejectedValue(missingCustomerError);
    stripeMocks.customersCreate.mockResolvedValue({
      id: "cus_live_new_456",
    });
    stripeMocks.checkoutSessionsCreate.mockResolvedValue({
      id: "cs_live_123",
      client_secret: "cs_live_123_secret_456",
    });

    const caller = appRouter.createCaller(createContext());
    const result = await caller.bookings.createCheckout({
      sessionId: 11,
      adults: 1,
      kids: 0,
      babies: 0,
      customerName: "Traveler",
      customerEmail: "traveler@example.com",
      customerPhone: "6179013685",
    });

    expect(stripeMocks.customersRetrieve).toHaveBeenCalledWith("cus_test_old_123");
    expect(dbMocks.updateUserStripeCustomerId).toHaveBeenNthCalledWith(1, 7, null);
    expect(stripeMocks.customersCreate).toHaveBeenCalledWith({
      email: "traveler@example.com",
      name: "Traveler",
      phone: "6179013685",
      metadata: {
        user_id: "7",
      },
    });
    expect(dbMocks.updateUserStripeCustomerId).toHaveBeenNthCalledWith(2, 7, "cus_live_new_456");
    expect(stripeMocks.checkoutSessionsCreate).toHaveBeenCalledWith(expect.objectContaining({
      customer: "cus_live_new_456",
      customer_email: undefined,
      client_reference_id: "7",
      ui_mode: "embedded_page",
    }));
    expect(result).toEqual({
      bookingReference: "BOS-TEST123",
      checkoutSessionId: "cs_live_123",
      clientSecret: "cs_live_123_secret_456",
      tourSlug: "visita-guiada-boston",
    });
    expect(dbMocks.releaseSessionCapacity).not.toHaveBeenCalled();
  });
});
