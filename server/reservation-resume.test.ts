import { describe, expect, it } from "vitest";
import { shouldAutoScrollToReservation } from "../client/src/lib/reservationResume";

describe("reservation resume helpers", () => {
  it("allows auto-scroll when a reservation intent is present and the target session is ready", () => {
    expect(
      shouldAutoScrollToReservation({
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
        shouldResumeReservation: true,
        hasAutoScrolled: true,
        requestedSessionId: null,
        selectedSessionId: null,
      }),
    ).toBe(false);
  });

  it("allows direct booking links without a preselected session to scroll to the reservation section", () => {
    expect(
      shouldAutoScrollToReservation({
        shouldResumeReservation: true,
        hasAutoScrolled: false,
        requestedSessionId: null,
        selectedSessionId: null,
      }),
    ).toBe(true);
  });
});
