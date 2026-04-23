export type BookingParty = {
  adults: number;
  kids: number;
  babies: number;
};

export const MAX_BOOKING_ATTENDEES = 25;
export const MIN_PARTICIPANTS_NOTICE =
  "Nota: Si el número de participantes registrados es inferior a 3, nos reservamos el derecho de cancelar la salida.";

function toSafeCount(value: number | null | undefined) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value ?? 0));
}

export function getTotalAttendees(party: BookingParty) {
  return party.adults + party.kids + party.babies;
}

export function normalizeBookingParty(
  party: Partial<BookingParty> | null | undefined,
  fallbackAttendeeCount = 1,
): BookingParty {
  const adults = toSafeCount(party?.adults);
  const kids = toSafeCount(party?.kids);
  const babies = toSafeCount(party?.babies);
  const total = adults + kids + babies;

  if (total > 0) {
    return { adults, kids, babies };
  }

  return {
    adults: Math.max(1, toSafeCount(fallbackAttendeeCount)),
    kids: 0,
    babies: 0,
  };
}

export function calculateBookingTotalCents(unitPriceCents: number, party: BookingParty) {
  const kidUnitPrice = Math.round(unitPriceCents * 0.5);
  return (party.adults * unitPriceCents) + (party.kids * kidUnitPrice);
}

export function formatBookingPartyLabel(party: BookingParty) {
  const segments: string[] = [];

  if (party.adults > 0) {
    segments.push(`${party.adults} adulto${party.adults === 1 ? "" : "s"}`);
  }

  if (party.kids > 0) {
    segments.push(`${party.kids} niño${party.kids === 1 ? "" : "s"}`);
  }

  if (party.babies > 0) {
    segments.push(`${party.babies} bebé${party.babies === 1 ? "" : "s"}`);
  }

  return segments.length > 0 ? segments.join(" · ") : "Sin asistentes";
}
