import * as interpreterRepo from "../repositories/interpreter.repository";
import * as zoomRepo from "../repositories/zoom.repository";
import * as participantRepo from "../repositories/meetingParticipant.repository";
import * as interpreterNameService from "./interpreter-name.service";

import { parseUtcDate, getDurationInSeconds } from "../helper/date.helper";

import type {
  MeetingLookup,
  ZoomMeetingCreatedBody,
  ZoomMeetingEndedBody,
  ZoomMeetingStartedBody,
  ZoomParticipantEventBody,
  ZoomParticipantJoinedBody,
  ZoomParticipantLeftBody,
} from "../types/zoom.type";

const handleMeetingCreated = async (
  body: ZoomMeetingCreatedBody
): Promise<void> => {
  const meeting = body.payload.object;

  const scheduledStart = parseUtcDate(meeting.start_time);

  if (meeting.start_time && !scheduledStart) {
    console.warn("Invalid scheduled start time received from Zoom");
    return;
  }

  const scheduledEnd =
    scheduledStart &&
    meeting.duration !== undefined &&
    Number.isFinite(meeting.duration)
      ? new Date(
          scheduledStart.getTime() + meeting.duration * 60_000
        )
      : null;

  await zoomRepo.saveZoomMeeting({
    platform_meeting_id: String(meeting.id),
    platform_meeting_uuid: meeting.uuid,
    topic: meeting.topic ?? null,
    scheduled_start: scheduledStart,
    scheduled_end: scheduledEnd,
  });

  console.info("Zoom meeting saved:", meeting.id);
};

const identifyInterpreter = async (
  email: string | undefined,
  participantName: string | undefined
): Promise<string | null> => {
  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail) {
    const interpreter = await interpreterRepo.findByEmail(normalizedEmail);

    if (!interpreter || interpreter.deleted_at) {
      return null;
    }

    return interpreter.id;
  }

  return interpreterNameService.findInterpreterByName(participantName);
};

const handleParticipantJoined = async (
  body: ZoomParticipantJoinedBody,
  meeting: MeetingLookup
): Promise<void> => {
  const { uuid, participant } = body.payload.object;

  const participantTime = participant.join_time ?? participant.date_time;
  const joinedAt = parseUtcDate(participantTime, body.event_ts);

  if (!joinedAt) {
    console.warn("Invalid participant join timestamp");
    return;
  }

  const participantUuid = participant.participant_uuid ?? null;

  const interpreterId = await identifyInterpreter(
    participant.email,
    participant.user_name
  );

  const identity =
    participantUuid ??
    participant.user_id ??
    participant.participant_user_id ??
    participant.user_name ??
    "unknown";

  const joinEventKey = [
    "ZOOM",
    uuid,
    identity,
    participantTime ?? body.event_ts,
  ].join(":");

  // Save every participant, not only interpreters.
  const participantCreated = await participantRepo.createParticipantSession({
    meeting_id: meeting.id,
    interpreter_id: interpreterId,
    join_event_key: joinEventKey,
    participant_uuid: participantUuid,
    provider_user_id: participant.user_id ?? null,
    participant_user_id: participant.participant_user_id ?? null,
    display_name: participant.user_name ?? null,
    email: participant.email?.trim().toLowerCase() ?? null,
    phone_number: participant.phone_number ?? null,
    joined_at: joinedAt,
  });

  if (!participantCreated) {
    console.info("Duplicate participant join event ignored:", joinEventKey);
    return;
  }

  console.info("Meeting participant session created:", meeting.id);

  // Ordinary participants are stored but do not enter interpreter billing.
  if (!interpreterId || !participantUuid) {
    return;
  }

  const assigned = await zoomRepo.assignInterpreterToMeeting(
    meeting.id,
    interpreterId
  );

  if (!assigned) {
    console.warn(
      "A different interpreter is already assigned to this meeting"
    );
    return;
  }

  const attendanceCreated = await zoomRepo.createAttendanceSession({
    meeting_id: meeting.id,
    interpreter_id: interpreterId,
    participant_uuid: participantUuid,
    joined_at: joinedAt,
    join_event_key: joinEventKey,
  });

  console.info(
    attendanceCreated
      ? `Interpreter attendance session created: ${meeting.id}`
      : `Duplicate interpreter attendance event ignored: ${joinEventKey}`
  );
};

const handleParticipantLeft = async (
  body: ZoomParticipantLeftBody,
  meeting: MeetingLookup
): Promise<void> => {
  const participant = body.payload.object.participant;
  const participantUuid = participant.participant_uuid;

  if (!participantUuid) {
    console.info("Leave event has no participant UUID");
    return;
  }

  const participantTime = participant.leave_time ?? participant.date_time;
  const leftAt = parseUtcDate(participantTime, body.event_ts);

  if (!leftAt) {
    console.warn("Invalid participant leave timestamp");
    return;
  }

  // Close the general participant session.
  await participantRepo.closeParticipantSession(
    meeting.id,
    participantUuid,
    leftAt
  );

  // Close the interpreter billing session, if one exists.
  const attendance = await zoomRepo.findOpenAttendanceSession({
    meeting_id: meeting.id,
    participant_uuid: participantUuid,
    left_at: leftAt,
  });

  if (!attendance) {
    console.info("No open interpreter attendance session found");
    return;
  }

  const durationSeconds = getDurationInSeconds(
    attendance.joined_at,
    leftAt
  );

  const closed = await zoomRepo.closeAttendanceSession(
    attendance.id,
    leftAt,
    durationSeconds
  );

  if (closed) {
    console.info("Interpreter attendance session closed:", attendance.id);
  }
};

const handleMeetingStarted = async (
  body: ZoomMeetingStartedBody
): Promise<void> => {
  const meeting = body.payload.object;

  const startedAt = parseUtcDate(
    meeting.start_time,
    body.event_ts
  );

  if (!startedAt) {
    console.warn("Invalid meeting start timestamp");
    return;
  }

  await zoomRepo.upsertMeetingOccurrence({
    platform_meeting_id: String(meeting.id),
    platform_meeting_uuid: meeting.uuid,
    started_at: startedAt,
    topic: meeting.topic ?? null,
  });

  console.info("Meeting occurrence started:", meeting.uuid);
};

const handleMeetingEnded = async (
  body: ZoomMeetingEndedBody
): Promise<void> => {
  const { uuid, end_time: endTime } = body.payload.object;
  const endedAt = parseUtcDate(endTime, body.event_ts);

  if (!endedAt) {
    console.warn("Invalid meeting end timestamp");
    return;
  }

  const updated = await zoomRepo.markMeetingAsEnded(uuid, endedAt);

  if (!updated) {
    console.warn("Meeting not found for Zoom UUID:", uuid);
    return;
  }

  console.info("Meeting marked as ENDED:", uuid);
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
        console.warn("Meeting not found:", body.payload.object.uuid);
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
        console.warn("Meeting not found:", body.payload.object.uuid);
        return;
      }

      await handleParticipantLeft(body, meeting);
      return;
    }
  }
};