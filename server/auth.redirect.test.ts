import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildAuthState, parseAuthState, sanitizeReturnPath } from "../shared/authRedirect";

const projectRoot = join(import.meta.dirname, "..");

function readProjectFile(relativePath: string) {
  return readFileSync(join(projectRoot, relativePath), "utf8");
}

describe("reservation auth redirects", () => {
  it("round-trips a safe return path through auth state", () => {
    const state = buildAuthState({
      origin: "https://example.com",
      returnPath: "/tour/visita-guiada-mit?intent=reserve&session=12#reserva",
    });

    expect(parseAuthState(state)).toEqual({
      origin: "https://example.com",
      returnPath: "/tour/visita-guiada-mit?intent=reserve&session=12#reserva",
    });
  });

  it("rejects unsafe return paths and preserves legacy state compatibility", () => {
    expect(sanitizeReturnPath("https://evil.example/steal")).toBe("/");
    expect(sanitizeReturnPath("//evil.example/steal")).toBe("/");

    const legacyState = Buffer.from("https://example.com/api/oauth/callback", "utf8").toString("base64");
    expect(parseAuthState(legacyState)).toEqual({
      origin: "https://example.com",
      returnPath: "/",
    });
  });

  it("wires the tour page and OAuth callback to resume reservation context", () => {
    const tourPage = readProjectFile("client/src/pages/TourPage.tsx");
    const oauthCallback = readProjectFile("server/_core/oauth.ts");

    expect(tourPage).toContain("buildReservationReturnPath");
    expect(tourPage).toContain('id="reserva"');
    expect(tourPage).toContain("window.location.href = getLoginUrl(returnPath);");
    expect(oauthCallback).toContain("const { origin, returnPath } = parseAuthState(state);");
    expect(oauthCallback).toContain('const safeRedirect = origin ? `${origin}${returnPath}` : returnPath;');
    expect(oauthCallback).toContain("res.redirect(302, safeRedirect);");
  });
});
