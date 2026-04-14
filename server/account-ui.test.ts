import { describe, expect, it } from "vitest";
import { canSaveContactProfile, getCheckoutState } from "../client/src/lib/accountUi";

describe("account UI helpers", () => {
  it("extracts checkout confirmation parameters from the URL search string", () => {
    expect(getCheckoutState("?checkout=success&booking=BOS-ABC123")).toEqual({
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

  it("validates the minimum contact profile requirements", () => {
    expect(canSaveContactProfile("Ana Pérez", "ana@example.com", "+1 617 555 0123")).toBe(true);
    expect(canSaveContactProfile("A", "ana@example.com", "+1 617 555 0123")).toBe(false);
    expect(canSaveContactProfile("Ana Pérez", "correo-invalido", "+1 617 555 0123")).toBe(false);
    expect(canSaveContactProfile("Ana Pérez", "ana@example.com", "123")).toBe(false);
  });
});
