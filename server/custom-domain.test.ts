import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import { applyHomeSeo } from "../client/src/lib/homeSeo";
import { formatCustomerSender } from "../server/notifications";
import { buildAuthState, parseAuthState } from "../shared/authRedirect";

describe("custom domain alignment", () => {
  it("formats a plain sender email with the brand name for transactional email", () => {
    expect(formatCustomerSender("reservas@bostonurbantours.com")).toBe(
      "Boston Urban Tours <reservas@bostonurbantours.com>",
    );
    expect(formatCustomerSender("Boston Urban Tours <reservas@bostonurbantours.com>")).toBe(
      "Boston Urban Tours <reservas@bostonurbantours.com>",
    );
  });

  it("keeps homepage canonical metadata on the custom domain", () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body></body></html>`, {
      url: "https://bostonurbantours.com/",
    });
    const { document } = dom.window;

    applyHomeSeo(document);

    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://bostonurbantours.com/",
    );
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
      "https://bostonurbantours.com/",
    );
  });

  it("preserves the custom domain through OAuth state parsing for redirects", () => {
    const state = buildAuthState({
      origin: "https://bostonurbantours.com",
      returnPath: "/cuenta?checkout=success&booking=ABC123",
    });

    expect(parseAuthState(state)).toEqual({
      origin: "https://bostonurbantours.com",
      returnPath: "/cuenta?checkout=success&booking=ABC123",
    });
  });

  it("ships static HTML metadata with the custom domain", () => {
    const indexHtml = readFileSync(resolve(__dirname, "../client/index.html"), "utf8");

    expect(indexHtml).toContain('<link rel="canonical" href="https://bostonurbantours.com/" />');
    expect(indexHtml).toContain('<meta property="og:url" content="https://bostonurbantours.com/" />');
  });
});
