import type { z } from "zod";
import type { createInterpreterSchema } from "../validators/interpreter.validator";

// Input type, derived from the Zod schema (single source of truth)
export type CreateInterpreterInput = z.infer<typeof createInterpreterSchema>;

// Public response shape: only what the API should expose
export interface InterpreterResponse {
  id: string;
  name: string;
  email: string;
  hourly_rate: number;
}

// Used by the repository for the existence check
export interface InterpreterEmailLookup {
  id: string;
  deleted_at: Date | null;
}