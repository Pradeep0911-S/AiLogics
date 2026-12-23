import { PrismaClient } from "./prisma-client/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENV } from "../config/env.config";

const adapter = new PrismaPg(
  {
    connectionString: ENV.DATABASE_URL!,
  },
  {
    schema: "interpreter_zoom",
  }
);

export const prisma = new PrismaClient({ adapter });