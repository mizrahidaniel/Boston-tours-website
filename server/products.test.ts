import { describe, expect, it } from "vitest";
import { buildCheckoutLineItem, getSessionUnitAmount } from "./products";

const tour = {
  id: 1,
  slug: "visita-guiada-mit",
  name: "Visita guiada por el MIT",
  shortDescription: "Recorre el campus del MIT con guía en español.",
  heroImageUrl: "https://cdn.example.com/mit.jpg",
  sourceUrl: "https://www.civitatis.com/es/boston/visita-guiada-mit/",
  basePriceCents: 6900,
} as const;

const session = {
  id: 11,
  startsAtUtcMs: Date.UTC(2026, 4, 10, 14, 0, 0),
  priceOverrideCents: 7500,
} as const;

describe("products helpers", () => {
  it("prefers the session override price when present", () => {
    expect(getSessionUnitAmount(tour as never, session as never)).toBe(7500);
  });

  it("builds a Stripe line item with Spanish tour context and source metadata", () => {
    const result = buildCheckoutLineItem({
      tour: tour as never,
      session: session as never,
      attendeeCount: 3,
    });

    expect(result.quantity).toBe(3);
    expect(result.price_data.unit_amount).toBe(7500);
    expect(result.price_data.product_data.name).toBe(tour.name);
    expect(result.price_data.product_data.images).toEqual([tour.heroImageUrl]);
    expect(result.price_data.product_data.metadata).toMatchObject({
      tour_slug: tour.slug,
      source_url: tour.sourceUrl,
    });
    expect(result.price_data.product_data.description).toContain("MIT");
  });
});
