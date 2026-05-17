import { describe, expect, it } from "vitest";
import {
  buildMissingRecurringSessions,
  buildRecurringSessions,
  RECURRING_TOUR_TEMPLATES,
} from "./recurringSchedule";

function isoDate(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

describe("recurring schedule generation", () => {
  it("builds the MIT departures on the Civitatis weekday cadence", () => {
    const sessions = buildRecurringSessions({
      tourId: 1,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-mit"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 14,
    });

    expect(sessions.slice(0, 10).map((session) => isoDate(session.startsAtUtcMs))).toEqual([
      "2026-04-14",
      "2026-04-15",
      "2026-04-16",
      "2026-04-17",
      "2026-04-18",
      "2026-04-21",
      "2026-04-22",
      "2026-04-23",
      "2026-04-24",
      "2026-04-25",
    ]);
    expect(new Date(sessions[0].startsAtUtcMs).toISOString()).toContain("T19:00:00.000Z");
  });

  it("builds the Boston departures with the expected morning start time", () => {
    const sessions = buildRecurringSessions({
      tourId: 2,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-boston"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 7,
    });

    expect(sessions.slice(0, 5).map((session) => isoDate(session.startsAtUtcMs))).toEqual([
      "2026-04-14",
      "2026-04-15",
      "2026-04-16",
      "2026-04-17",
      "2026-04-18",
    ]);
    expect(new Date(sessions[0].startsAtUtcMs).toISOString()).toContain("T13:45:00.000Z");
    expect(new Date(sessions[0].endsAtUtcMs).toISOString()).toContain("T16:30:00.000Z");
  });

  it("does not recreate a weekly slot that already exists after an admin cancellation", () => {
    const missing = buildMissingRecurringSessions({
      tourId: 1,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-mit"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 7,
      existingStartsAtUtcMs: [Date.UTC(2026, 3, 14, 19, 0, 0)],
    });

    expect(missing.map((session) => session.startsAtUtcMs)).not.toContain(Date.UTC(2026, 3, 14, 19, 0, 0));
    expect(missing[0].startsAtUtcMs).toBe(Date.UTC(2026, 3, 15, 19, 0, 0));
  });

  it("skips date keys that have been blocked by admin", () => {
    const sessions = buildRecurringSessions({
      tourId: 1,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-mit"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 7,
      blockedDateKeys: ["2026-04-16", "2026-04-18"],
    });

    expect(sessions.map((session) => isoDate(session.startsAtUtcMs))).not.toContain("2026-04-16");
    expect(sessions.map((session) => isoDate(session.startsAtUtcMs))).not.toContain("2026-04-18");
    expect(sessions.map((session) => isoDate(session.startsAtUtcMs))).toContain("2026-04-17");
  });

  it("uses a long enough default horizon to keep departures available through December", () => {
    const sessions = buildRecurringSessions({
      tourId: 1,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-mit"],
      nowMs: Date.UTC(2026, 4, 15, 12, 0, 0),
    });

    expect(sessions.some((session) => isoDate(session.startsAtUtcMs).startsWith("2026-12-"))).toBe(true);
  });
});
