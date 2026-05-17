import { describe, expect, it } from "vitest";
import { buildAdminCalendarModel, toAdminDateKey } from "../client/src/lib/adminCalendar";

describe("admin calendar view model", () => {
  it("groups upcoming sessions by day and exposes reservation contact details for the selected departure", () => {
    const firstSessionStart = new Date("2026-04-15T13:00:00.000Z").getTime();
    const secondSessionStart = new Date("2026-04-15T18:00:00.000Z").getTime();

    const model = buildAdminCalendarModel({
      tours: [
        { id: 1, name: "Visita guiada por el MIT", meetingPoint: "Kendall Square" },
        { id: 2, name: "Visita guiada por Boston", meetingPoint: "Boston Common" },
      ],
      sessions: [
        {
          id: 101,
          tourId: 1,
          startsAtUtcMs: firstSessionStart,
          endsAtUtcMs: firstSessionStart + 90 * 60 * 1000,
          maxAttendees: 18,
          bookedAttendees: 5,
          status: "scheduled",
          meetingPointOverride: "MIT Museum",
          cancelReason: null,
          priceOverrideCents: null,
        },
        {
          id: 102,
          tourId: 2,
          startsAtUtcMs: secondSessionStart,
          endsAtUtcMs: secondSessionStart + 2 * 60 * 60 * 1000,
          maxAttendees: 20,
          bookedAttendees: 20,
          status: "sold_out",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
      ],
      nowMs: Date.UTC(2026, 3, 1, 12, 0, 0),
      bookings: [
        {
          booking: {
            id: 5001,
            publicReference: "BOS-5001",
            sessionId: 101,
            attendeeCount: 2,
            totalPriceCents: 15000,
            currency: "USD",
            status: "confirmed",
            customerName: "Ana Pérez",
            customerEmail: "ana@example.com",
            customerPhone: "+1 617 555 0101",
            attendeeNotes: "Llega 10 minutos antes",
            createdAt: new Date("2026-04-01T14:00:00.000Z"),
            paidAt: new Date("2026-04-01T14:10:00.000Z"),
          },
          tour: { id: 1, name: "Visita guiada por el MIT" },
          session: { id: 101, startsAtUtcMs: firstSessionStart },
        },
        {
          booking: {
            id: 5002,
            publicReference: "BOS-5002",
            sessionId: 101,
            attendeeCount: 3,
            totalPriceCents: 22500,
            currency: "USD",
            status: "cancellation_requested",
            customerName: "Luis Gómez",
            customerEmail: "luis@example.com",
            customerPhone: "+1 617 555 0102",
            attendeeNotes: "Viaja con un niño",
            createdAt: new Date("2026-04-01T13:00:00.000Z"),
            paidAt: new Date("2026-04-01T13:20:00.000Z"),
          },
          tour: { id: 1, name: "Visita guiada por el MIT" },
          session: { id: 101, startsAtUtcMs: firstSessionStart },
        },
        {
          booking: {
            id: 5003,
            publicReference: "BOS-5003",
            sessionId: 101,
            attendeeCount: 1,
            totalPriceCents: 7500,
            currency: "USD",
            status: "canceled_refunded",
            customerName: "Reserva cancelada",
            customerEmail: "cancelada@example.com",
            customerPhone: "+1 617 555 0103",
            attendeeNotes: "No debe salir en la agenda",
            createdAt: new Date("2026-04-01T12:00:00.000Z"),
            paidAt: new Date("2026-04-01T12:20:00.000Z"),
          },
          tour: { id: 1, name: "Visita guiada por el MIT" },
          session: { id: 101, startsAtUtcMs: firstSessionStart },
        },
      ],
    });

    expect(model.days).toHaveLength(1);
    expect(model.days[0]).toMatchObject({
      dateKey: toAdminDateKey(firstSessionStart),
      sessionCount: 2,
      totalAttendees: 25,
      totalReservations: 2,
      hasSoldOutSession: true,
      hasCanceledSession: false,
      tourNames: ["Visita guiada por Boston", "Visita guiada por el MIT"],
    });

    expect(model.selectedEvent).not.toBeNull();
    expect(model.selectedEvent?.id).toBe(101);
    expect(model.selectedEvent?.meetingPointLabel).toBe("MIT Museum");
    expect(model.selectedEvent?.occupancyLabel).toBe("5/18");
    expect(model.selectedEvent?.availableSpots).toBe(13);
    expect(model.selectedEvent?.reservationCount).toBe(2);
    expect(model.selectedEvent?.reservationContacts.map(contact => contact.publicReference)).toEqual([
      "BOS-5001",
      "BOS-5002",
    ]);
    expect(model.selectedEvent?.reservationContacts[0]).toMatchObject({
      customerName: "Ana Pérez",
      customerEmail: "ana@example.com",
      customerPhone: "+1 617 555 0101",
      attendeeCount: 2,
      attendeeNotes: "Llega 10 minutos antes",
      status: "confirmed",
    });
  });

  it("honors the selected date and session when they match an upcoming departure", () => {
    const firstSessionStart = new Date("2026-04-15T13:00:00.000Z").getTime();
    const secondSessionStart = new Date("2026-04-16T13:00:00.000Z").getTime();

    const model = buildAdminCalendarModel({
      tours: [{ id: 1, name: "Visita guiada por Boston", meetingPoint: "Boston Common" }],
      sessions: [
        {
          id: 201,
          tourId: 1,
          startsAtUtcMs: firstSessionStart,
          endsAtUtcMs: firstSessionStart + 60 * 60 * 1000,
          maxAttendees: 18,
          bookedAttendees: 4,
          status: "scheduled",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
        {
          id: 202,
          tourId: 1,
          startsAtUtcMs: secondSessionStart,
          endsAtUtcMs: secondSessionStart + 60 * 60 * 1000,
          maxAttendees: 18,
          bookedAttendees: 0,
          status: "canceled",
          meetingPointOverride: null,
          cancelReason: "Cerrado por festivo",
          priceOverrideCents: null,
        },
      ],
      bookings: [],
      nowMs: Date.UTC(2026, 3, 1, 12, 0, 0),
      selectedDateKey: toAdminDateKey(secondSessionStart),
      selectedSessionId: 202,
    });

    expect(model.selectedDateKey).toBe(toAdminDateKey(secondSessionStart));
    expect(model.selectedSessionId).toBe(202);
    expect(model.selectedDayEvents).toHaveLength(1);
    expect(model.selectedEvent).toMatchObject({
      id: 202,
      status: "canceled",
      cancelReason: "Cerrado por festivo",
      meetingPointLabel: "Boston Common",
    });
  });

  it("falls back to the first available departure only on initial load and fills empty reservation fields with readable defaults", () => {
    const startsAt = new Date("2026-05-02T14:00:00.000Z").getTime();

    const model = buildAdminCalendarModel({
      tours: [{ id: 7, name: "Visita guiada por el MIT", meetingPoint: null }],
      sessions: [
        {
          id: 701,
          tourId: 7,
          startsAtUtcMs: startsAt,
          endsAtUtcMs: startsAt + 90 * 60 * 1000,
          maxAttendees: 12,
          bookedAttendees: 1,
          status: "scheduled",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
      ],
      nowMs: Date.UTC(2026, 4, 1, 12, 0, 0),
      bookings: [
        {
          booking: {
            id: 8701,
            publicReference: "BOS-8701",
            sessionId: 701,
            attendeeCount: 1,
            totalPriceCents: 7500,
            currency: "USD",
            status: "pending_payment",
            customerName: " ",
            customerEmail: " ",
            customerPhone: " ",
            attendeeNotes: " ",
            createdAt: null,
            paidAt: null,
          },
          tour: { id: 7, name: "Visita guiada por el MIT" },
          session: { id: 701, startsAtUtcMs: startsAt },
        },
      ],
    });

    expect(model.selectedDateKey).toBe(toAdminDateKey(startsAt));
    expect(model.selectedSessionId).toBe(701);
    expect(model.selectedEvent?.meetingPointLabel).toBe("Punto de encuentro pendiente");
    expect(model.selectedEvent?.reservationContacts[0]).toMatchObject({
      customerName: "Sin nombre registrado",
      customerEmail: "Sin correo registrado",
      customerPhone: "Sin teléfono registrado",
      attendeeNotes: "Sin notas adicionales",
      createdAtLabel: "Pendiente",
      paidAtLabel: "Pendiente",
    });
  });

  it("filters out already passed days from the admin markers and default selection", () => {
    const pastStart = new Date("2026-04-10T13:00:00.000Z").getTime();
    const futureStart = new Date("2026-04-16T13:00:00.000Z").getTime();

    const model = buildAdminCalendarModel({
      tours: [{ id: 1, name: "Visita guiada por Boston", meetingPoint: "Boston Common" }],
      sessions: [
        {
          id: 110,
          tourId: 1,
          startsAtUtcMs: pastStart,
          endsAtUtcMs: pastStart + 60 * 60 * 1000,
          maxAttendees: 18,
          bookedAttendees: 4,
          status: "scheduled",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
        {
          id: 111,
          tourId: 1,
          startsAtUtcMs: futureStart,
          endsAtUtcMs: futureStart + 60 * 60 * 1000,
          maxAttendees: 18,
          bookedAttendees: 2,
          status: "scheduled",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
      ],
      bookings: [],
      nowMs: Date.UTC(2026, 3, 15, 12, 0, 0),
    });

    expect(model.days).toHaveLength(1);
    expect(model.days[0]?.dateKey).toBe(toAdminDateKey(futureStart));
    expect(model.selectedDateKey).toBe(toAdminDateKey(futureStart));
    expect(model.selectedSessionId).toBe(111);
  });

  it("keeps an explicitly selected empty date instead of silently falling back to the first scheduled day", () => {
    const startsAt = new Date("2026-05-02T14:00:00.000Z").getTime();

    const model = buildAdminCalendarModel({
      tours: [{ id: 7, name: "Visita guiada por el MIT", meetingPoint: null }],
      sessions: [
        {
          id: 701,
          tourId: 7,
          startsAtUtcMs: startsAt,
          endsAtUtcMs: startsAt + 90 * 60 * 1000,
          maxAttendees: 12,
          bookedAttendees: 1,
          status: "scheduled",
          meetingPointOverride: null,
          cancelReason: null,
          priceOverrideCents: null,
        },
      ],
      bookings: [],
      nowMs: Date.UTC(2026, 4, 1, 12, 0, 0),
      selectedDateKey: "2099-01-01",
      selectedSessionId: 999999,
    });

    expect(model.selectedDateKey).toBe("2099-01-01");
    expect(model.selectedDayEvents).toEqual([]);
    expect(model.selectedSessionId).toBeNull();
    expect(model.selectedEvent).toBeNull();
  });
});
