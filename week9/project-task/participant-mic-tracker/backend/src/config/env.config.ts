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

  ZOOM_CLIENT_ID: required("ZOOM_CLIENT_ID"),
  ZOOM_CLIENT_SECRET: required("ZOOM_CLIENT_SECRET"),
  ZOOM_REDIRECT_URI: required("ZOOM_REDIRECT_URI"),

  ZOOM_WEBHOOK_SECRET_TOKEN: required("ZOOM_WEBHOOK_SECRET_TOKEN"),
};
