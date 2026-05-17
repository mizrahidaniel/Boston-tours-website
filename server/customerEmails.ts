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

export type OwnerBookingStatusEmailInput = OwnerBookingNotificationEmailInput & {
  refundAmountCents?: number | null;
  requestReason?: string | null;
  adminNotes?: string | null;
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

function buildCustomerWhatsAppLink(phone: string) {
  const digitsOnly = phone.replace(/\D/g, "");
  const normalizedPhone = digitsOnly.length === 10 ? `1${digitsOnly}` : digitsOnly;

  if (!normalizedPhone) {
    return phone;
  }

  return `<a href="https://wa.me/${normalizedPhone}" style="color: #0f172a; font-weight: 600;">${phone}</a>`;
}

function buildOwnerBookingNotificationDetails(input: OwnerBookingNotificationEmailInput) {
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
            value: buildCustomerWhatsAppLink(input.customerPhone),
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
  ];
}

function buildOwnerBookingStatusEmailHtml(
  input: OwnerBookingStatusEmailInput,
  config: {
    title: string;
    introHtml: string;
    extraDetails?: Array<{ label: string; value: string }>;
    closingHtml: string;
  },
) {
  return renderBrandedEmail({
    title: config.title,
    greetingName: "Maria Olga",
    introHtml: config.introHtml,
    details: [
      ...buildOwnerBookingNotificationDetails(input),
      ...(config.extraDetails ?? []),
    ],
    actions: [
      {
        label: "Abrir punto de encuentro",
        href: buildMeetingPointMapUrl(input.meetingPoint),
      },
    ],
    closingHtml: config.closingHtml,
  });
}

export function buildOwnerBookingNotificationEmailHtml(input: OwnerBookingNotificationEmailInput) {
  return buildOwnerBookingStatusEmailHtml(input, {
    title: "Nueva reserva confirmada",
    introHtml:
      `<p>Se acaba de confirmar una nueva reserva para <strong>${input.tourName}</strong>.</p>` +
      `<p>Te compartimos los datos principales del viajero para que puedas hacer seguimiento si lo necesitas.</p>`,
    closingHtml:
      `<p style="margin-bottom: 0;">Este aviso se envía automáticamente cuando Stripe confirma el pago de una nueva reserva.</p>`,
  });
}

export function buildOwnerRefundProcessedEmailHtml(input: OwnerBookingStatusEmailInput) {
  return buildOwnerBookingStatusEmailHtml(input, {
    title: `Reembolso procesado: ${input.tourName}`,
    introHtml:
      `<p>Se ha procesado un reembolso para la reserva <strong>${input.publicReference}</strong>.</p>` +
      `<p>La cancelación ya quedó resuelta y el reembolso fue enviado desde Stripe.</p>`,
    extraDetails: input.refundAmountCents
      ? [
          {
            label: "Importe reembolsado",
            value: `US$ ${(input.refundAmountCents / 100).toFixed(2)}`,
          },
        ]
      : [],
    closingHtml:
      `<p style="margin-bottom: 0;">Este aviso se genera automáticamente cuando una cancelación termina con reembolso procesado.</p>`,
  });
}

export function buildOwnerCancellationRequestedEmailHtml(input: OwnerBookingStatusEmailInput) {
  return buildOwnerBookingStatusEmailHtml(input, {
    title: `Solicitud de cancelación recibida: ${input.tourName}`,
    introHtml:
      `<p>Se recibió una nueva solicitud de cancelación para la reserva <strong>${input.publicReference}</strong>.</p>` +
      `<p>La solicitud no activa un reembolso automático y queda pendiente de revisión o seguimiento operativo.</p>`,
    extraDetails: input.requestReason
      ? [
          {
            label: "Motivo indicado",
            value: input.requestReason,
          },
        ]
      : [],
    closingHtml:
      `<p style="margin-bottom: 0;">Este aviso se genera automáticamente cuando un viajero solicita cancelar dentro de la ventana sin reembolso automático.</p>`,
  });
}

export function buildOwnerCancellationApprovedWithoutRefundEmailHtml(input: OwnerBookingStatusEmailInput) {
  return buildOwnerBookingStatusEmailHtml(input, {
    title: `Cancelación aprobada sin reembolso: ${input.tourName}`,
    introHtml:
      `<p>La cancelación de la reserva <strong>${input.publicReference}</strong> fue aprobada sin reembolso.</p>` +
      `<p>La plaza ya quedó liberada y la reserva pasó al estado final sin devolución de pago.</p>`,
    extraDetails: [
      {
        label: "Importe original",
        value: `US$ ${(input.totalPriceCents / 100).toFixed(2)}`,
      },
      ...(input.adminNotes
        ? [
            {
              label: "Notas administrativas",
              value: input.adminNotes,
            },
          ]
        : []),
    ],
    closingHtml:
      `<p style="margin-bottom: 0;">Este aviso se envía automáticamente cuando una solicitud de cancelación se resuelve sin reembolso.</p>`,
  });
}
