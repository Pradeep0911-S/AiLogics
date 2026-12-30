import * as interpreterRepo from "../../repositories/interpreter.repository";
import * as interpreterNameService from "../interpreterName.service";
import * as webexRepo from "../../repositories/webex/webex.repository";
import { createHash } from "node:crypto";
import { getDurationInSeconds, parseUtcDate } from "../../helper/date.helper";
import { getWebexBaseMeetingId } from "../../helper/webex.helper";

import type {
  WebexWebhookBody,
  WebexWebhookData,
} from "../../types/webex.type";

const getMeetingTopic = (data: WebexWebhookData): string | null => {
  if (typeof data.title === "string") return data.title;
  if (typeof data.topic === "string") return data.topic;
  return null;
};

const getMeetingStart = (data: WebexWebhookData): Date | null => {
  return parseUtcDate(
    typeof data.start === "string" ? data.start : undefined
  );
};

const getMeetingEnd = (data: WebexWebhookData): Date | null => {
  return parseUtcDate(
    typeof data.end === "string" ? data.end : undefined
  );
};

const getParticipantEmail = (
  data: WebexWebhookData
): string | undefined => {
  if (typeof data.personEmail === "string") return data.personEmail;
  if (typeof data.email === "string") return data.email;
  return undefined;
};

const getParticipantName = (
  data: WebexWebhookData
): string | undefined => {
  if (typeof data.displayName === "string") return data.displayName;
  if (typeof data.name === "string") return data.name;
  return undefined;
};

const identifyInterpreter = async (
  email: string | undefined,
  name: string | undefined
): Promise<string | null> => {
  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail) {
    const interpreter = await interpreterRepo.findByEmail(
      normalizedEmail
    );

    if (!interpreter || interpreter.deleted_at) {
      return null;
    }

    return interpreter.id;
  }

  return interpreterNameService.findInterpreterByName(name);
};

const handleMeetingCreatedOrUpdated = async (
  body: WebexWebhookBody
): Promise<void> => {
  const data = body.data;
  const webexMeetingId = data.id;

  if (!webexMeetingId) {
    console.warn("Webex meeting event has no meeting ID");
    return;
  }

  const scheduledStart = getMeetingStart(data);
  const scheduledEnd = getMeetingEnd(data);

  await webexRepo.saveWebexMeeting({
    platform_meeting_id: getWebexBaseMeetingId(webexMeetingId),
    platform_meeting_uuid: webexMeetingId,
    topic: getMeetingTopic(data),
    scheduled_start: scheduledStart,
    scheduled_end: scheduledEnd,
    status: body.event === "created" ? "SCHEDULED" : undefined,
  });

  console.info(
    `Webex meeting ${body.event} event processed:`,
    webexMeetingId
  );
};

const handleMeetingDeleted = async (
  body: WebexWebhookBody
): Promise<void> => {
  const webexMeetingId = body.data.id;

  if (!webexMeetingId) return;

  const updated = await webexRepo.markWebexMeetingDeleted(
    webexMeetingId
  );

  if (!updated) {
    console.warn("Webex meeting not found for deletion:", webexMeetingId);
    return;
  }

  console.info("Webex meeting marked as CANCELLED:", webexMeetingId);
};

const handleMeetingStarted = async (
  body: WebexWebhookBody
): Promise<void> => {
  const data = body.data;
  const webexMeetingId = data.id;

  if (!webexMeetingId) return;

  const startedAt = getMeetingStart(data) ?? new Date();
  const baseMeetingId = getWebexBaseMeetingId(webexMeetingId);

  const existingMeeting = await webexRepo.findMeetingByWebexId(
    webexMeetingId
  );

  // A started event can arrive even if the created event was missed.
  if (!existingMeeting) {
    await webexRepo.saveWebexMeeting({
      platform_meeting_id: baseMeetingId,
      platform_meeting_uuid: webexMeetingId,
      topic: getMeetingTopic(data),
      scheduled_start: null,
      scheduled_end: null,
      status: "STARTED",
    });
  }

  await webexRepo.markWebexMeetingStarted(
    webexMeetingId,
    startedAt
  );

  console.info("Webex meeting started:", webexMeetingId);
};

const handleMeetingEnded = async (
  body: WebexWebhookBody
): Promise<void> => {
  const data = body.data;
  const webexMeetingId = data.id;

  if (!webexMeetingId) return;

  const endedAt = getMeetingEnd(data) ?? new Date();

  const existingMeeting = await webexRepo.findMeetingByWebexId(
    webexMeetingId
  );

  if (!existingMeeting) {
    await webexRepo.saveWebexMeeting({
      platform_meeting_id: getWebexBaseMeetingId(webexMeetingId),
      platform_meeting_uuid: webexMeetingId,
      topic: getMeetingTopic(data),
      scheduled_start: getMeetingStart(data),
      scheduled_end: getMeetingEnd(data),
      status: "ENDED",
    });
  }

  await webexRepo.markWebexMeetingEnded(
    webexMeetingId,
    endedAt
  );

  console.info("Webex meeting ended:", webexMeetingId);
};

