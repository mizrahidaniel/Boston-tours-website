import { formatBookingPartyLabel } from "../../../shared/booking";

const ADMIN_TIME_ZONE = "America/New_York";

const ACTIVE_BOOKING_STATUSES = new Set([
  "pending_payment",
  "confirmed",
  "cancellation_requested",
]);

export type AdminCalendarTour = {
  id: number;
  name: string;
  meetingPoint?: string | null;
};

export type AdminCalendarSession = {
  id: number;
  tourId: number;
  startsAtUtcMs: number;
  endsAtUtcMs: number;
  meetingPointOverride?: string | null;
  maxAttendees: number;
  bookedAttendees: number;
  priceOverrideCents?: number | null;
  status: "scheduled" | "sold_out" | "canceled" | "completed";
  cancelReason?: string | null;
};

export type AdminCalendarBooking = {
  booking: {
    id: number;
    publicReference: string;
    sessionId: number;
    attendeeCount: number;
    adults?: number;
    kids?: number;
    babies?: number;
    totalPriceCents: number;
    currency: string;
    status:
      | "pending_payment"
      | "confirmed"
      | "cancellation_requested"
      | "canceled_refunded"
      | "canceled_no_refund";
    customerName?: string | null;
    customerEmail?: string | null;
    customerPhone?: string | null;
    attendeeNotes?: string | null;
    createdAt?: Date | null;
    paidAt?: Date | null;
  };
  tour?: {
    id: number;
    name: string;
  } | null;
  session?: {
    id: number;
    startsAtUtcMs: number;
  } | null;
};

export type AdminReservationContact = {
  bookingId: number;
  publicReference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  attendeeCount: number;
  adults: number;
  kids: number;
  babies: number;
  attendeeSummary: string;
  attendeeNotes: string;
  status: AdminCalendarBooking["booking"]["status"];
  totalPriceCents: number;
  currency: string;
  createdAtLabel: string;
  paidAtLabel: string;
};

export type AdminCalendarEvent = {
  id: number;
  tourId: number;
  tourName: string;
  dateKey: string;
  startsAtUtcMs: number;
  endsAtUtcMs: number;
  startLabel: string;
  dateTimeLabel: string;
  meetingPointLabel: string;
  maxAttendees: number;
  bookedAttendees: number;
  availableSpots: number;
  occupancyLabel: string;
  reservationCount: number;
  reservationContacts: AdminReservationContact[];
  status: AdminCalendarSession["status"];
  cancelReason: string;
  priceOverrideCents?: number | null;
};

export type AdminCalendarDay = {
  dateKey: string;
  date: Date;
  label: string;
  totalAttendees: number;
  totalReservations: number;
  sessionCount: number;
  hasCanceledSession: boolean;
  hasSoldOutSession: boolean;
  tourNames: string[];
};

export type AdminCalendarModel = {
  days: AdminCalendarDay[];
  upcomingEvents: AdminCalendarEvent[];
  selectedDateKey: string | null;
  selectedSessionId: number | null;
  selectedDayEvents: AdminCalendarEvent[];
  selectedEvent: AdminCalendarEvent | null;
};

function sortUnique(values: string[]) {
  return Array.from(new Set(values)).sort((left, right) => left.localeCompare(right, "es"));
}

export function toAdminDateKey(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));

  const year = parts.find(part => part.type === "year")?.value ?? "0000";
  const month = parts.find(part => part.type === "month")?.value ?? "01";
  const day = parts.find(part => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function dateKeyToDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

function formatDayLabel(timestamp: number) {
  return new Date(timestamp).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: ADMIN_TIME_ZONE,
  });
}

function formatTimeLabel(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ADMIN_TIME_ZONE,
  });
}

function formatDateTimeLabel(timestamp: number) {
  return new Date(timestamp).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ADMIN_TIME_ZONE,
  });
}

function formatOptionalDate(timestamp?: Date | null) {
  if (!timestamp) return "Pendiente";
  return timestamp.toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ADMIN_TIME_ZONE,
  });
}

function buildReservationContacts(bookings: AdminCalendarBooking[]) {
  return bookings
    .filter(item => ACTIVE_BOOKING_STATUSES.has(item.booking.status))
    .sort((left, right) => {
      const leftPaid = left.booking.paidAt?.getTime() ?? 0;
      const rightPaid = right.booking.paidAt?.getTime() ?? 0;
      if (leftPaid !== rightPaid) return rightPaid - leftPaid;
      return (right.booking.createdAt?.getTime() ?? 0) - (left.booking.createdAt?.getTime() ?? 0);
    })
    .map(item => ({
      bookingId: item.booking.id,
      publicReference: item.booking.publicReference,
      customerName: item.booking.customerName?.trim() || "Sin nombre registrado",
      customerEmail: item.booking.customerEmail?.trim() || "Sin correo registrado",
      customerPhone: item.booking.customerPhone?.trim() || "Sin teléfono registrado",
      attendeeCount: item.booking.attendeeCount,
      adults: item.booking.adults ?? item.booking.attendeeCount,
      kids: item.booking.kids ?? 0,
      babies: item.booking.babies ?? 0,
      attendeeSummary: formatBookingPartyLabel({
        adults: item.booking.adults ?? item.booking.attendeeCount,
        kids: item.booking.kids ?? 0,
        babies: item.booking.babies ?? 0,
      }),
      attendeeNotes: item.booking.attendeeNotes?.trim() || "Sin notas adicionales",
      status: item.booking.status,
      totalPriceCents: item.booking.totalPriceCents,
      currency: item.booking.currency,
      createdAtLabel: formatOptionalDate(item.booking.createdAt),
      paidAtLabel: formatOptionalDate(item.booking.paidAt),
    }));
}

