import { logNotification } from "./db";
import { notifyOwner } from "./_core/notification";
import { ENV } from "./_core/env";

export type CustomerEmailPayload = {
  bookingId: number;
  userId: number;
  recipient: string;
  subject: string;
  html: string;
  eventType: string;
};

export type OwnerEmailPayload = {
  bookingId: number;
  userId: number;
  recipient: string;
  subject: string;
  html: string;
  eventType: string;
};

export const OWNER_BOOKING_NOTIFICATION_RECIPIENT = "moisaza@gmail.com";

export function formatCustomerSender(fromEmail: string) {
  return fromEmail.includes("<") ? fromEmail : `Boston Urban Tours <${fromEmail}>`;
}

export async function sendCustomerEmail(payload: CustomerEmailPayload) {
  if (!ENV.resendApiKey || !ENV.resendFromEmail) {
    await logNotification({
      bookingId: payload.bookingId,
      userId: payload.userId,
      channel: "email_customer",
      eventType: payload.eventType,
      recipient: payload.recipient,
      status: "skipped",
      errorMessage: "RESEND_API_KEY o RESEND_FROM_EMAIL no están configurados.",
    });
    return { delivered: false, skipped: true } as const;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ENV.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: formatCustomerSender(ENV.resendFromEmail),
      to: [payload.recipient],
      subject: payload.subject,
      html: payload.html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    await logNotification({
      bookingId: payload.bookingId,
      userId: payload.userId,
      channel: "email_customer",
      eventType: payload.eventType,
      recipient: payload.recipient,
      status: "failed",
      errorMessage: detail || "No se pudo enviar el correo transaccional.",
    });
    return { delivered: false, skipped: false } as const;
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  await logNotification({
    bookingId: payload.bookingId,
    userId: payload.userId,
    channel: "email_customer",
    eventType: payload.eventType,
    recipient: payload.recipient,
    status: "sent",
    providerMessageId: data.id,
  });
  return { delivered: true, skipped: false } as const;
}

export async function sendOwnerEmail(payload: OwnerEmailPayload) {
  if (!ENV.resendApiKey || !ENV.resendFromEmail) {
    await logNotification({
      bookingId: payload.bookingId,
      userId: payload.userId,
      channel: "owner_alert",
      eventType: payload.eventType,
      recipient: payload.recipient,
      status: "skipped",
      errorMessage: "RESEND_API_KEY o RESEND_FROM_EMAIL no están configurados.",
    });
    return { delivered: false, skipped: true } as const;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ENV.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: formatCustomerSender(ENV.resendFromEmail),
      to: [payload.recipient],
      subject: payload.subject,
      html: payload.html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    await logNotification({
      bookingId: payload.bookingId,
      userId: payload.userId,
      channel: "owner_alert",
      eventType: payload.eventType,
      recipient: payload.recipient,
      status: "failed",
      errorMessage: detail || "No se pudo enviar el correo de aviso al propietario.",
    });
    return { delivered: false, skipped: false } as const;
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  await logNotification({
    bookingId: payload.bookingId,
    userId: payload.userId,
    channel: "owner_alert",
    eventType: payload.eventType,
    recipient: payload.recipient,
    status: "sent",
    providerMessageId: data.id,
  });
  return { delivered: true, skipped: false } as const;
}

export async function notifyOwnerAboutBooking(title: string, content: string, bookingId?: number, userId?: number) {
  const delivered = await notifyOwner({ title, content });
  await logNotification({
    bookingId,
    userId,
    channel: "owner_alert",
    eventType: "owner_alert",
    recipient: OWNER_BOOKING_NOTIFICATION_RECIPIENT,
    status: delivered ? "sent" : "failed",
    errorMessage: delivered ? null : "No se pudo entregar la notificación al propietario.",
  });
  return delivered;
}
