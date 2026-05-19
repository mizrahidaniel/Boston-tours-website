import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  blockedScheduleDates,
  bookingCancellations,
  bookings,
  InsertBooking,
  InsertBookingCancellation,
  InsertNotificationLog,
  InsertReview,
  InsertTour,
  InsertTourSession,
  InsertUser,
  notificationLogs,
  reviews,
  tours,
  tourSessions,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import {
  buildMissingRecurringSessions,
  DEFAULT_RECURRING_LOOKAHEAD_DAYS,
  RECURRING_TOUR_TEMPLATES,
} from "./recurringSchedule";

let _db: ReturnType<typeof drizzle> | null = null;

const DAY_MS = 24 * 60 * 60 * 1000;

function toResultInsertId(result: unknown) {
  const typed = result as { insertId?: number } | Array<{ insertId?: number }>;
  if (Array.isArray(typed)) return Number(typed[0]?.insertId ?? 0);
  return Number(typed.insertId ?? 0);
}

function buildFutureUtcMs(daysAhead: number, hourUtc: number, minuteUtc: number) {
  const target = new Date(Date.now() + daysAhead * DAY_MS);
  target.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return target.getTime();
}

type SeededTour = InsertTour & { sessions: Array<Omit<InsertTourSession, "tourId">> };

