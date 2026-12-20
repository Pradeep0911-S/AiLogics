
import type { ZoomWebhookBody } from "../types/zoom.type";
import {
  findMeetingByZoomUuid,
  findInterpreterByEmail,
  createAttendanceSession,
  findOpenAttendanceSession,
  closeAttendanceSession,
} from "../repositories/zoom.repository";

const getEventDate = (
  participantTime?: string,
  eventTimestamp?: number
): Date | null => {
  const date = participantTime
    ? new Date(participantTime)
    : eventTimestamp
      ? new Date(eventTimestamp)
      : null;

  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

export const handleZoomWebhookEvent = async (
  body: ZoomWebhookBody
): Promise<void> => {
  const event = body.event;
  const meetingObject = body.payload?.object;
  const participant = meetingObject?.participant;

  if (!meetingObject?.uuid) {
    console.warn("Zoom event does not contain a meeting UUID");
    return;
  }

  const meeting = await findMeetingByZoomUuid(meetingObject.uuid);

  if (!meeting) {
    console.warn("Meeting not found for Zoom UUID:", meetingObject.uuid);
    return;
  }

  // Participant joined
  if (event === "meeting.participant_joined") {
    const email = participant?.email?.trim().toLowerCase();
    const participantUuid = participant?.participant_uuid;

    if (!email || !participantUuid) {
      console.warn("Join event is missing participant email or UUID");
      return;
    }

    const interpreter = await findInterpreterByEmail(email);

    if (!interpreter || interpreter.id !== meeting.interpreter_id) {
      console.warn("Participant does not match the meeting interpreter");
      return;
    }

    const joinedAt = getEventDate(
      participant.join_time,
      body.event_ts
    );

    if (!joinedAt) {
      console.warn("Could not determine participant join time");
      return;
    }
    const joinTimestamp = participant.join_time ?? body.event_ts;

    if (joinTimestamp === undefined) {
      console.warn("Join event is missing its timestamp");
      return;
    }

    const joinEventKey = [
      meetingObject.uuid,
      participantUuid,
      joinTimestamp,
    ].join(":");

    const result = await createAttendanceSession({
      meeting_id: meeting.id,
      interpreter_id: interpreter.id,
      participant_uuid: participantUuid,
      joined_at: joinedAt,
      join_event_key: joinEventKey,
    });

    if (result.count === 0) {
      console.log("Duplicate join event ignored:", joinEventKey);
      return;
    }

    console.log("Attendance session created:", meeting.id);

    return;
  }

  // Participant left
  if (event === "meeting.participant_left") {
    const participantUuid = participant?.participant_uuid;

    if (!participantUuid) {
      console.warn("Leave event is missing participant UUID");
      return;
    }

    const leftAt = getEventDate(
      participant.leave_time,
      body.event_ts
    );

    if (!leftAt) {
      console.warn("Could not determine participant leave time");
      return;
    }

    const attendance = await findOpenAttendanceSession({
      meeting_id: meeting.id,
      interpreter_id: meeting.interpreter_id,
      participant_uuid: participantUuid,
      left_at: leftAt,
    });

    if (!attendance) {
      console.warn("No open attendance session found");
      return;
    }

    const durationSeconds = Math.max(
      0,
      Math.floor((leftAt.getTime() - attendance.joined_at.getTime()) / 1000)
    );

    await closeAttendanceSession(
      attendance.id,
      leftAt,
      durationSeconds
    );

    console.log("Attendance session closed:", attendance.id);
  }
};
