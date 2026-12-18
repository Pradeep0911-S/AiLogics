import { prisma } from "../database/prisma.client";
import type {
  CreateInterpreterInput,
  InterpreterEmailLookup,
  InterpreterResponse,
} from "../types/interpreter.type";

// Reusable select: only these columns are fetched/returned
const interpreterSelect = {
  id: true,
  name: true,
  email: true,
} as const;

export const getAllInterpreters = async (): Promise<InterpreterResponse[]> => {
  return prisma.interpreter.findMany({
    where: { deleted_at: null },
    select: interpreterSelect,
  });
};

export const findByEmail = async (
  email: string
): Promise<InterpreterEmailLookup | null> => {
  return prisma.interpreter.findUnique({
    where: { email },
    select: { id: true, deleted_at: true },
  });
};

export const createInterpreter = async (
  data: CreateInterpreterInput
): Promise<InterpreterResponse> => {
  return prisma.interpreter.create({
    data,
    select: interpreterSelect,
  });
};