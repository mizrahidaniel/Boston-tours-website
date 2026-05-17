import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = join(import.meta.dirname, "..");

function readProjectFile(relativePath: string) {
  return readFileSync(join(projectRoot, relativePath), "utf8");
}

describe("Boston Urban Tours branding", () => {
  it("uses the new brand name, logo, and title in the shared config and public header", () => {
    const brand = readProjectFile("shared/brand.ts");
    const html = readProjectFile("client/index.html");
    const header = readProjectFile("client/src/components/PublicSiteHeader.tsx");

    expect(brand).toContain('export const BRAND_NAME = "Boston Urban Tours";');
    expect(brand).toContain('export const BRAND_NAME_UPPER = "BOSTON URBAN TOURS";');
    expect(brand).toContain("export const BRAND_LOGO_URL =");
    expect(html).toContain("<title>Tours en Boston en español | Boston Urban Tours</title>");
    expect(html).toContain('rel="icon" type="image/x-icon" href="/manus-storage/favicon_d3929489.ico"');
    expect(html).toContain('rel="icon" type="image/png" sizes="512x512" href="/manus-storage/favicon-512_b34f6dbd.png"');
    expect(html).toContain('rel="apple-touch-icon" sizes="180x180" href="/manus-storage/apple-touch-icon_910be89d.png"');
    expect(header).toContain("BRAND_LOGO_URL");
    expect(header).not.toContain("TOURS EN BOSTON");
  });

  it("defines the shared footer contact details for branded customer emails", () => {
    const brand = readProjectFile("shared/brand.ts");

    expect(brand).toContain('export const BRAND_CONTACT_NAME = "Maria Olga Isaza";');
    expect(brand).toContain('export const BRAND_CONTACT_PHONE_DISPLAY = "(617) 901-3685";');
    expect(brand).toContain('export const BRAND_CONTACT_PHONE_LINK = "tel:+16179013685";');
    expect(brand).toContain('export const BRAND_CONTACT_WHATSAPP_LINK = "https://wa.me/16179013685";');
  });

  it("renders branded email HTML with the company logo and footer links in the shared template", () => {
    const emailBranding = readProjectFile("server/emailBranding.ts");

    expect(emailBranding).toContain("<!doctype html>");
    expect(emailBranding).toContain('<html lang="es">');
    expect(emailBranding).toContain('src="${BRAND_LOGO_URL}"');
    expect(emailBranding).toContain("BRAND_CONTACT_NAME");
    expect(emailBranding).toContain("BRAND_CONTACT_PHONE_LINK");
    expect(emailBranding).toContain("BRAND_CONTACT_WHATSAPP_LINK");
  });

  it("routes customer confirmation and reminder emails through the shared branded booking-email helpers", () => {
    const webhook = readProjectFile("server/stripeWebhook.ts");
    const notifications = readProjectFile("server/notifications.ts");
    const customerEmails = readProjectFile("server/customerEmails.ts");
    const reminders = readProjectFile("server/reminders.ts");

    expect(notifications).toContain("html: payload.html");

    expect(webhook).toContain('buildBookingConfirmationEmailHtml');
    expect(webhook).toContain('buildOwnerBookingNotificationEmailHtml');
    expect(webhook).toContain("html: buildBookingConfirmationEmailHtml({");
    expect(webhook).toContain("html: buildOwnerBookingNotificationEmailHtml({");

    expect(customerEmails).toContain("buildMeetingPointMapUrl");
    expect(customerEmails).toContain("buildBookingConfirmationEmailHtml");
    expect(customerEmails).toContain("buildBookingReminderEmailHtml");
    expect(customerEmails).toContain("buildOwnerBookingNotificationEmailHtml");
    expect(customerEmails).toContain("Ver punto de encuentro en Google Maps");
    expect(customerEmails).toContain("Recordatorio de tu tour de mañana");
    expect(customerEmails).toContain("Nueva reserva confirmada");

    expect(reminders).toContain("TOUR_REMINDER_EVENT_TYPE");
    expect(reminders).toContain("hasSentCustomerNotification");
    expect(reminders).toContain("buildBookingReminderEmailHtml");
    expect(reminders).toContain("Recordatorio de tu tour de mañana");
  });
});
