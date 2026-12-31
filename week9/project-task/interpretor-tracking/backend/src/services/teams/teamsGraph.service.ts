import {
  getMicrosoftGraphAccessToken,
} from "./teamsAuth.service";

const GRAPH_BASE_URL = "https://graph.microsoft.com/v1.0";

export const teamsGraphRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> => {
  const accessToken =
    await getMicrosoftGraphAccessToken();

  const response = await fetch(
    `${GRAPH_BASE_URL}${endpoint}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();

    console.error("Microsoft Graph API error:", {
      status: response.status,
      endpoint,
      response: errorBody,
    });

    throw new Error(
      `Microsoft Graph request failed: ${response.status}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
};