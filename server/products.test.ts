import { describe, expect, it } from "vitest";
import { buildCheckoutLineItems, getCheckoutTotalAmount, getSessionUnitAmount } from "./products";

const tour = {
  id: 1,
  slug: "visita-guiada-mit",
  name: "Visita guiada por el MIT",
  shortDescription: "Recorre el campus del MIT con guía en español.",
  heroImageUrl: "https://cdn.example.com/mit.jpg",
  sourceUrl: "https://example.com/internal-source/visita-guiada-mit",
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

  it("builds adult, kid, and baby Stripe line items with Spanish tour context without broken summary images", () => {
    const result = buildCheckoutLineItems({
      tour: tour as never,
      session: session as never,
      party: {
        adults: 2,
        kids: 1,
        babies: 1,
      },
    });

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      quantity: 2,
      price_data: {
        unit_amount: 7500,
        product_data: {
          name: `${tour.name} · Adulto`,
          metadata: {
            tour_slug: tour.slug,
          },
        },
      },
    });
    expect(result[0].price_data.product_data).not.toHaveProperty("images");
    expect(result[1]).toMatchObject({
      quantity: 1,
      price_data: {
        unit_amount: 3750,
        product_data: {
          name: `${tour.name} · Niño`,
        },
      },
    });
    expect(result[1].price_data.product_data).not.toHaveProperty("images");
    expect(result[2]).toMatchObject({
      quantity: 1,
      price_data: {
        unit_amount: 0,
        product_data: {
          name: `${tour.name} · Bebé`,
        },
      },
    });
    expect(result[2].price_data.product_data).not.toHaveProperty("images");
    expect(result[0].price_data.product_data.description).toContain("MIT");
  });

  it("computes the mixed-party checkout total with kids at half price and babies free", () => {
    expect(
      getCheckoutTotalAmount(tour as never, session as never, {
        adults: 2,
        kids: 1,
        babies: 1,
      }),
    ).toBe(18750);
  });
});
