export function getCheckoutState(search: string) {
  const params = new URLSearchParams(search);
  return {
    status: params.get("checkout"),
    bookingReference: params.get("booking"),
  };
}

export function canSaveContactProfile(name: string, email: string, phone: string) {
  return name.trim().length >= 2 && email.trim().includes("@") && phone.trim().length >= 7;
}

export type EmbeddedCheckoutSessionState = {
  bookingReference: string;
  checkoutSessionId: string;
  clientSecret: string;
  tourSlug: string;
};

const EMBEDDED_CHECKOUT_STORAGE_PREFIX = "embedded-checkout:";

export function buildEmbeddedCheckoutPath(bookingReference: string) {
  return `/pago/${encodeURIComponent(bookingReference)}`;
}

function getEmbeddedCheckoutStorageKey(bookingReference: string) {
  return `${EMBEDDED_CHECKOUT_STORAGE_PREFIX}${bookingReference}`;
}

export function persistEmbeddedCheckoutSession(
  session: EmbeddedCheckoutSessionState,
  storage: Pick<Storage, "setItem">,
) {
  storage.setItem(getEmbeddedCheckoutStorageKey(session.bookingReference), JSON.stringify(session));
}

export function readEmbeddedCheckoutSession(
  bookingReference: string,
  storage: Pick<Storage, "getItem">,
) {
  const raw = storage.getItem(getEmbeddedCheckoutStorageKey(bookingReference));
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<EmbeddedCheckoutSessionState>;
    if (
      typeof parsed.bookingReference !== "string" ||
      typeof parsed.checkoutSessionId !== "string" ||
      typeof parsed.clientSecret !== "string" ||
      typeof parsed.tourSlug !== "string"
    ) {
      return null;
    }

    return parsed as EmbeddedCheckoutSessionState;
  } catch {
    return null;
  }
}

export function clearEmbeddedCheckoutSession(
  bookingReference: string,
  storage: Pick<Storage, "removeItem">,
) {
  storage.removeItem(getEmbeddedCheckoutStorageKey(bookingReference));
}
