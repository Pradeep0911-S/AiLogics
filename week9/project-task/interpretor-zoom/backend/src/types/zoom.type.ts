export interface ZoomParticipant {
  email?: string;
  user_id?: string;
  user_name?: string;
  participant_uuid?: string;
  participant_user_id?: string;
  join_time?: string;
  leave_time?: string;
  leave_reason?: string;
}

export interface ZoomMeetingObject {
  id?: string | number;
  uuid?: string;
  host_id?: string;
  topic?: string;
  start_time?: string;
  duration?: number;
  participant?: ZoomParticipant;
}

export interface ZoomWebhookBody {
  event?: string;
  event_ts?: number;
  payload?: {
    plainToken?: string;
    account_id?: string;
    object?: ZoomMeetingObject;
  };
}