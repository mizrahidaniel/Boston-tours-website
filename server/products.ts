import type { Tour, TourSession } from "../drizzle/schema";

export const DEFAULT_CURRENCY = "usd" as const;

export type CheckoutLineItemInput = {
  tour: Tour;
  session: TourSession;
  attendeeCount: number;
};

export function getSessionUnitAmount(tour: Tour, session: TourSession): number {
  return session.priceOverrideCents ?? tour.basePriceCents;
}

export function buildCheckoutLineItem({
  tour,
  session,
  attendeeCount,
}: CheckoutLineItemInput) {
  const unitAmount = getSessionUnitAmount(tour, session);
  const sessionDate = new Date(session.startsAtUtcMs).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/New_York",
  });

  return {
    quantity: attendeeCount,
    price_data: {
      currency: DEFAULT_CURRENCY,
      unit_amount: unitAmount,
      product_data: {
        name: tour.name,
        description: `${tour.shortDescription} · ${sessionDate}`,
        images: [tour.heroImageUrl],
        metadata: {
          tour_slug: tour.slug,
          source_url: tour.sourceUrl,
        },
      },
    },
  };
}
