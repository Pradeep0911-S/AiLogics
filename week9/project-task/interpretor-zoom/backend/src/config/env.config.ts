import dotenv from "dotenv";

dotenv.config();

export const ENV = {
  DATABASE_URL: process.env.DATABASE_URL?.trim(),
  PORT: Number(process.env.PORT ?? 5001),

  ZOOM_WEBHOOK_SECRET_TOKEN:
    process.env.ZOOM_WEBHOOK_SECRET_TOKEN?.trim(),

  ZOOM_CLIENT_ID: process.env.ZOOM_CLIENT_ID?.trim(),
  ZOOM_CLIENT_SECRET: process.env.ZOOM_CLIENT_SECRET?.trim(),
  ZOOM_REDIRECT_URI: process.env.ZOOM_REDIRECT_URI?.trim(),
};