export function buildAdminCalendarModel(input: {
  sessions: AdminCalendarSession[];
  bookings: AdminCalendarBooking[];
  tours: AdminCalendarTour[];
  selectedDateKey?: string | null;
  selectedSessionId?: number | null;
  nowMs?: number;
}) {
  const tourById = new Map(input.tours.map(tour => [tour.id, tour]));
  const bookingsBySessionId = new Map<number, AdminCalendarBooking[]>();

  for (const booking of input.bookings) {
    const sessionBookings = bookingsBySessionId.get(booking.booking.sessionId) ?? [];
    sessionBookings.push(booking);
    bookingsBySessionId.set(booking.booking.sessionId, sessionBookings);
  }

  const todayDateKey = toAdminDateKey(input.nowMs ?? Date.now());

  const upcomingEvents = [...input.sessions]
    .filter(session => session.status !== "completed" && toAdminDateKey(session.startsAtUtcMs) >= todayDateKey)
    .sort((left, right) => left.startsAtUtcMs - right.startsAtUtcMs)
    .map(session => {
      const tour = tourById.get(session.tourId);
      const sessionBookings = bookingsBySessionId.get(session.id) ?? [];
      const reservationContacts = buildReservationContacts(sessionBookings);
      const dateKey = toAdminDateKey(session.startsAtUtcMs);
      return {
        id: session.id,
        tourId: session.tourId,
        tourName: tour?.name ?? `Tour #${session.tourId}`,
        dateKey,
        startsAtUtcMs: session.startsAtUtcMs,
        endsAtUtcMs: session.endsAtUtcMs,
        startLabel: formatTimeLabel(session.startsAtUtcMs),
        dateTimeLabel: formatDateTimeLabel(session.startsAtUtcMs),
        meetingPointLabel: session.meetingPointOverride?.trim() || tour?.meetingPoint?.trim() || "Punto de encuentro pendiente",
        maxAttendees: session.maxAttendees,
        bookedAttendees: session.bookedAttendees,
        availableSpots: Math.max(0, session.maxAttendees - session.bookedAttendees),
        occupancyLabel: `${session.bookedAttendees}/${session.maxAttendees}`,
        reservationCount: reservationContacts.length,
        reservationContacts,
        status: session.status,
        cancelReason: session.cancelReason?.trim() || "Sin motivo registrado",
        priceOverrideCents: session.priceOverrideCents,
      } satisfies AdminCalendarEvent;
    });

  const dayMap = new Map<string, AdminCalendarDay>();
  for (const event of upcomingEvents) {
    const previous = dayMap.get(event.dateKey);
    if (previous) {
      previous.totalAttendees += event.bookedAttendees;
      previous.totalReservations += event.reservationCount;
      previous.sessionCount += 1;
      previous.hasCanceledSession = previous.hasCanceledSession || event.status === "canceled";
      previous.hasSoldOutSession = previous.hasSoldOutSession || event.status === "sold_out";
      previous.tourNames = sortUnique([...previous.tourNames, event.tourName]);
      continue;
    }

    dayMap.set(event.dateKey, {
      dateKey: event.dateKey,
      date: dateKeyToDate(event.dateKey),
      label: formatDayLabel(event.startsAtUtcMs),
      totalAttendees: event.bookedAttendees,
      totalReservations: event.reservationCount,
      sessionCount: 1,
      hasCanceledSession: event.status === "canceled",
      hasSoldOutSession: event.status === "sold_out",
      tourNames: [event.tourName],
    });
  }

  const days = Array.from(dayMap.values()).sort((left, right) => left.dateKey.localeCompare(right.dateKey));
  const selectedDateKey = input.selectedDateKey ?? days[0]?.dateKey ?? null;
  const selectedDayEvents = selectedDateKey
    ? upcomingEvents.filter(event => event.dateKey === selectedDateKey)
    : [];
  const selectedSessionId = input.selectedSessionId && selectedDayEvents.some(event => event.id === input.selectedSessionId)
    ? input.selectedSessionId
    : selectedDayEvents[0]?.id ?? null;
  const selectedEvent = selectedDayEvents.find(event => event.id === selectedSessionId) ?? null;

  return {
    days,
    upcomingEvents,
    selectedDateKey,
    selectedSessionId,
    selectedDayEvents,
    selectedEvent,
  } satisfies AdminCalendarModel;
}
