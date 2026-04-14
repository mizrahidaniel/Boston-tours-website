import { BRAND_LOGO_URL, BRAND_NAME } from "../shared/brand";

export type BrandedEmailDetail = {
  label: string;
  value: string;
};

export function renderBrandedEmail(params: {
  title: string;
  greetingName: string;
  introHtml: string;
  details?: BrandedEmailDetail[];
  closingHtml?: string;
}) {
  const detailsHtml = (params.details ?? [])
    .map(detail => `<tr><td style="padding: 8px 0; color: #64748b; font-weight: 600; vertical-align: top;">${detail.label}</td><td style="padding: 8px 0; color: #0f172a;">${detail.value}</td></tr>`)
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
        ${params.closingHtml ?? `<p style="margin-bottom: 0;">Gracias por confiar en ${BRAND_NAME}.</p>`}
      </div>
    </div>
  </body>
</html>`;
}
