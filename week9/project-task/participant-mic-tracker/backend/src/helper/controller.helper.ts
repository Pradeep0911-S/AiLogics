import { z } from "zod";

export const validateBody = <T extends z.ZodType>(
  schema: T,
  body: unknown
): z.output<T> => {
  return schema.parse(body);
};