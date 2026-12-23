import { defineConfig } from "prisma/config";
import { ENV } from "../config/env.config";

export default defineConfig({
  schema: "../prisma",

  migrations: {
    path: "../prisma/migrations",
    seed: "tsx src/prisma/seeders/index.ts",
  },

  datasource: {
    url: ENV.DATABASE_URL,
  },
});