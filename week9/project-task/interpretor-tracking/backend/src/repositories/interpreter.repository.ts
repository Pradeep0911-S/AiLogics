import { prisma } from "../database/prisma.client";
import type {
  CreateInterpreterInput,
  InterpreterEmailLookup,
  InterpreterResponse,
} from "../types/interpreter.type";

const interpreterSelect = {
  id: true,
  name: true,
  email: true,
  hourly_rate: true,
} as const;

export const getAllInterpreters = async (): Promise<InterpreterResponse[]> => {
  const interpreters = await prisma.interpreter.findMany({
    where: { deleted_at: null },
    select: interpreterSelect,
  });

  return interpreters.map((interpreter) => ({
    ...interpreter,
    hourly_rate: Number(interpreter.hourly_rate),
  }));
};

export const findByEmail = async (
  email: string
): Promise<InterpreterEmailLookup | null> => {
  return prisma.interpreter.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, deleted_at: true },
  });
};

export const createInterpreter = async (
  data: CreateInterpreterInput
): Promise<InterpreterResponse> => {
  const interpreter = await prisma.interpreter.create({
    data,
    select: interpreterSelect,
  });

  return {
    ...interpreter,
    hourly_rate: Number(interpreter.hourly_rate),
  };
};