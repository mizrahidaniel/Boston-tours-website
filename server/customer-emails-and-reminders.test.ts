import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  getSessionById: vi.fn(),
  getTourById: vi.fn(),
  getUserById: vi.fn(),
  hasSentCustomerNotification: vi.fn(),
  listBookingsForAdmin: vi.fn(),
}));

vi.mock("./notifications", () => ({
  sendCustomerEmail: vi.fn(),
}));

import {
  buildBookingConfirmationEmailHtml,
  buildBookingReminderEmailHtml,
} from "./customerEmails";
import { sendDueTourReminderEmails, TOUR_REMINDER_EVENT_TYPE } from "./reminders";
import {
  getSessionById,
  getTourById,
  getUserById,
  hasSentCustomerNotification,
  listBookingsForAdmin,
} from "./db";
import { sendCustomerEmail } from "./notifications";

const mockedGetSessionById = vi.mocked(getSessionById);
const mockedGetTourById = vi.mocked(getTourById);
const mockedGetUserById = vi.mocked(getUserById);
const mockedHasSentCustomerNotification = vi.mocked(hasSentCustomerNotification);
const mockedListBookingsForAdmin = vi.mocked(listBookingsForAdmin);
const mockedSendCustomerEmail = vi.mocked(sendCustomerEmail);

describe("customer booking email rendering", () => {
  it("renders the shared footer, booking summary, and map action in confirmation emails", () => {
    const html = buildBookingConfirmationEmailHtml({
      customerName: "Daniel",
      tourName: "Visita guiada por Boston",
      startsAtUtcMs: Date.UTC(2026, 4, 18, 14, 0),
      attendeeCount: 4,
      adults: 2,
      kids: 1,
      babies: 1,
      totalPriceCents: 22500,
      publicReference: "BOS-TEST-001",
      meetingPoint: "Boston Public Library, Copley Square",
      customerPhone: "(617) 901-3685",
      attendeeNotes: "Llegaremos unos minutos antes.",
    });

    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Maria Olga Isaza");
    expect(html).toContain("(617) 901-3685");
    expect(html).toContain("https://wa.me/16179013685");
    expect(html).toContain("BOS-TEST-001");
    expect(html).toContain("Boston Public Library, Copley Square");
    expect(html).toContain("Ver punto de encuentro en Google Maps");
    expect(html).toContain("Teléfono de contacto");
    expect(html).toContain("Notas de la reserva");
  });

  it("renders the reminder variant with the expected subject copy and map action", () => {
    const html = buildBookingReminderEmailHtml({
      customerName: "Daniel",
      tourName: "Visita guiada por el MIT",
      startsAtUtcMs: Date.UTC(2026, 4, 19, 14, 0),
      attendeeCount: 2,
      adults: 2,
      kids: 0,
      babies: 0,
      totalPriceCents: 15000,
      publicReference: "MIT-TEST-002",
      meetingPoint: "77 Massachusetts Ave, Cambridge, MA",
      customerPhone: "+1 617-555-0101",
      attendeeNotes: null,
    });

    expect(html).toContain("Recordatorio de tu tour de mañana");
    expect(html).toContain("Abrir mapa del punto de encuentro");
    expect(html).toContain("77 Massachusetts Ave, Cambridge, MA");
  });

  it("preserves cent-level discounted totals in reminder emails", () => {
    const html = buildBookingReminderEmailHtml({
      customerName: "Daniel",
      tourName: "Visita guiada por Boston",
      startsAtUtcMs: Date.UTC(2026, 4, 20, 14, 0),
      attendeeCount: 1,
      adults: 1,
      kids: 0,
      babies: 0,
      totalPriceCents: 50,
      publicReference: "BOS-DISCOUNT-001",
      meetingPoint: "Boston Common",
      customerPhone: "+1 617-555-0101",
      attendeeNotes: null,
    });

    expect(html).toContain("BOS-DISCOUNT-001");
    expect(html).toContain("US$ 0.50");
  });
});

