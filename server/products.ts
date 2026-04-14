import type { Tour, TourSession } from "../drizzle/schema";
import { calculateBookingTotalCents, formatBookingPartyLabel, type BookingParty } from "../shared/booking";

export const DEFAULT_CURRENCY = "usd" as const;

export type CheckoutLineItemInput = {
  tour: Tour;
  session: TourSession;
  party: BookingParty;
};

export function getSessionUnitAmount(tour: Tour, session: TourSession): number {
  return session.priceOverrideCents ?? tour.basePriceCents;
}

export function buildCheckoutLineItems({
  tour,
  session,
  party,
}: CheckoutLineItemInput) {
  const unitAmount = getSessionUnitAmount(tour, session);
  const childUnitAmount = Math.round(unitAmount * 0.5);
  const sessionDate = new Date(session.startsAtUtcMs).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/New_York",
  });

  const baseProductData = {
    description: `${tour.shortDescription} · ${sessionDate}`,
    images: [tour.heroImageUrl],
    metadata: {
      tour_slug: tour.slug,
    },
  };

  const lineItems = [];

  if (party.adults > 0) {
    lineItems.push({
      quantity: party.adults,
      price_data: {
        currency: DEFAULT_CURRENCY,
        unit_amount: unitAmount,
        product_data: {
          ...baseProductData,
          name: `${tour.name} · Adulto`,
        },
      },
    });
  }

  if (party.kids > 0) {
    lineItems.push({
      quantity: party.kids,
      price_data: {
        currency: DEFAULT_CURRENCY,
        unit_amount: childUnitAmount,
        product_data: {
          ...baseProductData,
          name: `${tour.name} · Niño`,
        },
      },
    });
  }

  if (party.babies > 0) {
    lineItems.push({
      quantity: party.babies,
      price_data: {
        currency: DEFAULT_CURRENCY,
        unit_amount: 0,
        product_data: {
          ...baseProductData,
          name: `${tour.name} · Bebé`,
        },
      },
    });
  }

  return lineItems;
}

export function buildPartySummaryForCheckout(party: BookingParty) {
  return formatBookingPartyLabel(party);
}

export function getCheckoutTotalAmount(tour: Tour, session: TourSession, party: BookingParty) {
  const unitAmount = getSessionUnitAmount(tour, session);
  return calculateBookingTotalCents(unitAmount, party);
}
