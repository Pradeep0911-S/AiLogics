
import { z } from "zod";

export const createInterpreterSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  email: z.email().trim().max(255).toLowerCase(),
});
