import { describe, expect, it } from "vitest";
import { shouldAutoScrollToReservation } from "../client/src/lib/reservationResume";

describe("reservation resume helpers", () => {
  it("allows auto-scroll once auth and reservation intent are both present", () => {
    expect(
      shouldAutoScrollToReservation({
        isAuthenticated: true,
        shouldResumeReservation: true,
        hasAutoScrolled: false,
        requestedSessionId: 42,
        selectedSessionId: 42,
      }),
    ).toBe(true);
  });

  it("waits until the preserved session has been restored before auto-scrolling", () => {
    expect(
      shouldAutoScrollToReservation({
        isAuthenticated: true,
        shouldResumeReservation: true,
        hasAutoScrolled: false,
        requestedSessionId: 42,
        selectedSessionId: null,
      }),
    ).toBe(false);
  });

  it("does not auto-scroll when the reservation flow is not being resumed", () => {
    expect(
      shouldAutoScrollToReservation({
        isAuthenticated: true,
        shouldResumeReservation: false,
        hasAutoScrolled: false,
        requestedSessionId: null,
        selectedSessionId: null,
      }),
    ).toBe(false);
  });

  it("does not auto-scroll more than once", () => {
    expect(
      shouldAutoScrollToReservation({
        isAuthenticated: true,
        shouldResumeReservation: true,
        hasAutoScrolled: true,
        requestedSessionId: null,
        selectedSessionId: null,
      }),
    ).toBe(false);
  });
});
