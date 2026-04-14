type AuthStatePayload = {
  origin: string;
  returnPath: string;
};

function encodeBase64(value: string) {
  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(value);
  }

  return Buffer.from(value, "utf8").toString("base64");
}

function decodeBase64(value: string) {
  if (typeof globalThis.atob === "function") {
    return globalThis.atob(value);
  }

  return Buffer.from(value, "base64").toString("utf8");
}

export function sanitizeReturnPath(returnPath?: string | null) {
  if (!returnPath || !returnPath.startsWith("/") || returnPath.startsWith("//")) {
    return "/";
  }

  return returnPath;
}

export function sanitizeOrigin(origin?: string | null) {
  if (!origin) {
    return undefined;
  }

  try {
    const url = new URL(origin);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return undefined;
    }

    return url.origin;
  } catch {
    return undefined;
  }
}

export function buildAuthState(params: { origin: string; returnPath?: string | null }) {
  const payload: AuthStatePayload = {
    origin: sanitizeOrigin(params.origin) ?? params.origin,
    returnPath: sanitizeReturnPath(params.returnPath),
  };

  return encodeBase64(JSON.stringify(payload));
}

function tryParseOriginFromRedirectUri(redirectUri?: string | null) {
  if (!redirectUri) {
    return undefined;
  }

  try {
    return new URL(redirectUri).origin;
  } catch {
    return undefined;
  }
}

export function parseAuthState(state: string) {
  try {
    const decoded = decodeBase64(state);
    const parsed = JSON.parse(decoded) as Partial<AuthStatePayload> & { redirectUri?: string };
    const origin = sanitizeOrigin(parsed.origin) ?? tryParseOriginFromRedirectUri(parsed.redirectUri);

    if (origin) {
      return {
        origin,
        returnPath: sanitizeReturnPath(parsed.returnPath),
      };
    }
  } catch {
    try {
      const decoded = decodeBase64(state);
      const origin = tryParseOriginFromRedirectUri(decoded);

      if (origin) {
        return {
          origin,
          returnPath: "/",
        };
      }
    } catch {
      // Ignore malformed legacy state and fall back to the homepage.
    }
  }

  return {
    origin: undefined,
    returnPath: "/",
  };
}
