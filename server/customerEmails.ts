import { formatBookingPartyLabel, normalizeBookingParty } from "../shared/booking";
import { renderBrandedEmail } from "./emailBranding";

const EASTERN_TIMEZONE = "America/New_York";

export type CustomerBookingEmailInput = {
  customerName: string;
  tourName: string;
  startsAtUtcMs: number;
  attendeeCount: number;
  adults: number;
  kids: number;
  babies: number;
  totalPriceCents: number;
  publicReference: string;
  meetingPoint: string;
  customerPhone?: string | null;
  attendeeNotes?: string | null;
};

export type OwnerBookingNotificationEmailInput = CustomerBookingEmailInput & {
  customerEmail?: string | null;
};

export function formatBookingDateLabel(startsAtUtcMs: number) {
  return new Date(startsAtUtcMs).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: EASTERN_TIMEZONE,
  });
}

export function buildMeetingPointMapUrl(meetingPoint: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meetingPoint)}`;
}

function buildBookingDetails(input: CustomerBookingEmailInput) {
  const party = normalizeBookingParty(
    {
      adults: input.adults,
      kids: input.kids,
      babies: input.babies,
    },
    input.attendeeCount,
  );

  return [
    {
      label: "Referencia",
      value: input.publicReference,
    },
    {
      label: "Fecha",
      value: formatBookingDateLabel(input.startsAtUtcMs),
    },
    {
      label: "Punto de encuentro",
      value: input.meetingPoint,
    },
    {
      label: "Asistentes",
      value: formatBookingPartyLabel(party),
    },
    {
      label: "Total",
      value: `US$ ${(input.totalPriceCents / 100).toFixed(2)}`,
    },
    ...(input.customerPhone
      ? [
          {
            label: "Teléfono de contacto",
            value: input.customerPhone,
          },
        ]
      : []),
    ...(input.attendeeNotes
      ? [
          {
            label: "Notas de la reserva",
            value: input.attendeeNotes,
          },
        ]
      : []),
  ];
}

export function buildBookingConfirmationEmailHtml(input: CustomerBookingEmailInput) {
  return renderBrandedEmail({
    title: "Reserva confirmada",
    greetingName: input.customerName,
    introHtml:
      `<p>Tu reserva para <strong>${input.tourName}</strong> ya está confirmada.</p>` +
      `<p>A continuación encontrarás un resumen claro de tu reserva y el acceso directo al punto de encuentro para que llegues con tiempo.</p>`,
    details: buildBookingDetails(input),
    actions: [
      {
        label: "Ver punto de encuentro en Google Maps",
        href: buildMeetingPointMapUrl(input.meetingPoint),
      },
    ],
    closingHtml:
      `<p style="margin-bottom: 0;">Te recomendamos llegar 10 minutos antes de la hora indicada. Si surge cualquier cambio, responderemos desde el mismo contacto oficial de Boston Urban Tours.</p>`,
  });
}

export function buildBookingReminderEmailHtml(input: CustomerBookingEmailInput) {
  return renderBrandedEmail({
    title: "Recordatorio de tu tour de mañana",
    greetingName: input.customerName,
    introHtml:
      `<p>Queríamos recordarte que tu experiencia <strong>${input.tourName}</strong> es mañana.</p>` +
      `<p>Te compartimos nuevamente la información clave de tu reserva y el enlace al mapa del punto de encuentro para que lo tengas a mano.</p>`,
    details: buildBookingDetails(input),
    actions: [
      {
        label: "Abrir mapa del punto de encuentro",
        href: buildMeetingPointMapUrl(input.meetingPoint),
      },
    ],
    closingHtml:
      `<p style="margin-bottom: 0;">Si necesitas avisarnos de un retraso o tienes alguna duda de última hora, puedes contactar directamente al equipo desde los datos incluidos al final de este correo.</p>`,
  });
}

export function buildOwnerBookingNotificationEmailHtml(input: OwnerBookingNotificationEmailInput) {
  const party = normalizeBookingParty(
    {
      adults: input.adults,
      kids: input.kids,
      babies: input.babies,
    },
    input.attendeeCount,
  );

  return renderBrandedEmail({
    title: "Nueva reserva confirmada",
    greetingName: "Maria Olga",
    introHtml:
      `<p>Se acaba de confirmar una nueva reserva para <strong>${input.tourName}</strong>.</p>` +
      `<p>Te compartimos los datos principales del viajero para que puedas hacer seguimiento si lo necesitas.</p>`,
    details: [
      {
        label: "Referencia",
        value: input.publicReference,
      },
      {
        label: "Tour",
        value: input.tourName,
      },
      {
        label: "Fecha",
        value: formatBookingDateLabel(input.startsAtUtcMs),
      },
      {
        label: "Punto de encuentro",
        value: input.meetingPoint,
      },
      {
        label: "Asistentes",
        value: formatBookingPartyLabel(party),
      },
      {
        label: "Total",
        value: `US$ ${(input.totalPriceCents / 100).toFixed(2)}`,
      },
      {
        label: "Cliente",
        value: input.customerName,
      },
      ...(input.customerEmail
        ? [
            {
              label: "Email del cliente",
              value: input.customerEmail,
            },
          ]
        : []),
      ...(input.customerPhone
        ? [
            {
              label: "Teléfono del cliente",
              value: input.customerPhone,
            },
          ]
        : []),
      ...(input.attendeeNotes
        ? [
            {
              label: "Notas",
              value: input.attendeeNotes,
            },
          ]
        : []),
    ],
    actions: [
      {
        label: "Abrir punto de encuentro",
        href: buildMeetingPointMapUrl(input.meetingPoint),
      },
    ],
    closingHtml:
      `<p style="margin-bottom: 0;">Este aviso se envía automáticamente cuando Stripe confirma el pago de una nueva reserva.</p>`,
  });
}
