import { z } from "zod";

export const meetingIdParamsSchema = z.object({
  meetingId: z.uuid("Invalid meeting ID"),
});