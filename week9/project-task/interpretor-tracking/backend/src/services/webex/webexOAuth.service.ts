import { randomBytes } from "node:crypto";
import { ENV } from "../../config/env.config";

const WEBEX_AUTHORIZE_URL = "https://webexapis.com/v1/authorize";
const WEBEX_TOKEN_URL = "https://webexapis.com/v1/access_token";

const WEBEX_SCOPES = [
  "meeting:participants_read",
  "meeting:schedules_read",
];

const pendingStates = new Map<string, number>();

interface WebexTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_token_expires_in: number;
  token_type: string;
}

export const createWebexAuthorizationUrl = (): string => {
  if (
    !ENV.WEBEX_CLIENT_ID ||
    !ENV.WEBEX_CLIENT_SECRET ||
    !ENV.WEBEX_REDIRECT_URI
  ) {
    throw new Error("Webex OAuth environment variables are missing");
  }

  // Remove expired states.
  const now = Date.now();

  for (const [state, expiresAt] of pendingStates) {
    if (expiresAt < now) {
      pendingStates.delete(state);
    }
  }

  const state = randomBytes(32).toString("hex");

  // State is valid for 10 minutes.
  pendingStates.set(state, now + 10 * 60 * 1000);

  const url = new URL(WEBEX_AUTHORIZE_URL);

  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", ENV.WEBEX_CLIENT_ID);
  url.searchParams.set("redirect_uri", ENV.WEBEX_REDIRECT_URI);
  url.searchParams.set("scope", WEBEX_SCOPES.join(" "));
  url.searchParams.set("state", state);

  return url.toString();
};

export const exchangeWebexAuthorizationCode = async (
  code: string,
  state: string
): Promise<WebexTokenResponse> => {
  const expiresAt = pendingStates.get(state);

  if (!expiresAt || expiresAt < Date.now()) {
    pendingStates.delete(state);
    throw new Error("Invalid or expired Webex OAuth state");
  }

  // A state can only be used once.
  pendingStates.delete(state);

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: ENV.WEBEX_CLIENT_ID,
    client_secret: ENV.WEBEX_CLIENT_SECRET,
    code,
    redirect_uri: ENV.WEBEX_REDIRECT_URI,
  });

  const response = await fetch(WEBEX_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
  });

  const result = (await response.json()) as
    | WebexTokenResponse
    | { message?: string };

  if (
    !response.ok ||
    !("access_token" in result) ||
    !("refresh_token" in result)
  ) {
    throw new Error("Webex could not generate OAuth tokens");
  }

  return result;
};