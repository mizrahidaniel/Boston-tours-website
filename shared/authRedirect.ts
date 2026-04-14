type AuthStatePayload = {
  redirectUri: string;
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

export function buildAuthState(params: { redirectUri: string; returnPath?: string | null }) {
  const payload: AuthStatePayload = {
    redirectUri: params.redirectUri,
    returnPath: sanitizeReturnPath(params.returnPath),
  };

  return encodeBase64(JSON.stringify(payload));
}

export function parseAuthState(state: string) {
  try {
    const decoded = decodeBase64(state);
    const parsed = JSON.parse(decoded) as Partial<AuthStatePayload>;

    if (typeof parsed.redirectUri === "string") {
      return {
        redirectUri: parsed.redirectUri,
        returnPath: sanitizeReturnPath(parsed.returnPath),
      };
    }
  } catch {
    try {
      const decoded = decodeBase64(state);

      if (decoded.startsWith("http://") || decoded.startsWith("https://")) {
        return {
          redirectUri: decoded,
          returnPath: "/",
        };
      }
    } catch {
      // Ignore malformed legacy state and fall back to the homepage.
    }
  }

  return {
    redirectUri: undefined,
    returnPath: "/",
  };
}
