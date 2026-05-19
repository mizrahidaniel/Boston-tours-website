import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import {
  applyHomeSeo,
  applyNoIndexSeo,
  applyTourSeo,
  HOME_DESCRIPTION,
  HOME_KEYWORDS,
  HOME_TITLE,
} from "../client/src/lib/homeSeo";

describe("SEO helpers", () => {
  it("sets the homepage title, canonical metadata, and detectable keywords", () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body></body></html>`, {
      url: "https://bostontour-gymiweva.manus.space/",
    });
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
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("index, follow");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://bostontour-gymiweva.manus.space/",
    );
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(HOME_TITLE);
    expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute("content")).toBe("summary");
    expect(HOME_KEYWORDS).toContain("tours en Boston");
    expect(HOME_KEYWORDS).toContain("tour del MIT en español");
    expect(HOME_DESCRIPTION).toContain("a pie");
    expect(HOME_KEYWORDS).toContain("walking tours en Boston");
  });

  it("builds route-specific metadata for a tour detail page", () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body></body></html>`, {
      url: "https://bostontour-gymiweva.manus.space/tour/visita-guiada-mit",
    });
    const { document } = dom.window;

    applyTourSeo(
      {
        slug: "visita-guiada-mit",
        name: "Visita guiada por el MIT",
        shortDescription: "Recorre el campus del MIT con guía en español.",
        fullDescription: "Explora el MIT, su arquitectura y su historia con una visita guiada pensada para viajeros hispanohablantes.",
        meetingPoint: "77 Massachusetts Ave, Cambridge",
        heroImageUrl: "https://cdn.example.com/mit-tour.jpg",
      },
      document,
    );

    expect(document.title).toBe("Visita guiada por el MIT | Boston Urban Tours");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://bostontour-gymiweva.manus.space/tour/visita-guiada-mit",
    );
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toContain(
      "recorrido a pie",
    );
    expect(document.querySelector('meta[name="keywords"]')?.getAttribute("content")).toContain(
      "tour del MIT en español",
    );
    expect(document.querySelector('meta[name="keywords"]')?.getAttribute("content")).toContain(
      "tour a pie en Boston",
    );
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
      "https://bostontour-gymiweva.manus.space/tour/visita-guiada-mit",
    );
    expect(document.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
      "https://cdn.example.com/mit-tour.jpg",
    );
    expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute("content")).toBe(
      "summary_large_image",
    );
  });

  it("marks private or error routes as noindex", () => {
    const dom = new JSDOM(`<!doctype html><html><head></head><body></body></html>`, {
      url: "https://bostontour-gymiweva.manus.space/admin",
    });
    const { document } = dom.window;

    applyNoIndexSeo(
      "Administración | Boston Urban Tours",
      "Área de administración privada para gestionar reservas y operaciones.",
      "/admin",
      document,
    );

    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://bostontour-gymiweva.manus.space/admin",
    );
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(
      "Administración | Boston Urban Tours",
    );
  });
});
