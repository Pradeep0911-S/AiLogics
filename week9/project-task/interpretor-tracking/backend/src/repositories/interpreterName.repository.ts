import { prisma } from "../database/prisma.client";

export interface InterpreterNameLookup {
  id: string;
  name: string;
  deleted_at: Date | null;
}

export const findActiveByName = async (
  name: string
): Promise<InterpreterNameLookup | null> => {
  const normalizedName = name.trim().replace(/\s+/g, " ");

  if (!normalizedName) {
    return null;
  }

  const matches = await prisma.interpreter.findMany({
    where: {
      name: {
        equals: normalizedName,
        mode: "insensitive",
      },
      deleted_at: null,
    },
    select: {
      id: true,
      name: true,
      deleted_at: true,
    },
    take: 2,
  });

  // Only accept a name when exactly one interpreter matches.
  if (matches.length !== 1) {
    return null;
  }

  return matches[0];
};