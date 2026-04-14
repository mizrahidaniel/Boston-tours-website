import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = join(import.meta.dirname, "..");

function readProjectFile(relativePath: string) {
  return readFileSync(join(projectRoot, relativePath), "utf8");
}

describe("Boston Urban Tours branding", () => {
  it("uses the new brand name in the shared config, HTML title, and public header", () => {
    const brand = readProjectFile("shared/brand.ts");
    const html = readProjectFile("client/index.html");
    const header = readProjectFile("client/src/components/PublicSiteHeader.tsx");

    expect(brand).toContain('export const BRAND_NAME = "Boston Urban Tours";');
    expect(brand).toContain('export const BRAND_NAME_UPPER = "BOSTON URBAN TOURS";');
    expect(html).toContain("<title>Tours en Boston en español | Boston Urban Tours</title>");
    expect(header).toContain('BRAND_NAME_UPPER');
    expect(header).not.toContain("TOURS EN BOSTON");
  });

  it("uses the shared brand name in Stripe confirmation messaging", () => {
    const webhook = readProjectFile("server/stripeWebhook.ts");

    expect(webhook).toContain('import { BRAND_NAME } from "../shared/brand";');
    expect(webhook).toContain('Gracias por reservar con ${BRAND_NAME}.');
    expect(webhook).not.toContain("Gracias por reservar con Tours en Boston.");
  });
});
