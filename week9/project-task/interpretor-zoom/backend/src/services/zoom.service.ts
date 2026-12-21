
import * as interpreterRepo from "../repositories/interpreter.repository";
import * as zoomRepo from "../repositories/zoom.repository";
import type {
  MeetingLookup,
  ZoomMeetingCreatedBody,
  ZoomMeetingEndedBody,
  ZoomMeetingStartedBody,
  ZoomParticipantEventBody,
  ZoomParticipantJoinedBody,
  ZoomParticipantLeftBody,
} from "../types/zoom.type";

// Prefer the participant's own time, fall back to the webhook timestamp
const getEventDate = (
  participantTime: string | undefined,
  eventTimestamp: number
): Date | null => {
  const date = new Date(participantTime || eventTimestamp);

  return Number.isNaN(date.getTime()) ? null : date;
};

// Handle Zoom meeting creation

const handleMeetingCreated = async (
  body: ZoomMeetingCreatedBody
): Promise<void> => {
  const meeting = body.payload.object;

  const scheduledStart = meeting.start_time
    ? new Date(meeting.start_time)
    : null;

  if (scheduledStart && Number.isNaN(scheduledStart.getTime())) {
    console.warn("Invalid meeting start time received from Zoom");
    return;
  }

  const scheduledEnd =
    scheduledStart && Number.isFinite(meeting.duration) && meeting.duration >= 0
      ? new Date(
          scheduledStart.getTime() + meeting.duration * 60 * 1000
        )
      : null;

  await zoomRepo.saveZoomMeeting({
    zoom_meeting_id: String(meeting.id),
    zoom_meeting_uuid: meeting.uuid,
    topic: meeting.topic ?? null,
    scheduled_start: scheduledStart,
    scheduled_end: scheduledEnd,
  });

  console.log("Zoom meeting saved:", meeting.id);
};


const handleParticipantJoined = async (
  body: ZoomParticipantJoinedBody,
  meeting: MeetingLookup
): Promise<void> => {
  const { uuid, participant } = body.payload.object;
  const email = participant.email?.trim();
  const participantUuid = participant.participant_uuid;

  if (!email || !participantUuid) {
    console.warn("Join event is missing participant email or UUID");
    return;
  }

  const interpreter = await interpreterRepo.findByEmail(email);

  if (!interpreter || interpreter.deleted_at) {
    console.warn("No active interpreter found for participant:", email);
    return;
  }

  const participantTime = participant.join_time ?? participant.date_time;
  const joinedAt = getEventDate(participantTime, body.event_ts);

  if (!joinedAt) {
    console.warn("Could not determine participant join time");
    return;
  }

  const joinEventKey = [
    uuid,
    participantUuid,
    participantTime ?? body.event_ts,
  ].join(":");

  const created = await zoomRepo.createAttendanceSession({
    meeting_id: meeting.id,
    interpreter_id: interpreter.id,
    participant_uuid: participantUuid,
    joined_at: joinedAt,
    join_event_key: joinEventKey,
  });

  console.log(
    created
      ? `Attendance session created: ${meeting.id}`
      : `Duplicate join event ignored: ${joinEventKey}`
  );
};

const handleParticipantLeft = async (
  body: ZoomParticipantLeftBody,
  meeting: MeetingLookup
): Promise<void> => {
  const { participant } = body.payload.object;
  const participantUuid = participant.participant_uuid;

  if (!participantUuid) {
    console.warn("Leave event is missing participant UUID");
    return;
  }

  const leftAt = getEventDate(participant.leave_time, body.event_ts);

  if (!leftAt) {
    console.warn("Could not determine participant leave time");
    return;
  }

  const attendance = await zoomRepo.findOpenAttendanceSession({
    meeting_id: meeting.id,
    participant_uuid: participantUuid,
    left_at: leftAt,
  });

  if (!attendance) {
    console.warn("No open attendance session found");
    return;
  }

  const durationSeconds = Math.max(
    0,
    Math.floor(
      (leftAt.getTime() - attendance.joined_at.getTime()) / 1000
    )
  );

  await zoomRepo.closeAttendanceSession(
    attendance.id,
    leftAt,
    durationSeconds
  );

  console.log("Attendance session closed:", attendance.id);
};

export const handleZoomWebhookEvent = async (
  body: ZoomParticipantEventBody | ZoomMeetingCreatedBody | ZoomMeetingEndedBody | ZoomMeetingStartedBody
): Promise<void> => {
  // Handle meeting creation separately
  if (body.event === "meeting.created") {
    return handleMeetingCreated(body);
  }

  if (body.event === "meeting.ended") {
    return handleMeetingEnded(body);
  }
  if (body.event === "meeting.started") {
    return handleMeetingStarted(body);
  }

  // Find the meeting for participant events
  const meeting = await zoomRepo.findMeetingByZoomUuid(
    body.payload.object.uuid
  );

  if (!meeting) {
    console.warn("Meeting not found for Zoom UUID:", body.payload.object.uuid);
    return;
  }


  switch (body.event) {
    case "meeting.participant_joined":
      return handleParticipantJoined(body, meeting);

    case "meeting.participant_left":
      return handleParticipantLeft(body, meeting);
  }
};

const handleMeetingEnded = async (
  body: ZoomMeetingEndedBody
): Promise<void> => {
  const uuid = body.payload.object.uuid;

  const updated = await zoomRepo.markMeetingAsEnded(uuid);

  if (!updated) {
    console.warn("Meeting not found for Zoom UUID:", uuid);
    return;
  }

  console.log("Meeting marked as ENDED:", uuid);
};


const handleMeetingStarted = async (
  body: ZoomMeetingStartedBody
): Promise<void> => {
  const uuid = body.payload.object.uuid;
  const startTime = body.payload.object.start_time;

  const scheduledStart = startTime ? new Date(startTime) : null;

  if (!scheduledStart || Number.isNaN(scheduledStart.getTime())) {
    console.warn("Invalid meeting start time received from Zoom");
    return;
  }

  const updated = await zoomRepo.markMeetingAsStarted(
    uuid,
    scheduledStart
  );

  if (!updated) {
    console.warn("Meeting not found for Zoom UUID:", uuid);
    return;
  }

  console.log("Meeting marked as STARTED:", uuid);
};

