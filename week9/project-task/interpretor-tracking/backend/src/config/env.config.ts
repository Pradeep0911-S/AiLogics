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

  WEBEX_ACCESS_TOKEN: process.env.WEBEX_ACCESS_TOKEN?.trim() ?? "",
  WEBEX_WEBHOOK_SECRET: process.env.WEBEX_WEBHOOK_SECRET?.trim() ?? "",
  WEBEX_CLIENT_ID: process.env.WEBEX_CLIENT_ID?.trim() ?? "",
  WEBEX_CLIENT_SECRET: process.env.WEBEX_CLIENT_SECRET?.trim() ?? "",
  WEBEX_REDIRECT_URI: process.env.WEBEX_REDIRECT_URI?.trim() ?? "",
};