const handleParticipantJoined = async (
  body: WebexWebhookBody
): Promise<void> => {
  const data = body.data;

  const participantId = data.id;
  const webexMeetingId = data.meetingId;

  if (!participantId || !webexMeetingId) {
    console.warn("Webex participant join event is missing IDs");
    return;
  }

  const meeting = await findWebexMeetingWithRetry(
    webexMeetingId
  );

  if (!meeting) {
    console.warn(
      "Webex meeting not found after retries:",
      webexMeetingId
    );
    return;
  }

  const email = getParticipantEmail(data);
  const displayName = getParticipantName(data);

  const interpreterId = await identifyInterpreter(
    email,
    displayName
  );

  const joinedAt =
    parseUtcDate(
      typeof data.joinedTime === "string"
        ? data.joinedTime
        : typeof data.joinedAt === "string"
          ? data.joinedAt
          : undefined
    ) ?? new Date();

  // Participant ID is used as the provider's participant identifier.
  const rawJoinKey = [
    "WEBEX",
    webexMeetingId,
    participantId,
    joinedAt.toISOString(),
  ].join(":");

  const joinEventKey =
    "WEBEX:" +
    createHash("sha256")
      .update(rawJoinKey)
      .digest("hex");

  const participantCreated =
    await webexRepo.createParticipantSession({
      meeting_id: meeting.id,
      interpreter_id: interpreterId,
      join_event_key: joinEventKey,
      participant_uuid: participantId,
      provider_user_id:
        typeof data.personId === "string"
          ? data.personId
          : null,
      participant_user_id: null,
      display_name: displayName ?? null,
      email: email?.trim().toLowerCase() ?? null,
      phone_number: null,
      joined_at: joinedAt,
    });

  if (participantCreated) {
    console.info("Webex participant session created:", participantId);
  } else {
    console.info("Duplicate Webex participant join ignored:", participantId);
  }

  // Only registered interpreters enter the billing attendance table.
  if (!interpreterId) {
    return;
  }

  const assigned = await webexRepo.assignInterpreterToMeeting(
    meeting.id,
    interpreterId
  );

  if (!assigned) {
    console.warn(
      "A different interpreter is already assigned to this Webex meeting"
    );
    return;
  }

  const attendanceCreated =
    await webexRepo.createAttendanceSession({
      meeting_id: meeting.id,
      interpreter_id: interpreterId,
      participant_uuid: participantId,
      joined_at: joinedAt,
      join_event_key: joinEventKey,
    });

  console.info(
    attendanceCreated
      ? "Webex interpreter attendance created:"
      : "Duplicate Webex attendance ignored:",
    participantId
  );
};

const handleParticipantLeft = async (
  body: WebexWebhookBody
): Promise<void> => {
  const data = body.data;

  const participantId = data.id;
  const webexMeetingId = data.meetingId;

  if (!participantId || !webexMeetingId) {
    console.warn("Webex participant leave event is missing IDs");
    return;
  }

  const meeting = await webexRepo.findMeetingByWebexId(
    webexMeetingId
  );

  if (!meeting) {
    console.warn(
      "Webex meeting not found for participant leave:",
      webexMeetingId
    );
    return;
  }

  const leftAt =
    parseUtcDate(
      typeof data.leftTime === "string"
        ? data.leftTime
        : typeof data.leftAt === "string"
          ? data.leftAt
          : undefined
    ) ?? new Date();

  await webexRepo.closeParticipantSession(
    meeting.id,
    participantId,
    leftAt
  );

  const attendance =
    await webexRepo.findOpenAttendanceSession(
      meeting.id,
      participantId,
      leftAt
    );

  if (!attendance) {
    console.info("No open Webex interpreter attendance session found");
    return;
  }

  const durationSeconds = getDurationInSeconds(
    attendance.joined_at,
    leftAt
  );

  const closed = await webexRepo.closeAttendanceSession(
    attendance.id,
    leftAt,
    durationSeconds
  );

  if (closed) {
    console.info(
      "Webex interpreter attendance session closed:",
      attendance.id
    );
  }
};


const findWebexMeetingWithRetry = async (
  webexMeetingId: string
) => {
  const delays = [300, 500, 1000];

  for (const delay of delays) {
    const meeting = await webexRepo.findMeetingByWebexId(
      webexMeetingId
    );

    if (meeting) {
      return meeting;
    }

    await new Promise((resolve) =>
      setTimeout(resolve, delay)
    );
  }

  return webexRepo.findMeetingByWebexId(webexMeetingId);
};


export const handleWebexWebhookEvent = async (
  body: WebexWebhookBody
): Promise<void> => {
  if (body.resource === "meetings") {
    switch (body.event) {
      case "created":
      case "updated":
        await handleMeetingCreatedOrUpdated(body);
        return;

      case "deleted":
        await handleMeetingDeleted(body);
        return;

      case "started":
        await handleMeetingStarted(body);
        return;

      case "ended":
        await handleMeetingEnded(body);
        return;
    }
  }

  if (body.resource === "meetingParticipants") {
    switch (body.event) {
      case "joined":
        await handleParticipantJoined(body);
        return;

      case "left":
        await handleParticipantLeft(body);
        return;
    }
  }
};