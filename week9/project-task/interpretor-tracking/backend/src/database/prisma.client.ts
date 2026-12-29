import { PrismaClient } from "./prisma-client/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENV } from "../config/env.config";

const adapter = new PrismaPg(
  {
    host: ENV.DB_HOST,
    port: ENV.DB_PORT,
    user: ENV.DB_USER,
    password: ENV.DB_PASSWORD,
    database: ENV.DB_NAME,
  },
  {
    schema: "track_interpreter",
  },
);

export const prisma = new PrismaClient({ adapter });