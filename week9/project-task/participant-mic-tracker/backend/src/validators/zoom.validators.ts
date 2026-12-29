import { z } from "zod";

const participantSchema = z.object({
  email: z.string().optional(),
  user_name: z.string().optional(),
  participant_uuid: z.string().optional(),
  user_id: z.string().optional(),
  participant_user_id: z.string().optional(),
  phone_number: z.string().optional(),
  date_time: z.iso.datetime().optional(),
  join_time: z.iso.datetime().optional(),
  leave_time: z.iso.datetime().optional(),
}).loose();

const eventBase = {
  event_ts: z.number().int().nonnegative(),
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
        topic: z.string().optional(),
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


  z.object({
    ...eventBase,
    event: z.literal("meeting.rtms_started"),
    payload: z.object({
      meeting_uuid: z.string().min(1),
      meeting_id: z.union([z.string(), z.number()]).optional(),
      account_id: z.string().optional(),
      operator_id: z.string().optional(),
      rtms_stream_id: z.string().min(1),
      server_urls: z.string().min(1),
    }).loose(),
  }).loose(),

  z.object({
    ...eventBase,
    event: z.literal("meeting.rtms_stopped"),
    payload: z.object({
      meeting_uuid: z.string().min(1),
      rtms_stream_id: z.string().optional(),
      stop_reason: z.number().optional(),
    }).loose(),
  }).loose(),

]);