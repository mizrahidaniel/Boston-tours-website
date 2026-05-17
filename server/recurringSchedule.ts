import type { InsertTourSession } from "../drizzle/schema";

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export const DEFAULT_RECURRING_LOOKAHEAD_DAYS = 240;

export type WeeklyRecurringTemplate = {
  daysOfWeek: number[];
  startsAtUtcHour: number;
  startsAtUtcMinute: number;
  durationMinutes: number;
  maxAttendees: number;
  priceOverrideCents?: number;
  meetingPointOverride?: string;
};

export const RECURRING_TOUR_TEMPLATES: Record<string, WeeklyRecurringTemplate> = {
  "visita-guiada-mit": {
    daysOfWeek: [2, 3, 4, 5, 6],
    startsAtUtcHour: 19,
    startsAtUtcMinute: 0,
    durationMinutes: 90,
    maxAttendees: 18,
  },
  "visita-guiada-boston": {
    daysOfWeek: [2, 3, 4, 5, 6],
    startsAtUtcHour: 13,
    startsAtUtcMinute: 45,
    durationMinutes: 150,
    maxAttendees: 20,
  },
};

type BuildRecurringSessionsOptions = {
  tourId: number;
  template: WeeklyRecurringTemplate;
  nowMs?: number;
  lookaheadDays?: number;
  blockedDateKeys?: string[];
};

type BuildMissingRecurringSessionsOptions = BuildRecurringSessionsOptions & {
  existingStartsAtUtcMs: number[];
};

export function toScheduleDateKey(startsAtUtcMs: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(startsAtUtcMs));
}

export function buildRecurringSessions({
  tourId,
  template,
  nowMs = Date.now(),
  lookaheadDays = DEFAULT_RECURRING_LOOKAHEAD_DAYS,
  blockedDateKeys = [],
}: BuildRecurringSessionsOptions): InsertTourSession[] {
  const firstDay = new Date(nowMs);
  firstDay.setUTCHours(0, 0, 0, 0);

  const sessions: InsertTourSession[] = [];
  const blockedDateKeySet = new Set(blockedDateKeys);

  for (let dayOffset = 0; dayOffset <= lookaheadDays; dayOffset += 1) {
    const day = new Date(firstDay.getTime() + dayOffset * DAY_MS);
    if (!template.daysOfWeek.includes(day.getUTCDay())) {
      continue;
    }

    day.setUTCHours(template.startsAtUtcHour, template.startsAtUtcMinute, 0, 0);
    const startsAtUtcMs = day.getTime();
    if (startsAtUtcMs <= nowMs) {
      continue;
    }

    if (blockedDateKeySet.has(toScheduleDateKey(startsAtUtcMs))) {
      continue;
    }

    const session: InsertTourSession = {
      tourId,
      startsAtUtcMs,
      endsAtUtcMs: startsAtUtcMs + template.durationMinutes * MINUTE_MS,
      maxAttendees: template.maxAttendees,
      bookedAttendees: 0,
      status: "scheduled",
    };

    if (template.priceOverrideCents !== undefined) {
      session.priceOverrideCents = template.priceOverrideCents;
    }
    if (template.meetingPointOverride) {
      session.meetingPointOverride = template.meetingPointOverride;
    }

    sessions.push(session);
  }

  return sessions;
}

export function buildMissingRecurringSessions({
  existingStartsAtUtcMs,
  ...options
}: BuildMissingRecurringSessionsOptions): InsertTourSession[] {
  const existingStartSet = new Set(existingStartsAtUtcMs);
  return buildRecurringSessions(options).filter((session) => !existingStartSet.has(session.startsAtUtcMs));
}
