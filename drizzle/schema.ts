import { bigint, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extended with Stripe customer linkage for bookings and refunds.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 40 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const tours = mysqlTable("tours", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  name: varchar("name", { length: 191 }).notNull(),
  shortDescription: text("shortDescription").notNull(),
  fullDescription: text("fullDescription").notNull(),
  heroImageUrl: varchar("heroImageUrl", { length: 500 }).notNull(),
  galleryJson: text("galleryJson").notNull(),
  highlightsJson: text("highlightsJson").notNull(),
  itineraryJson: text("itineraryJson").notNull(),
  durationMinutes: int("durationMinutes").notNull(),
  basePriceCents: int("basePriceCents").notNull(),
  currency: varchar("currency", { length: 8 }).default("USD").notNull(),
  language: varchar("language", { length: 32 }).default("es").notNull(),
  meetingPoint: text("meetingPoint").notNull(),
  endingPoint: text("endingPoint").notNull(),
  bookingCutoffHours: int("bookingCutoffHours").default(3).notNull(),
  freeCancellationHours: int("freeCancellationHours").default(24).notNull(),
  sourceUrl: varchar("sourceUrl", { length: 500 }).notNull(),
  ratingText: varchar("ratingText", { length: 32 }),
  reviewCount: int("reviewCount").default(0).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  isPublished: int("isPublished").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const tourSessions = mysqlTable("tourSessions", {
  id: int("id").autoincrement().primaryKey(),
  tourId: int("tourId").notNull().references(() => tours.id),
  startsAtUtcMs: bigint("startsAtUtcMs", { mode: "number" }).notNull(),
  endsAtUtcMs: bigint("endsAtUtcMs", { mode: "number" }).notNull(),
  meetingPointOverride: text("meetingPointOverride"),
  maxAttendees: int("maxAttendees").notNull(),
  bookedAttendees: int("bookedAttendees").default(0).notNull(),
  priceOverrideCents: int("priceOverrideCents"),
  status: mysqlEnum("status", ["scheduled", "sold_out", "canceled", "completed"]).default("scheduled").notNull(),
  cancelReason: text("cancelReason"),
  createdByUserId: int("createdByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const blockedScheduleDates = mysqlTable(
  "blockedScheduleDates",
  {
    id: int("id").autoincrement().primaryKey(),
    dateKey: varchar("dateKey", { length: 10 }).notNull(),
    reason: text("reason"),
    blockedByUserId: int("blockedByUserId").references(() => users.id),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    uniqueDateKey: uniqueIndex("blocked_schedule_dates_date_unique").on(table.dateKey),
  }),
);

export const bookings = mysqlTable("bookings", {
  id: int("id").autoincrement().primaryKey(),
  publicReference: varchar("publicReference", { length: 64 }).notNull().unique(),
  userId: int("userId").notNull().references(() => users.id),
  tourId: int("tourId").notNull().references(() => tours.id),
  sessionId: int("sessionId").notNull().references(() => tourSessions.id),
  attendeeCount: int("attendeeCount").notNull(),
  adults: int("adults").default(0).notNull(),
  kids: int("kids").default(0).notNull(),
  babies: int("babies").default(0).notNull(),
  totalPriceCents: int("totalPriceCents").notNull(),
  currency: varchar("currency", { length: 8 }).default("USD").notNull(),
  status: mysqlEnum("status", ["pending_payment", "confirmed", "cancellation_requested", "canceled_refunded", "canceled_no_refund"]).default("pending_payment").notNull(),
  customerName: text("customerName"),
  customerEmail: varchar("customerEmail", { length: 320 }),
  customerPhone: varchar("customerPhone", { length: 40 }),
  attendeeNotes: text("attendeeNotes"),
  stripeCheckoutSessionId: varchar("stripeCheckoutSessionId", { length: 255 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  paidAt: timestamp("paidAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const reviews = mysqlTable(
  "reviews",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().references(() => users.id),
    tourId: int("tourId").notNull().references(() => tours.id),
    bookingId: int("bookingId").notNull().references(() => bookings.id),
    rating: int("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    uniqueUserTour: uniqueIndex("reviews_user_tour_unique").on(table.userId, table.tourId),
    uniqueBooking: uniqueIndex("reviews_booking_unique").on(table.bookingId),
  }),
);

export const bookingCancellations = mysqlTable("bookingCancellations", {
  id: int("id").autoincrement().primaryKey(),
  bookingId: int("bookingId").notNull().references(() => bookings.id),
  requestedByUserId: int("requestedByUserId").references(() => users.id),
  requestReason: text("requestReason"),
  eligibleForRefund: int("eligibleForRefund").default(0).notNull(),
  refundStatus: mysqlEnum("refundStatus", ["not_applicable", "pending", "succeeded", "failed"]).default("not_applicable").notNull(),
  refundAmountCents: int("refundAmountCents").default(0).notNull(),
  stripeRefundId: varchar("stripeRefundId", { length: 255 }),
  adminNotes: text("adminNotes"),
  requestedAt: timestamp("requestedAt").defaultNow().notNull(),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const notificationLogs = mysqlTable("notificationLogs", {
  id: int("id").autoincrement().primaryKey(),
  bookingId: int("bookingId").references(() => bookings.id),
  userId: int("userId").references(() => users.id),
  channel: mysqlEnum("channel", ["email_customer", "owner_alert"]).notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  recipient: varchar("recipient", { length: 320 }),
  status: mysqlEnum("status", ["pending", "sent", "failed", "skipped"]).default("pending").notNull(),
  providerMessageId: varchar("providerMessageId", { length: 255 }),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  sentAt: timestamp("sentAt"),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export type Tour = typeof tours.$inferSelect;
export type InsertTour = typeof tours.$inferInsert;

export type TourSession = typeof tourSessions.$inferSelect;
export type InsertTourSession = typeof tourSessions.$inferInsert;

export type BlockedScheduleDate = typeof blockedScheduleDates.$inferSelect;
export type InsertBlockedScheduleDate = typeof blockedScheduleDates.$inferInsert;

export type Booking = typeof bookings.$inferSelect;
export type InsertBooking = typeof bookings.$inferInsert;

export type Review = typeof reviews.$inferSelect;
export type InsertReview = typeof reviews.$inferInsert;

export type BookingCancellation = typeof bookingCancellations.$inferSelect;
export type InsertBookingCancellation = typeof bookingCancellations.$inferInsert;

export type NotificationLog = typeof notificationLogs.$inferSelect;
export type InsertNotificationLog = typeof notificationLogs.$inferInsert;
