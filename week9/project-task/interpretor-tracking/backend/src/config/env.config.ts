import dotenv from "dotenv";

dotenv.config();

const required = (key: string): string => {
  const value = process.env[key]?.trim();

  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }

  return value;
};

export const ENV = {
  PORT: Number(process.env.PORT ?? 5001),

  DB_HOST: required("DB_HOST"),
  DB_PORT: Number(process.env.DB_PORT ?? 5432),
  DB_USER: required("DB_USER"),
  DB_PASSWORD: required("DB_PASSWORD"),
  DB_NAME: required("DB_NAME"),

  ZOOM_WEBHOOK_SECRET_TOKEN: required("ZOOM_WEBHOOK_SECRET_TOKEN"),

  WEBEX_ACCESS_TOKEN: required("WEBEX_ACCESS_TOKEN"),
  WEBEX_WEBHOOK_SECRET: required("WEBEX_WEBHOOK_SECRET"),
  WEBEX_CLIENT_ID: required("WEBEX_CLIENT_ID"),
  WEBEX_CLIENT_SECRET: required("WEBEX_CLIENT_SECRET"),
  WEBEX_REDIRECT_URI: required("WEBEX_REDIRECT_URI"),

  // TEAMS_TENANT_ID: required("TEAMS_TENANT_ID"),
  // TEAMS_CLIENT_ID: required("TEAMS_CLIENT_ID"),
  // TEAMS_CLIENT_SECRET: required("TEAMS_CLIENT_SECRET"),
  // TEAMS_WEBHOOK_CLIENT_STATE: required("TEAMS_WEBHOOK_CLIENT_STATE"),

  GOOGLE_CLIENT_ID: required("GOOGLE_CLIENT_ID"),
  GOOGLE_CLIENT_SECRET: required("GOOGLE_CLIENT_SECRET"),
  GOOGLE_REDIRECT_URI: required("GOOGLE_REDIRECT_URI"),
  GOOGLE_REFRESH_TOKEN: required("GOOGLE_REFRESH_TOKEN"),
  GOOGLE_PUBSUB_TOPIC: process.env.GOOGLE_PUBSUB_TOPIC ?? "projects/gmeet-participant-tracking/topics/events-google-meet",
  GOOGLE_PUBSUB_PUSH_AUDIENCE: required("GOOGLE_PUBSUB_PUSH_AUDIENCE"),
  GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT_EMAIL: required("GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT_EMAIL"),
  GOOGLE_WORKSPACE_SUBSCRIPTION_NAME: process.env.GOOGLE_WORKSPACE_SUBSCRIPTION_NAME ?? "",
};