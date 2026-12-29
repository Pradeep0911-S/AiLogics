export type WebexMeetingEvent =
  | "created"
  | "updated"
  | "deleted"
  | "started"
  | "ended";

export type WebexParticipantEvent = "joined" | "left";

export interface WebexWebhookData {
  id?: string;
  meetingId?: string;
  meetingSeriesId?: string;
  scheduledMeetingId?: string;

  title?: string;
  topic?: string;
  start?: string;
  end?: string;
  timezone?: string;
  state?: string;
  meetingType?: string;

  hostEmail?: string;
  hostUserId?: string;
  siteUrl?: string;

  personId?: string;
  personEmail?: string;
  email?: string;
  displayName?: string;
  name?: string;

  joinedTime?: string;
  leftTime?: string;
  joinedAt?: string;
  leftAt?: string;

  [key: string]: unknown;
}

export interface WebexMeetingWebhookBody {
  id: string;
  name?: string;
  resource: "meetings";
  event: WebexMeetingEvent;
  data: WebexWebhookData;
  created?: string;
  orgId?: string;
  createdBy?: string;
  appId?: string;
  ownedBy?: string;
  status?: string;
  actorId?: string;
}

export interface WebexParticipantWebhookBody {
  id: string;
  name?: string;
  resource: "meetingParticipants";
  event: WebexParticipantEvent;
  data: WebexWebhookData;
  created?: string;
  orgId?: string;
  createdBy?: string;
  appId?: string;
  ownedBy?: string;
  status?: string;
  actorId?: string;
}

export type WebexWebhookBody =
  | WebexMeetingWebhookBody
  | WebexParticipantWebhookBody;

export interface WebexMeetingLookup {
  id: string;
  interpreter_id: string | null;
}

export interface SaveWebexMeetingInput {
  platform_meeting_id: string;
  platform_meeting_uuid: string;
  topic: string | null;
  scheduled_start: Date | null;
  scheduled_end: Date | null;
  status?: "SCHEDULED" | "STARTED" | "ENDED" | "CANCELLED";
}

export interface CreateWebexParticipantInput {
  meeting_id: string;
  interpreter_id: string | null;
  join_event_key: string;
  participant_uuid: string | null;
  provider_user_id: string | null;
  participant_user_id: string | null;
  display_name: string | null;
  email: string | null;
  phone_number: string | null;
  joined_at: Date;
}

export interface CreateWebexAttendanceInput {
  meeting_id: string;
  interpreter_id: string;
  participant_uuid: string;
  joined_at: Date;
  join_event_key: string;
}