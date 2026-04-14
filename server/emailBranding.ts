import {
  BRAND_CONTACT_NAME,
  BRAND_CONTACT_PHONE_DISPLAY,
  BRAND_CONTACT_PHONE_LINK,
  BRAND_CONTACT_WHATSAPP_LINK,
  BRAND_LOGO_URL,
  BRAND_NAME,
} from "../shared/brand";

export type BrandedEmailDetail = {
  label: string;
  value: string;
};

export type BrandedEmailAction = {
  label: string;
  href: string;
};

export function renderBrandedEmail(params: {
  title: string;
  greetingName: string;
  introHtml: string;
  details?: BrandedEmailDetail[];
  closingHtml?: string;
  actions?: BrandedEmailAction[];
}) {
  const detailsHtml = (params.details ?? [])
    .map(detail => `<tr><td style="padding: 8px 0; color: #64748b; font-weight: 600; vertical-align: top;">${detail.label}</td><td style="padding: 8px 0; color: #0f172a;">${detail.value}</td></tr>`)
    .join("");

  const actionsHtml = (params.actions ?? [])
    .map(
      action => `<a href="${action.href}" style="display: inline-block; margin: 0 8px 12px 0; padding: 12px 18px; border-radius: 999px; background: #0f172a; color: #ffffff; text-decoration: none; font-weight: 600;">${action.label}</a>`,
    )
    .join("");

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${params.title}</title>
  </head>
  <body style="margin: 0; background: #f8fafc; padding: 32px 16px; font-family: Inter, Arial, sans-serif; color: #0f172a;">
    <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid rgba(15, 23, 42, 0.08); box-shadow: 0 20px 60px rgba(15, 23, 42, 0.08);">
      <div style="padding: 28px 28px 20px; background: linear-gradient(180deg, #fff7ed 0%, #ffffff 100%); border-bottom: 1px solid rgba(15, 23, 42, 0.08); text-align: center;">
        <img src="${BRAND_LOGO_URL}" alt="${BRAND_NAME}" style="height: 72px; width: auto; margin: 0 auto 16px; display: block;" />
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.24em; text-transform: uppercase; color: #64748b;">${BRAND_NAME}</p>
        <h1 style="margin: 16px 0 0; font-size: 28px; line-height: 1.2; color: #0f172a;">${params.title}</h1>
      </div>
      <div style="padding: 28px; font-size: 16px; line-height: 1.7;">
        <p style="margin-top: 0;">Hola ${params.greetingName},</p>
        ${params.introHtml}
        ${detailsHtml ? `<div style="margin: 24px 0; padding: 20px 24px; background: #f8fafc; border-radius: 20px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">${detailsHtml}</table></div>` : ""}
        ${actionsHtml ? `<div style="margin: 24px 0 12px;">${actionsHtml}</div>` : ""}
        ${params.closingHtml ?? `<p style="margin-bottom: 0;">Gracias por confiar en ${BRAND_NAME}.</p>`}
      </div>
      <div style="padding: 20px 28px 28px; background: #0f172a; color: #e2e8f0;">
        <p style="margin: 0 0 10px; font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: #cbd5e1;">Contacto</p>
        <p style="margin: 0 0 8px; font-size: 16px; font-weight: 600; color: #ffffff;">${BRAND_CONTACT_NAME}</p>
        <p style="margin: 0 0 14px; font-size: 14px; color: #cbd5e1;">Si necesitas ayuda con tu reserva, puedes llamarnos o escribirnos por WhatsApp.</p>
        <p style="margin: 0;">
          <a href="${BRAND_CONTACT_PHONE_LINK}" style="color: #fbbf24; text-decoration: none; font-weight: 600;">${BRAND_CONTACT_PHONE_DISPLAY}</a>
          <span style="color: #64748b; padding: 0 8px;">•</span>
          <a href="${BRAND_CONTACT_WHATSAPP_LINK}" style="color: #fbbf24; text-decoration: none; font-weight: 600;">WhatsApp</a>
        </p>
      </div>
    </div>
  </body>
</html>`;
}
