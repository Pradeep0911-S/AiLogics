import { z } from "zod";

const participantSchema = z.object({
  email: z.string().optional(),
  participant_uuid: z.string().min(1).optional(),
  date_time: z.string().optional(),
  join_time: z.string().optional(),
  leave_time: z.string().optional(),
}).loose();

const eventBase = {
  event_ts: z.number().int().nonnegative(),
  payload: z.object({
    account_id: z.string().min(1),
  }).loose(),
};

const meetingObject = z.object({
  uuid: z.string().min(1),
  id: z.union([z.string(), z.number()]),
}).loose();

export const zoomWebhookSchema = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("endpoint.url_validation"),
    payload: z.object({
      plainToken: z.string().min(1),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.created"),
    payload: z.object({
      account_id: z.string().min(1),
      object: meetingObject.extend({
        topic: z.string().optional(),
        start_time: z.iso.datetime().optional(),
        duration: z.number().nonnegative().optional(),
      }),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.started"),
    payload: z.object({
      account_id: z.string().min(1),
      object: meetingObject.extend({
        start_time: z.iso.datetime().optional(),
      }),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.ended"),
    payload: z.object({
      account_id: z.string().min(1),
      object: meetingObject.extend({
        end_time: z.iso.datetime().optional(),
      }),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.participant_joined"),
    payload: z.object({
      account_id: z.string().min(1),
      object: z.object({
        uuid: z.string().min(1),
        participant: participantSchema,
      }).loose(),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.participant_left"),
    payload: z.object({
      account_id: z.string().min(1),
      object: z.object({
        uuid: z.string().min(1),
        participant: participantSchema,
      }).loose(),
    }).loose(),
  }).loose(),
]);