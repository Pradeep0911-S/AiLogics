import { prisma } from "../database/prisma.client";

import type {
  CreateWebexAttendanceInput,
  CreateWebexParticipantInput,
  SaveWebexMeetingInput,
  WebexMeetingLookup,
} from "../types/webex.type";

import { getWebexBaseMeetingId } from "../helper/webex.helper";

export const saveWebexMeeting = async (
  data: SaveWebexMeetingInput
): Promise<void> => {
  const existingMeeting = await prisma.meeting.findFirst({
    where: {
      platform: "WEBEX",
      platform_meeting_id: data.platform_meeting_id,
      deleted_at: null,
    },
    select: {
      id: true,
    },
  });

  if (existingMeeting) {
    await prisma.meeting.update({
      where: {
        id: existingMeeting.id,
      },
      data: {
        platform_meeting_uuid: data.platform_meeting_uuid,
        topic: data.topic ?? undefined,
        scheduled_start: data.scheduled_start ?? undefined,
        scheduled_end: data.scheduled_end ?? undefined,
        status: data.status,
      },
    });

    return;
  }

  await prisma.meeting.create({
    data: {
      platform: "WEBEX",
      platform_meeting_id: data.platform_meeting_id,
      platform_meeting_uuid: data.platform_meeting_uuid,
      topic: data.topic,
      scheduled_start: data.scheduled_start,
      scheduled_end: data.scheduled_end,
      status: data.status ?? "SCHEDULED",
    },
  });
};

export const findMeetingByWebexId = async (
  webexMeetingId: string
): Promise<WebexMeetingLookup | null> => {
  const baseMeetingId = getWebexBaseMeetingId(webexMeetingId);

  return prisma.meeting.findFirst({
    where: {
      platform: "WEBEX",
      platform_meeting_id: baseMeetingId,
      deleted_at: null,
    },
    select: {
      id: true,
      interpreter_id: true,
    },
  });
};

export const markWebexMeetingDeleted = async (
  webexMeetingId: string
): Promise<boolean> => {
  const baseMeetingId = getWebexBaseMeetingId(webexMeetingId);

  const result = await prisma.meeting.updateMany({
    where: {
      platform: "WEBEX",
      platform_meeting_id: baseMeetingId,
      deleted_at: null,
    },
    data: {
      status: "CANCELLED",
    },
  });

  return result.count > 0;
};

export const markWebexMeetingStarted = async (
  webexMeetingId: string,
  startedAt: Date
): Promise<boolean> => {
  const baseMeetingId = getWebexBaseMeetingId(webexMeetingId);

  const result = await prisma.meeting.updateMany({
    where: {
      platform: "WEBEX",
      platform_meeting_id: baseMeetingId,
      deleted_at: null,
    },
    data: {
      platform_meeting_uuid: webexMeetingId,
      status: "STARTED",
      actual_started_at: startedAt,
      actual_ended_at: null,
    },
  });

  return result.count > 0;
};

export const markWebexMeetingEnded = async (
  webexMeetingId: string,
  endedAt: Date
): Promise<boolean> => {
  const baseMeetingId = getWebexBaseMeetingId(webexMeetingId);

  const result = await prisma.meeting.updateMany({
    where: {
      platform: "WEBEX",
      platform_meeting_id: baseMeetingId,
      deleted_at: null,
    },
    data: {
      status: "ENDED",
      actual_ended_at: endedAt,
    },
  });

  return result.count > 0;
};

export const assignInterpreterToMeeting = async (
  meetingId: string,
  interpreterId: string
): Promise<boolean> => {
  await prisma.meeting.updateMany({
    where: {
      id: meetingId,
      interpreter_id: null,
      deleted_at: null,
    },
    data: {
      interpreter_id: interpreterId,
    },
  });

  const meeting = await prisma.meeting.findFirst({
    where: {
      id: meetingId,
      deleted_at: null,
    },
    select: {
      interpreter_id: true,
    },
  });

  return meeting?.interpreter_id === interpreterId;
};

export const createParticipantSession = async (
  data: CreateWebexParticipantInput
): Promise<boolean> => {
  const result = await prisma.meetingParticipant.createMany({
    data,
    skipDuplicates: true,
  });

  return result.count > 0;
};

export const closeParticipantSession = async (
  meetingId: string,
  participantUuid: string,
  leftAt: Date
): Promise<boolean> => {
  const session = await prisma.meetingParticipant.findFirst({
    where: {
      meeting_id: meetingId,
      participant_uuid: participantUuid,
      left_at: null,
    },
    orderBy: {
      joined_at: "desc",
    },
    select: {
      id: true,
      joined_at: true,
    },
  });

  if (!session) {
    return false;
  }

  const durationSeconds = Math.max(
    0,
    Math.floor(
      (leftAt.getTime() - session.joined_at.getTime()) / 1000
    )
  );

  const result = await prisma.meetingParticipant.updateMany({
    where: {
      id: session.id,
      left_at: null,
    },
    data: {
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
  });

  return result.count > 0;
};

export const createAttendanceSession = async (
  data: CreateWebexAttendanceInput
): Promise<boolean> => {
  const result = await prisma.attendance.createMany({
    data,
    skipDuplicates: true,
  });

  return result.count > 0;
};

export const findOpenAttendanceSession = async (
  meetingId: string,
  participantUuid: string,
  leftAt: Date
) => {
  return prisma.attendance.findFirst({
    where: {
      meeting_id: meetingId,
      participant_uuid: participantUuid,
      left_at: null,
      deleted_at: null,
      joined_at: {
        lte: leftAt,
      },
    },
    orderBy: {
      joined_at: "desc",
    },
    select: {
      id: true,
      joined_at: true,
    },
  });
};

export const closeAttendanceSession = async (
  attendanceId: string,
  leftAt: Date,
  durationSeconds: number
): Promise<boolean> => {
  const result = await prisma.attendance.updateMany({
    where: {
      id: attendanceId,
      left_at: null,
      deleted_at: null,
    },
    data: {
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
  });

  return result.count > 0;
};