const seededTours: SeededTour[] = [
  {
    slug: "visita-guiada-mit",
    name: "Visita guiada por el MIT",
    shortDescription:
      "Recorre a pie en español el campus del MIT, desde Kendall/MIT hasta el Media Lab, y descubre arquitectura icónica, tradiciones e innovación.",
    fullDescription:
      "Adéntrate en una de las universidades más prestigiosas del mundo con un recorrido a pie por el MIT. La visita comienza en Kendall/MIT y avanza por el Centro Stata y sus torres Gates y Dreyfoos, el Great Dome inspirado en el Panteón de Roma, Killian Court, el Lobby 7 o Corredor Infinito de 251 metros, la Capilla del MIT, el Auditorio Kresge y el MIT Media Lab, donde concluiremos tras una experiencia de una hora y media centrada en la historia, la arquitectura y la innovación del campus.",
    heroImageUrl:
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-hero_ec93af35.jpg",
    galleryJson: JSON.stringify([
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-hero_ec93af35.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-campus_559e297e.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-great-dome_09578206.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-stata_cf65da8d.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/mit-kresge_b5669f55.jpg"
    ]),
    highlightsJson: JSON.stringify([
      "Estación de Kendall/MIT",
      "Centro Stata y torres Gates y Dreyfoos",
      "Great Dome",
      "Killian Court",
      "Lobby 7 y Corredor Infinito",
      "Capilla del MIT",
      "Auditorio Kresge",
      "MIT Media Lab"
    ]),
    itineraryJson: JSON.stringify([
      "Estación de Kendall/MIT",
      "Centro Stata",
      "Great Dome",
      "Killian Court",
      "Lobby 7 y Corredor Infinito de 251 metros",
      "Capilla del MIT",
      "Auditorio Kresge",
      "MIT Media Lab"
    ]),
    durationMinutes: 90,
    basePriceCents: 3000,
    currency: "USD",
    language: "es",
    meetingPoint: "Estación de Kendall/MIT",
    endingPoint: "MIT Media Lab",
    bookingCutoffHours: 3,
    freeCancellationHours: 24,
    sourceUrl: "https://www.civitatis.com/es/boston/visita-guiada-mit/",
    ratingText: "8,4 / 10",
    reviewCount: 68,
    sortOrder: 1,
    isPublished: 1,
    sessions: [
      {
        startsAtUtcMs: buildFutureUtcMs(2, 19, 0),
        endsAtUtcMs: buildFutureUtcMs(2, 20, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      },
      {
        startsAtUtcMs: buildFutureUtcMs(4, 19, 0),
        endsAtUtcMs: buildFutureUtcMs(4, 20, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      },
      {
        startsAtUtcMs: buildFutureUtcMs(9, 19, 0),
        endsAtUtcMs: buildFutureUtcMs(9, 20, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      }
    ]
  },
  {
    slug: "visita-guiada-boston",
    name: "Visita guiada por Boston",
    shortDescription:
      "Descubre a pie en español monumentos, barrios históricos y rincones esenciales de Boston desde la Biblioteca Pública hasta Quincy Market.",
    fullDescription:
      "Conoce la capital de Massachusetts en un recorrido a pie por sus escenarios más emblemáticos. Empezaremos en la Biblioteca Pública de Boston y Copley Square, donde repasaremos el impacto del atentado de la maratón de 2013. Después pasearemos por Commonwealth Avenue y el Jardín Público de Boston, con su lago central y la isla Duck, antes de adentrarnos en Beacon Hill y sus casas de ladrillo rojo. La ruta continúa por el Freedom Trail, la Casa del Estado de Massachusetts y la Old South Meeting House, y culmina en Quincy Market y Faneuil Hall tras dos horas y media de historia, arquitectura y vida de barrio.",
    heroImageUrl:
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-hero_b6852107.jpg",
    galleryJson: JSON.stringify([
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-hero_b6852107.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-lake_a84e0ccc.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-arch_d746b37b.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-garden_41bc66f5.jpg",
      "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-architecture_da32ba35.jpg"
    ]),
    highlightsJson: JSON.stringify([
      "Biblioteca Pública de Boston",
      "Copley Square",
      "Commonwealth Avenue",
      "Jardín Público de Boston y lago central",
      "Beacon Hill",
      "Freedom Trail",
      "Casa del Estado de Massachusetts",
      "Quincy Market y Faneuil Hall"
    ]),
    itineraryJson: JSON.stringify([
      "Biblioteca Pública de Boston",
      "Copley Square",
      "Commonwealth Avenue",
      "Jardín Público de Boston y Duck Island",
      "Beacon Hill",
      "Freedom Trail",
      "Massachusetts State House",
      "Old South Meeting House",
      "Quincy Market",
      "Faneuil Hall"
    ]),
    durationMinutes: 165,
    basePriceCents: 5000,
    currency: "USD",
    language: "es",
    meetingPoint: "Biblioteca Pública de Boston",
    endingPoint: "Quincy Market",
    bookingCutoffHours: 3,
    freeCancellationHours: 24,
    sourceUrl: "https://www.civitatis.com/es/boston/visita-guiada-boston/",
    ratingText: "9,8 / 10",
    reviewCount: 52,
    sortOrder: 2,
    isPublished: 1,
    sessions: [
      {
        startsAtUtcMs: buildFutureUtcMs(1, 13, 45),
        endsAtUtcMs: buildFutureUtcMs(1, 16, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      },
      {
        startsAtUtcMs: buildFutureUtcMs(3, 13, 45),
        endsAtUtcMs: buildFutureUtcMs(3, 16, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      },
      {
        startsAtUtcMs: buildFutureUtcMs(8, 13, 45),
        endsAtUtcMs: buildFutureUtcMs(8, 16, 30),
        maxAttendees: 25,
        bookedAttendees: 0,
        status: "scheduled"
      }
    ]
  }
];

export async function syncRecurringSessionsForTour(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, seed: SeededTour, tourId: number) {
  const template = RECURRING_TOUR_TEMPLATES[seed.slug];
  if (!template) {
    const existingSessions = await db.select().from(tourSessions).where(eq(tourSessions.tourId, tourId)).limit(1);
    if (existingSessions.length === 0) {
      for (const session of seed.sessions) {
        await db.insert(tourSessions).values({ ...session, tourId });
      }
    }
    return;
  }

  const existingSessions = await db.select().from(tourSessions).where(eq(tourSessions.tourId, tourId));
  const blockedDateKeys = (await db.select().from(blockedScheduleDates)).map((entry) => entry.dateKey);
  const missingSessions = buildMissingRecurringSessions({
    tourId,
    template,
    existingStartsAtUtcMs: existingSessions.map((session) => session.startsAtUtcMs),
    lookaheadDays: DEFAULT_RECURRING_LOOKAHEAD_DAYS,
    blockedDateKeys,
  });

  for (const session of missingSessions) {
    await db.insert(tourSessions).values(session);
  }
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function ensureSeedData() {
  const db = await getDb();
  if (!db) return;

  for (const seed of seededTours) {
    const { sessions, ...tourValues } = seed;
    const existing = await db.select().from(tours).where(eq(tours.slug, seed.slug)).limit(1);

    let tourId = existing[0]?.id;
    if (tourId) {
      await db.update(tours).set(tourValues).where(eq(tours.id, tourId));
    } else {
      const result = await db.insert(tours).values(tourValues);
      tourId = toResultInsertId(result);
    }

    await syncRecurringSessionsForTour(db, seed, tourId);
  }
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "phone", "loginMethod", "stripeCustomerId"] as const;
  type TextField = (typeof textFields)[number];

  const assignNullable = (field: TextField) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  };

  textFields.forEach(assignNullable);

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result[0];
}

export async function updateUserStripeCustomerId(userId: number, stripeCustomerId: string | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ stripeCustomerId }).where(eq(users.id, userId));
}

export async function updateUserProfile(userId: number, input: { name?: string | null; email?: string | null; phone?: string | null }) {
  const db = await getDb();
  if (!db) return undefined;

  await db
    .update(users)
    .set({
      name: input.name ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
    })
    .where(eq(users.id, userId));

  return getUserById(userId);
}

export async function listPublishedTours() {
  await ensureSeedData();
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tours).where(eq(tours.isPublished, 1)).orderBy(asc(tours.sortOrder), asc(tours.id));
}

export async function getPublishedTourBySlug(slug: string) {
  await ensureSeedData();
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tours).where(and(eq(tours.slug, slug), eq(tours.isPublished, 1))).limit(1);
  return result[0];
}

