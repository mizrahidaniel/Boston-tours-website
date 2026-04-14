import { describe, expect, it } from "vitest";
import { formatRatingText, getReviewEligibility, getReviewEligibilityMessage } from "./reviews";

describe("reviews policy", () => {
  it("allows a review only for confirmed, paid, completed bookings without an existing review", () => {
    const result = getReviewEligibility({
      bookingStatus: "confirmed",
      paidAt: new Date("2026-01-10T10:00:00.000Z"),
      sessionEndsAtUtcMs: Date.parse("2026-01-12T15:00:00.000Z"),
      hasExistingReview: false,
      now: Date.parse("2026-01-13T09:00:00.000Z"),
    });

    expect(result).toEqual({
      canLeaveReview: true,
      reason: "eligible",
    });
  });

  it("blocks duplicate reviews for the same tour", () => {
    const result = getReviewEligibility({
      bookingStatus: "confirmed",
      paidAt: new Date("2026-01-10T10:00:00.000Z"),
      sessionEndsAtUtcMs: Date.parse("2026-01-12T15:00:00.000Z"),
      hasExistingReview: true,
      now: Date.parse("2026-01-13T09:00:00.000Z"),
    });

    expect(result.canLeaveReview).toBe(false);
    expect(result.reason).toBe("already_reviewed");
    expect(getReviewEligibilityMessage(result.reason)).toContain("Ya has dejado una reseña");
  });

  it("blocks bookings that are not yet finished or not paid", () => {
    const futureBooking = getReviewEligibility({
      bookingStatus: "confirmed",
      paidAt: new Date("2026-01-10T10:00:00.000Z"),
      sessionEndsAtUtcMs: Date.parse("2026-01-14T15:00:00.000Z"),
      hasExistingReview: false,
      now: Date.parse("2026-01-13T09:00:00.000Z"),
    });

    const unpaidBooking = getReviewEligibility({
      bookingStatus: "confirmed",
      paidAt: null,
      sessionEndsAtUtcMs: Date.parse("2026-01-12T15:00:00.000Z"),
      hasExistingReview: false,
      now: Date.parse("2026-01-13T09:00:00.000Z"),
    });

    expect(futureBooking).toEqual({
      canLeaveReview: false,
      reason: "tour_not_finished",
    });
    expect(unpaidBooking).toEqual({
      canLeaveReview: false,
      reason: "booking_not_paid",
    });
  });

  it("formats average rating values for the UI", () => {
    expect(formatRatingText(4.7)).toBe("4,7 / 5");
    expect(formatRatingText(null)).toBe("Sin reseñas");
  });
});
