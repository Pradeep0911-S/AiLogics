import { ENV } from "../../config/env.config";

interface MicrosoftTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

export const getMicrosoftGraphAccessToken = async (): Promise<string> => {

    // Reuse the token until it is close to expiration.
    if (
      cachedAccessToken &&
      Date.now() < tokenExpiresAt - 60_000
    ) {
      return cachedAccessToken;
    }

    const tokenUrl =
      `https://login.microsoftonline.com/` +
      `${ENV.TEAMS_TENANT_ID}/oauth2/v2.0/token`;

    const body = new URLSearchParams({
      client_id: ENV.TEAMS_CLIENT_ID,
      client_secret: ENV.TEAMS_CLIENT_SECRET,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    });

    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    const result = await response.json();

    if (!response.ok) {
      console.error(
        "Microsoft Graph token request failed:",
        result
      );

      throw new Error(
        "Unable to obtain Microsoft Graph access token"
      );
    }

    const tokenData =
      result as MicrosoftTokenResponse;

    cachedAccessToken = tokenData.access_token;

    tokenExpiresAt =
      Date.now() + tokenData.expires_in * 1000;

    return cachedAccessToken;
};