export async function getTourById(tourId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tours).where(eq(tours.id, tourId)).limit(1);
  return result[0];
}

export async function listUpcomingSessionsByTourId(tourId: number) {
  await ensureSeedData();
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tourSessions)
    .where(and(eq(tourSessions.tourId, tourId), gt(tourSessions.startsAtUtcMs, Date.now()), inArray(tourSessions.status, ["scheduled", "sold_out"])))
    .orderBy(asc(tourSessions.startsAtUtcMs));
}

export async function getSessionById(sessionId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tourSessions).where(eq(tourSessions.id, sessionId)).limit(1);
  return result[0];
}

export async function listAdminSessions() {
  await ensureSeedData();
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tourSessions).orderBy(asc(tourSessions.startsAtUtcMs));
}

export async function listBlockedScheduleDates() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(blockedScheduleDates).orderBy(asc(blockedScheduleDates.dateKey));
}

export async function blockScheduleDates(dateKeys: string[], blockedByUserId?: number | null, reason?: string | null) {
  const db = await getDb();
  if (!db || dateKeys.length === 0) return [];

  const uniqueDateKeys = Array.from(new Set(dateKeys));
  const existing = await db.select().from(blockedScheduleDates).where(inArray(blockedScheduleDates.dateKey, uniqueDateKeys));
  const existingKeySet = new Set(existing.map((entry) => entry.dateKey));
  const missingValues = uniqueDateKeys
    .filter((dateKey) => !existingKeySet.has(dateKey))
    .map((dateKey) => ({
      dateKey,
      reason: reason ?? null,
      blockedByUserId: blockedByUserId ?? null,
    }));

  if (missingValues.length > 0) {
    await db.insert(blockedScheduleDates).values(missingValues);
  }

  return db.select().from(blockedScheduleDates).where(inArray(blockedScheduleDates.dateKey, uniqueDateKeys));
}

export async function isScheduleDateBlocked(dateKey: string) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select().from(blockedScheduleDates).where(eq(blockedScheduleDates.dateKey, dateKey)).limit(1);
  return result.length > 0;
}

export async function createSession(input: InsertTourSession) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(tourSessions).values(input);
  const id = toResultInsertId(result);
  const created = await db.select().from(tourSessions).where(eq(tourSessions.id, id)).limit(1);
  return created[0];
}

export async function updateSession(sessionId: number, values: Partial<InsertTourSession>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(tourSessions).set(values).where(eq(tourSessions.id, sessionId));
  const updated = await db.select().from(tourSessions).where(eq(tourSessions.id, sessionId)).limit(1);
  return updated[0];
}

export async function reserveSessionCapacity(sessionId: number, attendeeCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const session = await getSessionById(sessionId);
  if (!session) throw new Error("Session not found");
  if (session.status === "canceled" || session.status === "completed") {
    throw new Error("La salida ya no está disponible para reservar.");
  }

  const nextBooked = session.bookedAttendees + attendeeCount;
  if (nextBooked > session.maxAttendees) {
    throw new Error("No hay plazas suficientes para esta salida.");
  }

  await db.update(tourSessions).set({ bookedAttendees: nextBooked, status: nextBooked >= session.maxAttendees ? "sold_out" : "scheduled" }).where(eq(tourSessions.id, sessionId));
}

