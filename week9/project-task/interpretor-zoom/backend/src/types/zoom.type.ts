
// Payload shapes follow the Zoom webhook docs (only the fields this app uses)

interface ZoomParticipantBase {
  email?: string;
  participant_uuid?: string;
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

// Zoom meeting created event
export interface ZoomMeetingCreatedBody {
  event: "meeting.created";
  event_ts: number;
  payload: {
    account_id: string;
    operator?: string;
    operator_id?: string;
    operation?: string;
    object: {
      uuid: string;
      id: number;
      host_id?: string;
      topic?: string;
      type?: number;
      start_time: string;
      duration: number;
      timezone?: string;
      join_url?: string;
    };
  };
}

// Zoom URL validation event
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
  | ZoomMeetingEndedBody
  | ZoomMeetingStartedBody;

// Repository types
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

export interface ZoomMeetingEndedBody {
  event: "meeting.ended";
  event_ts: number;
  payload: {
    account_id: string;
    object: {
      uuid: string;
      id: number;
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
      start_time: string;
    };
  };
}
