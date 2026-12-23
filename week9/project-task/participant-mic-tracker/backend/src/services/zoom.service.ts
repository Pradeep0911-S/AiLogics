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
import * as interpreterNameService from "./interpreter-name.service";

const getEventDate = (
  participantTime: string | undefined,
  eventTimestamp: number
): Date | null => {
  const date = participantTime
    ? new Date(participantTime)
    : new Date(eventTimestamp);

  return Number.isNaN(date.getTime()) ? null : date;
};

const handleMeetingCreated = async (
  body: ZoomMeetingCreatedBody
): Promise<void> => {
  const meeting = body.payload.object;

  const scheduledStart = meeting.start_time
    ? new Date(meeting.start_time)
    : null;

  if (scheduledStart && Number.isNaN(scheduledStart.getTime())) {
    console.warn("Invalid scheduled start time received from Zoom");
    return;
  }

  const duration = meeting.duration;

  const scheduledEnd =
    scheduledStart && duration !== undefined && Number.isFinite(duration)
      ? new Date(scheduledStart.getTime() + duration * 60_000)
      : null;

  await zoomRepo.saveZoomMeeting({
    zoom_meeting_id: String(meeting.id),
    zoom_meeting_uuid: meeting.uuid,
    topic: meeting.topic ?? null,
    scheduled_start: scheduledStart,
    scheduled_end: scheduledEnd,
  });

  console.info("Zoom meeting saved:", meeting.id);
};

const handleParticipantJoined = async (
  body: ZoomParticipantJoinedBody,
  meeting: MeetingLookup
): Promise<void> => {
  const { uuid, participant } = body.payload.object;

  const email = participant.email?.trim().toLowerCase();
  const participantUuid = participant.participant_uuid;

  if (!participantUuid) {
    console.info("Ignoring join event without participant UUID");
    return;
  }

  let interpreterId: string | null = null;

  // Prefer email matching whenever Zoom provides an email.
  if (email) {
    const interpreter = await interpreterRepo.findByEmail(email);

    if (!interpreter || interpreter.deleted_at) {
      console.info("Participant is not a registered active interpreter:", email);
      return;
    }

    interpreterId = interpreter.id;
  } else {
    // Fall back to participant name when email is missing.
    interpreterId =
      await interpreterNameService.findInterpreterByName(
        participant.user_name
      );

    if (!interpreterId) {
      console.info(
        "Participant could not be identified as an interpreter:",
        participant.user_name
      );
      return;
    }
  }

  const participantTime = participant.join_time ?? participant.date_time;
  const joinedAt = getEventDate(participantTime, body.event_ts);

  if (!joinedAt) {
    console.warn("Could not determine participant join time");
    return;
  }

  const assigned = await zoomRepo.assignInterpreterToMeeting(
    meeting.id,
    interpreterId
  );

  if (!assigned) {
    console.warn(
      "A different interpreter is already assigned to this meeting; join ignored"
    );
    return;
  }

  const joinEventKey = [
    uuid,
    participantUuid,
    participantTime ?? body.event_ts,
  ].join(":");

  const created = await zoomRepo.createAttendanceSession({
    meeting_id: meeting.id,
    interpreter_id: interpreterId,
    participant_uuid: participantUuid,
    joined_at: joinedAt,
    join_event_key: joinEventKey,
  });

  console.info(
    created
      ? `Interpreter attendance session created: ${meeting.id}`
      : `Duplicate interpreter join event ignored: ${joinEventKey}`
  );
};

const handleParticipantLeft = async (
  body: ZoomParticipantLeftBody,
  meeting: MeetingLookup
): Promise<void> => {
  const participantUuid = body.payload.object.participant.participant_uuid;

  if (!participantUuid) {
    console.info("Ignoring leave event without participant UUID");
    return;
  }

  const participant = body.payload.object.participant;

  const leftAt = getEventDate(
    participant.leave_time ?? participant.date_time,
    body.event_ts
  );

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
    console.info("No open interpreter attendance session found");
    return;
  }

  const durationSeconds = Math.max(
    0,
    Math.floor((leftAt.getTime() - attendance.joined_at.getTime()) / 1000)
  );

  const closed = await zoomRepo.closeAttendanceSession(
    attendance.id,
    leftAt,
    durationSeconds
  );

  if (closed) {
    console.info("Interpreter attendance session closed:", attendance.id);
  } else {
    console.info("Duplicate leave event ignored:", attendance.id);
  }
};

const handleMeetingStarted = async (
  body: ZoomMeetingStartedBody
): Promise<void> => {
  const meeting = body.payload.object;

  const startedAt = getEventDate(
    meeting.start_time,
    body.event_ts
  );

  if (!startedAt) {
    console.warn("Invalid meeting start timestamp received from Zoom");
    return;
  }

  await zoomRepo.upsertMeetingOccurrence({
    zoom_meeting_id: String(meeting.id),
    zoom_meeting_uuid: meeting.uuid,
    started_at: startedAt,
    topic: meeting.topic ?? null,
  });

  console.info(
    "Meeting occurrence started:",
    meeting.id,
    meeting.uuid
  );
};

const handleMeetingEnded = async (
  body: ZoomMeetingEndedBody
): Promise<void> => {
  const { uuid, end_time: endTime } = body.payload.object;
  const endedAt = getEventDate(endTime, body.event_ts);

  if (!endedAt) {
    console.warn("Invalid meeting end timestamp received from Zoom");
    return;
  }

  const updated = await zoomRepo.markMeetingAsEnded(uuid, endedAt);

  if (!updated) {
    console.warn("Meeting not found for Zoom UUID:", uuid);
    return;
  }

  console.info("Meeting marked as ENDED:", uuid, endedAt.toISOString());
};

export const handleZoomWebhookEvent = async (
  body:
    | ZoomParticipantEventBody
    | ZoomMeetingCreatedBody
    | ZoomMeetingEndedBody
    | ZoomMeetingStartedBody
): Promise<void> => {
  switch (body.event) {
    case "meeting.created":
      await handleMeetingCreated(body);
      return;

    case "meeting.started":
      await handleMeetingStarted(body);
      return;

    case "meeting.ended":
      await handleMeetingEnded(body);
      return;

    case "meeting.participant_joined": {
      const meeting = await zoomRepo.findMeetingByZoomUuid(
        body.payload.object.uuid
      );

      if (!meeting) {
        console.warn("Meeting not found for Zoom UUID:", body.payload.object.uuid);
        return;
      }

      await handleParticipantJoined(body, meeting);
      return;
    }

    case "meeting.participant_left": {
      const meeting = await zoomRepo.findMeetingByZoomUuid(
        body.payload.object.uuid
      );

      if (!meeting) {
        console.warn("Meeting not found for Zoom UUID:", body.payload.object.uuid);
        return;
      }

      await handleParticipantLeft(body, meeting);
      return;
    }
  }
};