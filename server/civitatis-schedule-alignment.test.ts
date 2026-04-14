import { afterEach, describe, expect, it, vi } from "vitest";
import { buildRecurringSessions, RECURRING_TOUR_TEMPLATES } from "./recurringSchedule";
import { syncRecurringSessionsForTour } from "./db";

const EXTRACTED_CIVITATIS_DATES = [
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
  "2026-04-28",
  "2026-04-29",
  "2026-04-30",
  "2026-05-01",
  "2026-05-02",
];

function toDateList(values: Array<{ startsAtUtcMs: number }>) {
  return values.map((value) => new Date(value.startsAtUtcMs).toISOString().slice(0, 10));
}

describe("Civitatis schedule alignment", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("matches the extracted MIT source dates", () => {
    const sessions = buildRecurringSessions({
      tourId: 1,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-mit"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 19,
    });

    expect(toDateList(sessions).slice(0, EXTRACTED_CIVITATIS_DATES.length)).toEqual(EXTRACTED_CIVITATIS_DATES);
  });

  it("matches the extracted Boston source dates", () => {
    const sessions = buildRecurringSessions({
      tourId: 2,
      template: RECURRING_TOUR_TEMPLATES["visita-guiada-boston"],
      nowMs: Date.UTC(2026, 3, 13, 12, 0, 0),
      lookaheadDays: 19,
    });

    expect(toDateList(sessions).slice(0, EXTRACTED_CIVITATIS_DATES.length)).toEqual(EXTRACTED_CIVITATIS_DATES);
  });

  it("does not recreate an admin-cancelled recurring departure during database sync", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 3, 13, 12, 0, 0)));

    const cancelledStartsAtUtcMs = Date.UTC(2026, 3, 14, 19, 0, 0);
    const insertedValues: Array<{ startsAtUtcMs: number }> = [];

    const db = {
      select() {
        return {
          from() {
            return {
              where() {
                return [
                  {
                    startsAtUtcMs: cancelledStartsAtUtcMs,
                    status: "cancelled",
                    createdByUserId: 99,
                  },
                ];
              },
            };
          },
        };
      },
      insert() {
        return {
          async values(value: { startsAtUtcMs: number }) {
            insertedValues.push(value);
          },
        };
      },
    } as any;

    await syncRecurringSessionsForTour(
      db,
      {
        slug: "visita-guiada-mit",
        name: "Visita guiada por el MIT",
        shortDescription: "",
        longDescription: "",
        durationMinutes: 90,
        meetingPoint: "",
        endPoint: "",
        maxAttendees: 12,
        basePriceCents: 3000,
        ratingLabel: "8,4 / 10 · 68 opiniones",
        heroImageUrl: "",
        galleryImageUrls: "[]",
        itineraryStops: "[]",
        includedItems: "[]",
        practicalInfo: "{}",
        cancellationPolicy: "",
        sessions: [],
      } as any,
      1,
    );

    expect(toDateList(insertedValues)).not.toContain("2026-04-14");
    expect(toDateList(insertedValues)).toContain("2026-04-15");
  });
});