describe("24-hour reminder dispatch", () => {
  const nowUtcMs = Date.UTC(2026, 4, 17, 14, 0);

  beforeEach(() => {
    vi.clearAllMocks();

    mockedSendCustomerEmail.mockResolvedValue({
      delivered: true,
      skipped: false,
      status: "sent",
      notificationLogId: 1,
    });
  });

  it("sends one branded reminder for due confirmed bookings that have not already been notified", async () => {
    mockedListBookingsForAdmin.mockResolvedValue([
      {
        id: 41,
        userId: 7,
        tourId: 9,
        sessionId: 12,
        status: "confirmed",
        customerEmail: "traveler@example.com",
        customerName: "Daniel",
        customerPhone: "+1 617-555-0101",
        publicReference: "BOS-41",
        attendeeCount: 4,
        adults: 2,
        kids: 1,
        babies: 1,
        totalPriceCents: 22500,
        attendeeNotes: "Vamos con cochecito.",
      },
    ] as never);
    mockedHasSentCustomerNotification.mockResolvedValue(false);
    mockedGetSessionById.mockResolvedValue({
      id: 12,
      status: "scheduled",
      startsAtUtcMs: nowUtcMs + 24 * 60 * 60 * 1000 - 30 * 60 * 1000,
      meetingPointOverride: "Boston Public Library, Copley Square",
    } as never);
    mockedGetTourById.mockResolvedValue({
      id: 9,
      name: "Visita guiada por Boston",
      meetingPoint: "Boston Public Library, Copley Square",
    } as never);
    mockedGetUserById.mockResolvedValue({
      id: 7,
      name: "Daniel",
    } as never);

    const result = await sendDueTourReminderEmails(nowUtcMs);

    expect(result).toEqual({
      scannedCount: 1,
      eligibleCount: 1,
      sentCount: 1,
      skippedCount: 0,
    });
    expect(mockedHasSentCustomerNotification).toHaveBeenCalledWith(41, TOUR_REMINDER_EVENT_TYPE);
    expect(mockedSendCustomerEmail).toHaveBeenCalledTimes(1);
    expect(mockedSendCustomerEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        bookingId: 41,
        recipient: "traveler@example.com",
        eventType: TOUR_REMINDER_EVENT_TYPE,
        subject: "Recordatorio de tu tour de mañana: Visita guiada por Boston",
        html: expect.stringContaining("Abrir mapa del punto de encuentro"),
      }),
    );
  });

  it("skips already-notified or out-of-window bookings without sending duplicate reminders", async () => {
    mockedListBookingsForAdmin.mockResolvedValue([
      {
        id: 51,
        userId: 7,
        tourId: 9,
        sessionId: 12,
        status: "confirmed",
        customerEmail: "traveler@example.com",
        customerName: "Daniel",
        customerPhone: "+1 617-555-0101",
        publicReference: "BOS-51",
        attendeeCount: 2,
        adults: 2,
        kids: 0,
        babies: 0,
        totalPriceCents: 15000,
        attendeeNotes: null,
      },
      {
        id: 52,
        userId: 7,
        tourId: 9,
        sessionId: 13,
        status: "confirmed",
        customerEmail: "traveler@example.com",
        customerName: "Daniel",
        customerPhone: "+1 617-555-0101",
        publicReference: "BOS-52",
        attendeeCount: 2,
        adults: 2,
        kids: 0,
        babies: 0,
        totalPriceCents: 15000,
        attendeeNotes: null,
      },
    ] as never);

    mockedHasSentCustomerNotification
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    mockedGetSessionById.mockResolvedValue({
      id: 13,
      status: "scheduled",
      startsAtUtcMs: nowUtcMs + 30 * 60 * 60 * 1000,
      meetingPointOverride: null,
    } as never);
    mockedGetTourById.mockResolvedValue({
      id: 9,
      name: "Visita guiada por Boston",
      meetingPoint: "Boston Public Library, Copley Square",
    } as never);
    mockedGetUserById.mockResolvedValue({
      id: 7,
      name: "Daniel",
    } as never);

    const result = await sendDueTourReminderEmails(nowUtcMs);

    expect(result).toEqual({
      scannedCount: 2,
      eligibleCount: 0,
      sentCount: 0,
      skippedCount: 1,
    });
    expect(mockedSendCustomerEmail).not.toHaveBeenCalled();
  });
});
