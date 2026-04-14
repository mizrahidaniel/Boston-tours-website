import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";

import {
  applyHomeSeo,
  HOME_DESCRIPTION,
  HOME_KEYWORDS,
  HOME_TITLE,
} from "../client/src/lib/homeSeo";

describe("applyHomeSeo", () => {
  it("sets a homepage title with compliant length and injects description and keywords", () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body></body></html>`);
    const { document } = dom.window;

    applyHomeSeo(document);

    expect(document.title).toBe(HOME_TITLE);
    expect(HOME_TITLE.length).toBeGreaterThanOrEqual(30);
    expect(HOME_TITLE.length).toBeLessThanOrEqual(60);
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      HOME_DESCRIPTION,
    );
    expect(document.querySelector('meta[name="keywords"]')?.getAttribute("content")).toBe(
      HOME_KEYWORDS,
    );
    expect(HOME_KEYWORDS).toContain("tours en Boston");
    expect(HOME_KEYWORDS).toContain("tour del MIT en español");
  });
});
