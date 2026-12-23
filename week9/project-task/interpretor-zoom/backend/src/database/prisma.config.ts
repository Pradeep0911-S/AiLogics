import "dotenv/config";
import { defineConfig } from "prisma/config";

const databaseUrl =
  `postgresql://${encodeURIComponent(process.env.DB_USER!)}:` +
  `${encodeURIComponent(process.env.DB_PASSWORD!)}@` +
  `${process.env.DB_HOST}:${process.env.DB_PORT}/` +
  `${process.env.DB_NAME}?schema=track_interpreter`;

export default defineConfig({
  schema: "../prisma",

  migrations: {
    path: "../prisma/migrations",
    seed: "tsx src/prisma/seeders/index.ts",
  },
  datasource: {
    url: databaseUrl,
  },
});