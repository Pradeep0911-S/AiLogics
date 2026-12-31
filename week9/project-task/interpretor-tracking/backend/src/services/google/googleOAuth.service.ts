import { randomBytes } from "node:crypto";
import { google } from "googleapis";

import { ENV } from "../../config/env.config";

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/meetings.space.readonly",
];

const pendingStates = new Map<string, number>();

const createOAuthClient = () => {
  return new google.auth.OAuth2(
    ENV.GOOGLE_CLIENT_ID,
    ENV.GOOGLE_CLIENT_SECRET,
    ENV.GOOGLE_REDIRECT_URI
  );
};

export const createGoogleAuthorizationUrl = (): string => {
  const now = Date.now();

  // Remove expired OAuth states.
  for (const [state, expiresAt] of pendingStates) {
    if (expiresAt < now) {
      pendingStates.delete(state);
    }
  }

  const state = randomBytes(32).toString("hex");

  // State is valid for 10 minutes.
  pendingStates.set(state, now + 10 * 60 * 1000);

  const oauth2Client = createOAuthClient();

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_SCOPES,
    state,
    include_granted_scopes: true,
  });
};

export const exchangeGoogleAuthorizationCode = async (
  code: string,
  state: string
) => {
  const expiresAt = pendingStates.get(state);

  if (!expiresAt || expiresAt < Date.now()) {
    pendingStates.delete(state);
    throw new Error("Invalid or expired Google OAuth state");
  }

  // A state can only be used once.
  pendingStates.delete(state);

  const oauth2Client = createOAuthClient();

  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.refresh_token) {
    throw new Error(
      "Google did not return a refresh token. Please restart authorization and grant consent."
    );
  }

  return tokens;
};

export const getGoogleOAuthClient = () => {


  const oauth2Client = createOAuthClient();

  oauth2Client.setCredentials({
    refresh_token: ENV.GOOGLE_REFRESH_TOKEN,
  });

  return oauth2Client;
};