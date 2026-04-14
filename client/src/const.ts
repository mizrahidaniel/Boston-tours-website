export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { buildAuthState, sanitizeReturnPath } from "../../shared/authRedirect";

function getCurrentReturnPath() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

// Generate login URL at runtime so redirect URI reflects the current origin.
export const getLoginUrl = (returnPath = getCurrentReturnPath()) => {
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;
  const origin = window.location.origin;
  const redirectUri = `${origin}/api/oauth/callback`;
  const state = buildAuthState({
    origin,
    returnPath: sanitizeReturnPath(returnPath),
  });

  const url = new URL(`${oauthPortalUrl}/app-auth`);
  url.searchParams.set("appId", appId);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  return url.toString();
};
