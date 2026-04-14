import { describe, expect, it } from "vitest";
import {
  getAvailableSpots,
  hasEnoughCapacity,
  isBookingOpen,
  isEligibleForFreeCancellation,
} from "./policies";

describe("booking policies", () => {
  it("calculates remaining spots without going below zero", () => {
    expect(getAvailableSpots(18, 6)).toBe(12);
    expect(getAvailableSpots(10, 15)).toBe(0);
  });

  it("verifies whether a requested attendee count fits within remaining capacity", () => {
    expect(hasEnoughCapacity(20, 12, 8)).toBe(true);
    expect(hasEnoughCapacity(20, 12, 9)).toBe(false);
  });

  it("keeps booking open up to the configured cutoff threshold", () => {
    const now = Date.UTC(2026, 3, 13, 12, 0, 0);
    const sessionStartsAt = now + 48 * 60 * 60 * 1000;

    expect(isBookingOpen(sessionStartsAt, 24, now)).toBe(true);
    expect(isBookingOpen(sessionStartsAt, 49, now)).toBe(false);
  });

  it("requires the free-cancellation window to be strictly greater than 24 hours", () => {
    const now = Date.UTC(2026, 3, 13, 12, 0, 0);
    const exactBoundary = now + 24 * 60 * 60 * 1000;
    const beyondBoundary = now + 24 * 60 * 60 * 1000 + 1;

    expect(isEligibleForFreeCancellation(exactBoundary, 24, now)).toBe(false);
    expect(isEligibleForFreeCancellation(beyondBoundary, 24, now)).toBe(true);
  });
});
