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

  it("uses the centralized branded email helper for Stripe confirmation messaging", () => {
    const webhook = readProjectFile("server/stripeWebhook.ts");
    const emailBranding = readProjectFile("server/emailBranding.ts");

    expect(webhook).toContain('import { renderBrandedEmail } from "./emailBranding";');
    expect(webhook).toContain("buildBookingEmailHtml");
    expect(emailBranding).toContain('import { BRAND_LOGO_URL, BRAND_NAME } from "../shared/brand";');
    expect(emailBranding).toContain('Gracias por confiar en ${BRAND_NAME}.');
  });
});
