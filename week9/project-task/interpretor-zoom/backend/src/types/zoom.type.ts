export interface ZoomParticipantBase {
  email?: string;
  user_name?: string;
  participant_uuid?: string;
  user_id?: string;
  participant_user_id?: string;
  phone_number?: string;
  date_time?: string;
}

export interface ZoomJoinedParticipant extends ZoomParticipantBase {
  join_time?: string;
}

export interface ZoomLeftParticipant extends ZoomParticipantBase {
  leave_time?: string;
}

interface ZoomParticipantEvent<E extends string, P> {
  event: E;
  event_ts: number;
  payload: {
    account_id: string;
    object: {
      uuid: string;
      participant: P;
    };
  };
}

export type ZoomParticipantJoinedBody = ZoomParticipantEvent<
  "meeting.participant_joined",
  ZoomJoinedParticipant
>;

export type ZoomParticipantLeftBody = ZoomParticipantEvent<
  "meeting.participant_left",
  ZoomLeftParticipant
>;

export type ZoomParticipantEventBody =
  | ZoomParticipantJoinedBody
  | ZoomParticipantLeftBody;

export interface ZoomMeetingCreatedBody {
  event: "meeting.created";
  event_ts: number;
  payload: {
    account_id: string;
    object: {
      uuid: string;
      id: number | string;
      topic?: string;
      start_time?: string;
      duration?: number;
    };
  };
}

export interface ZoomMeetingStartedBody {
  event: "meeting.started";
  event_ts: number;
  payload: {
    account_id: string;
    object: {
      uuid: string;
      id: number | string;
      start_time?: string;
      topic?: string;
    };
  };
}

export interface ZoomMeetingEndedBody {
  event: "meeting.ended";
  event_ts: number;
  payload: {
    account_id: string;
    object: {
      uuid: string;
      id: number | string;
      end_time?: string;
    };
  };
}

export interface ZoomUrlValidationBody {
  event: "endpoint.url_validation";
  payload: {
    plainToken: string;
  };
}

export type ZoomWebhookBody =
  | ZoomUrlValidationBody
  | ZoomParticipantEventBody
  | ZoomMeetingCreatedBody
  | ZoomMeetingStartedBody
  | ZoomMeetingEndedBody;

export interface MeetingLookup {
  id: string;
  interpreter_id: string | null;
}

export interface CreateAttendanceInput {
  meeting_id: string;
  interpreter_id: string;
  participant_uuid: string;
  joined_at: Date;
  join_event_key: string;
}

export interface FindOpenAttendanceInput {
  meeting_id: string;
  participant_uuid: string;
  left_at: Date;
}

export interface OpenAttendanceSession {
  id: string;
  joined_at: Date;
}

export interface SaveZoomMeetingInput {
  platform_meeting_id: string;
  platform_meeting_uuid: string;
  topic: string | null;
  scheduled_start: Date | null;
  scheduled_end: Date | null;
}