export async function releaseSessionCapacity(sessionId: number, attendeeCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const session = await getSessionById(sessionId);
  if (!session) return;

  const nextBooked = Math.max(0, session.bookedAttendees - attendeeCount);
  await db.update(tourSessions).set({
    bookedAttendees: nextBooked,
    status: session.status === "canceled" || session.status === "completed"
      ? session.status
      : nextBooked >= session.maxAttendees
        ? "sold_out"
        : "scheduled",
  }).where(eq(tourSessions.id, sessionId));
}

export async function createPendingBooking(input: InsertBooking) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(bookings).values(input);
  const bookingId = toResultInsertId(result);
  const created = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return created[0];
}

export async function updateBooking(bookingId: number, values: Partial<InsertBooking>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(bookings).set(values).where(eq(bookings.id, bookingId));
  const updated = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return updated[0];
}

export async function getBookingById(bookingId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return result[0];
}

export async function createReview(input: InsertReview) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(reviews).values(input);
  const reviewId = toResultInsertId(result);
  const created = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
  return created[0];
}

export async function getReviewByBookingId(bookingId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(reviews).where(eq(reviews.bookingId, bookingId)).limit(1);
  return result[0];
}

export async function getReviewByUserAndTour(userId: number, tourId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(reviews).where(and(eq(reviews.userId, userId), eq(reviews.tourId, tourId))).limit(1);
  return result[0];
}

export async function listReviewsByTourId(tourId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).where(eq(reviews.tourId, tourId)).orderBy(desc(reviews.createdAt));
}

export async function listReviewsForUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).where(eq(reviews.userId, userId)).orderBy(desc(reviews.createdAt));
}

export async function listRecentReviews(limit = 3) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(limit);
}

export async function getReviewSummaryForTour(tourId: number) {
  const db = await getDb();
  if (!db) return { reviewCount: 0, averageRating: null as number | null };

  const result = await db
    .select({
      reviewCount: sql<number>`count(*)`,
      averageRating: sql<number | null>`round(avg(${reviews.rating}), 1)`,
    })
    .from(reviews)
    .where(eq(reviews.tourId, tourId));

  const reviewCount = Number(result[0]?.reviewCount ?? 0);
  return {
    reviewCount,
    averageRating: reviewCount > 0 ? Number(result[0]?.averageRating ?? 0) : null,
  };
}

export async function getBookingByCheckoutSessionId(checkoutSessionId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(bookings).where(eq(bookings.stripeCheckoutSessionId, checkoutSessionId)).limit(1);
  return result[0];
}

export async function listBookingsForUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookings).where(eq(bookings.userId, userId)).orderBy(desc(bookings.createdAt));
}

export async function listBookingsForAdmin() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookings).orderBy(desc(bookings.createdAt));
}

export async function createCancellationRecord(input: InsertBookingCancellation) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(bookingCancellations).values(input);
  const id = toResultInsertId(result);
  const created = await db.select().from(bookingCancellations).where(eq(bookingCancellations.id, id)).limit(1);
  return created[0];
}

export async function updateCancellation(cancellationId: number, values: Partial<InsertBookingCancellation>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(bookingCancellations).set(values).where(eq(bookingCancellations.id, cancellationId));
  const updated = await db.select().from(bookingCancellations).where(eq(bookingCancellations.id, cancellationId)).limit(1);
  return updated[0];
}

export async function getCancellationById(cancellationId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(bookingCancellations).where(eq(bookingCancellations.id, cancellationId)).limit(1);
  return result[0];
}

export async function listCancellationRequests() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookingCancellations).orderBy(desc(bookingCancellations.requestedAt));
}

export async function logNotification(input: InsertNotificationLog) {
  const db = await getDb();
  if (!db) return;
  await db.insert(notificationLogs).values(input);
}

export async function hasSentCustomerNotification(bookingId: number, eventType: string) {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select({ id: notificationLogs.id })
    .from(notificationLogs)
    .where(
      and(
        eq(notificationLogs.bookingId, bookingId),
        eq(notificationLogs.channel, "email_customer"),
        eq(notificationLogs.eventType, eventType),
        eq(notificationLogs.status, "sent"),
      ),
    )
    .limit(1);

  return result.length > 0;
}

export async function countActiveBookingsForSession(sessionId: number) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ count: sql<number>`count(*)` }).from(bookings).where(and(eq(bookings.sessionId, sessionId), inArray(bookings.status, ["pending_payment", "confirmed", "cancellation_requested"])));
  return Number(result[0]?.count ?? 0);
}
