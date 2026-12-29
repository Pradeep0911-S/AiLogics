import { z } from "zod";

const webhookDataSchema = z.object({
  id: z.string().optional(),
  meetingId: z.string().optional(),
  meetingSeriesId: z.string().optional(),
  scheduledMeetingId: z.string().optional(),
}).loose();

const meetingWebhookSchema = z.object({
  id: z.string().min(1),
  resource: z.literal("meetings"),
  event: z.enum([
    "created",
    "updated",
    "deleted",
    "started",
    "ended",
  ]),
  data: webhookDataSchema.extend({
    id: z.string().min(1),
  }),
}).loose();

const participantWebhookSchema = z.object({
  id: z.string().min(1),
  resource: z.literal("meetingParticipants"),
  event: z.enum([
    "joined",
    "left",
  ]),
  data: webhookDataSchema.extend({
    id: z.string().min(1),
    meetingId: z.string().min(1),
  }),
}).loose();

export const webexWebhookSchema = z.discriminatedUnion(
  "resource",
  [
    meetingWebhookSchema,
    participantWebhookSchema,
  ]
);