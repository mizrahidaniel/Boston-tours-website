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
    expect(header).toContain("BRAND_LOGO_URL");
    expect(header).not.toContain("TOURS EN BOSTON");
  });

  it("renders branded email HTML with the company logo in the shared template", () => {
    const emailBranding = readProjectFile("server/emailBranding.ts");

    expect(emailBranding).toContain('import { BRAND_LOGO_URL, BRAND_NAME } from "../shared/brand";');
    expect(emailBranding).toContain("<!doctype html>");
    expect(emailBranding).toContain("<html lang=\"es\">");
    expect(emailBranding).toContain("<img src=\"${BRAND_LOGO_URL}\"");
    expect(emailBranding).toContain('Gracias por confiar en ${BRAND_NAME}.');
  });

  it("routes every customer email flow through branded HTML helpers", () => {
    const webhook = readProjectFile("server/stripeWebhook.ts");
    const routers = readProjectFile("server/routers.ts");
    const notifications = readProjectFile("server/notifications.ts");

    expect(notifications).toContain("html: payload.html");

    expect(webhook).toContain('import { renderBrandedEmail } from "./emailBranding";');
    expect(webhook).toContain("html: buildBookingEmailHtml({");
    expect(webhook).toContain("return renderBrandedEmail({");

    expect(routers).toContain('html: renderBrandedEmail({');
    expect((routers.match(/html: renderBrandedEmail\(\{/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((routers.match(/sendCustomerEmail\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
