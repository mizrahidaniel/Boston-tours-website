import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const dbMocks = vi.hoisted(() => ({
  getBookingByCheckoutSessionId: vi.fn(),
  getSessionById: vi.fn(),
  getTourById: vi.fn(),
  getUserById: vi.fn(),
  releaseSessionCapacity: vi.fn(),
  updateBooking: vi.fn(),
}));

const notificationMocks = vi.hoisted(() => ({
  notifyOwnerAboutBooking: vi.fn(),
  sendCustomerEmail: vi.fn(),
  sendOwnerEmail: vi.fn(),
}));

const stripeMocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...dbMocks,
  };
});

vi.mock("./notifications", async () => {
  const actual = await vi.importActual<typeof import("./notifications")>("./notifications");
  return {
    ...actual,
    ...notificationMocks,
  };
});

vi.mock("./stripe", () => ({
  getStripeClient: () => ({
    webhooks: {
      constructEvent: (...args: unknown[]) => stripeMocks.constructEvent(...args),
    },
  }),
  requireStripeWebhookSecret: () => "whsec_test_123",
}));

import { handleStripeWebhook } from "./stripeWebhook";

describe("handleStripeWebhook paid totals", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    stripeMocks.constructEvent.mockReturnValue({
      id: "evt_live_paid_123",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_live_123",
          amount_total: 50,
          payment_intent: "pi_live_123",
        },
      },
    });

    dbMocks.getBookingByCheckoutSessionId.mockResolvedValue({
      id: 51,
      userId: 7,
      tourId: 3,
      sessionId: 11,
      status: "pending_payment",
      publicReference: "BOS-51",
      attendeeCount: 1,
      adults: 1,
      kids: 0,
      babies: 0,
      totalPriceCents: 5000,
      currency: "USD",
      customerName: "Daniel Mizrahi",
      customerEmail: "mizrahdaniel0@gmail.com",
      customerPhone: "6179013793",
      attendeeNotes: null,
      stripePaymentIntentId: null,
    });
    dbMocks.getTourById.mockResolvedValue({
      id: 3,
      name: "Visita guiada por Boston",
      meetingPoint: "Boston Common",
    });
    dbMocks.getSessionById.mockResolvedValue({
      id: 11,
      startsAtUtcMs: Date.UTC(2026, 3, 14, 15, 0, 0),
      meetingPointOverride: null,
    });
    dbMocks.getUserById.mockResolvedValue({
      id: 7,
      name: "Daniel Mizrahi",
    });
    dbMocks.updateBooking.mockResolvedValue(undefined);
    notificationMocks.sendCustomerEmail.mockResolvedValue(undefined);
    notificationMocks.sendOwnerEmail.mockResolvedValue(undefined);
    notificationMocks.notifyOwnerAboutBooking.mockResolvedValue(undefined);
  });

  it("stores and communicates the actual discounted amount paid from Stripe", async () => {
    const req = {
      body: Buffer.from("{}"),
      headers: {
        "stripe-signature": "t=1,v1=signature",
      },
    } as Request;

    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response;

    await handleStripeWebhook(req, res);

    expect(dbMocks.updateBooking).toHaveBeenCalledWith(51, expect.objectContaining({
      status: "confirmed",
      totalPriceCents: 50,
      stripePaymentIntentId: "pi_live_123",
    }));
    expect(notificationMocks.sendCustomerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 51,
      userId: 7,
      recipient: "mizrahdaniel0@gmail.com",
      html: expect.stringContaining("US$ 0.50"),
    }));
    expect(notificationMocks.sendOwnerEmail).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: 51,
      userId: 7,
      recipient: "moisaza@gmail.com",
      subject: expect.stringContaining("Visita guiada por Boston"),
    }));
    const ownerEmailPayload = notificationMocks.sendOwnerEmail.mock.calls[0]?.[0];
    expect(ownerEmailPayload?.html).toContain("Daniel Mizrahi");
    expect(ownerEmailPayload?.html).toContain("6179013793");
    expect(ownerEmailPayload?.html).toContain("https://wa.me/16179013793");
    expect(notificationMocks.notifyOwnerAboutBooking).toHaveBeenCalledWith(
      expect.stringContaining("Visita guiada por Boston"),
      expect.stringContaining("BOS-51"),
      51,
      7,
    );
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });
});
