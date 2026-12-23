import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { AppError } from "../handler/errorHandler";
import * as interpreterRepo from "../repositories/interpreter.repository";
import type {
  CreateInterpreterInput,
  InterpreterResponse,
} from "../types/interpreter.type";

export const getInterpreters = async (): Promise<InterpreterResponse[]> => {
  return interpreterRepo.getAllInterpreters();
};

export const newInterpreter = async (
  data: CreateInterpreterInput
): Promise<InterpreterResponse> => {
  const existing = await interpreterRepo.findByEmail(data.email);

  if (existing) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      existing.deleted_at
        ? "Interpreter is not active"
        : "Interpreter email already exists"
    );
  }

  return interpreterRepo.createInterpreter(data);
}