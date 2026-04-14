import { describe, expect, it, vi } from "vitest";
import {
  buildEmbeddedCheckoutPath,
  canSaveContactProfile,
  clearEmbeddedCheckoutSession,
  getCheckoutState,
  persistEmbeddedCheckoutSession,
  readEmbeddedCheckoutSession,
} from "../client/src/lib/accountUi";

describe("account UI helpers", () => {
  it("extracts checkout confirmation parameters from the URL search string", () => {
    expect(getCheckoutState("?checkout=success&booking=BOS-ABC123&session_id=cs_test_123")).toEqual({
      status: "success",
      bookingReference: "BOS-ABC123",
    });
  });

  it("returns null values when checkout parameters are missing", () => {
    expect(getCheckoutState("")).toEqual({
      status: null,
      bookingReference: null,
    });
  });

  it("builds the embedded checkout route from a booking reference", () => {
    expect(buildEmbeddedCheckoutPath("BOS-ABC123")).toBe("/pago/BOS-ABC123");
  });

  it("persists and reads an embedded checkout session from storage", () => {
    const storage = {
      setItem: vi.fn(),
      getItem: vi.fn(() => JSON.stringify({
        bookingReference: "BOS-ABC123",
        checkoutSessionId: "cs_live_123",
        clientSecret: "cs_live_123_secret_456",
        tourSlug: "boston-city-tour",
      })),
    };

    persistEmbeddedCheckoutSession(
      {
        bookingReference: "BOS-ABC123",
        checkoutSessionId: "cs_live_123",
        clientSecret: "cs_live_123_secret_456",
        tourSlug: "boston-city-tour",
      },
      storage,
    );

    expect(storage.setItem).toHaveBeenCalledWith(
      "embedded-checkout:BOS-ABC123",
      JSON.stringify({
        bookingReference: "BOS-ABC123",
        checkoutSessionId: "cs_live_123",
        clientSecret: "cs_live_123_secret_456",
        tourSlug: "boston-city-tour",
      }),
    );

    expect(readEmbeddedCheckoutSession("BOS-ABC123", storage)).toEqual({
      bookingReference: "BOS-ABC123",
      checkoutSessionId: "cs_live_123",
      clientSecret: "cs_live_123_secret_456",
      tourSlug: "boston-city-tour",
    });
  });

  it("returns null when the embedded checkout storage payload is malformed", () => {
    const storage = {
      getItem: vi.fn(() => "{not-json"),
    };

    expect(readEmbeddedCheckoutSession("BOS-ABC123", storage)).toBeNull();
  });

  it("clears an embedded checkout session from storage", () => {
    const storage = {
      removeItem: vi.fn(),
    };

    clearEmbeddedCheckoutSession("BOS-ABC123", storage);
    expect(storage.removeItem).toHaveBeenCalledWith("embedded-checkout:BOS-ABC123");
  });

  it("validates the minimum contact profile requirements", () => {
    expect(canSaveContactProfile("Ana Pérez", "ana@example.com", "+1 617 555 0123")).toBe(true);
    expect(canSaveContactProfile("A", "ana@example.com", "+1 617 555 0123")).toBe(false);
    expect(canSaveContactProfile("Ana Pérez", "correo-invalido", "+1 617 555 0123")).toBe(false);
    expect(canSaveContactProfile("Ana Pérez", "ana@example.com", "123")).toBe(false);
  });
});
