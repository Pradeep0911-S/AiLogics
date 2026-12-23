import { prisma } from "../database/prisma.client";
import type {
  CreateAttendanceInput,
  FindOpenAttendanceInput,
  MeetingLookup,
  OpenAttendanceSession,
  SaveZoomMeetingInput,
} from "../types/zoom.type";

export const findMeetingByZoomUuid = async (
  uuid: string
): Promise<MeetingLookup | null> => {
  return prisma.meeting.findFirst({
    where: {
      platform: "ZOOM",
      platform_meeting_uuid: uuid,
      deleted_at: null,
    },
    select: {
      id: true,
      interpreter_id: true,
    },
  });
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

export const createAttendanceSession = async (
  data: CreateAttendanceInput
): Promise<boolean> => {
  const result = await prisma.attendance.createMany({
    data,
    skipDuplicates: true,
  });

  return result.count > 0;
};

export const findOpenAttendanceSession = async (
  data: FindOpenAttendanceInput
): Promise<OpenAttendanceSession | null> => {
  return prisma.attendance.findFirst({
    where: {
      meeting_id: data.meeting_id,
      participant_uuid: data.participant_uuid,
      left_at: null,
      deleted_at: null,
      joined_at: {
        lte: data.left_at,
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

export const saveZoomMeeting = async (
  data: SaveZoomMeetingInput
): Promise<void> => {
  await prisma.meeting.upsert({
    where: {
      platform_meeting_uuid: data.platform_meeting_uuid,
    },
    update: {
      platform: "ZOOM",
      platform_meeting_id: data.platform_meeting_id,
      topic: data.topic,
      scheduled_start: data.scheduled_start ?? undefined,
      scheduled_end: data.scheduled_end ?? undefined,
    },
    create: {
      platform: "ZOOM",
      platform_meeting_id: data.platform_meeting_id,
      platform_meeting_uuid: data.platform_meeting_uuid,
      topic: data.topic,
      scheduled_start: data.scheduled_start,
      scheduled_end: data.scheduled_end,
    },
  });
};

export const markMeetingAsEnded = async (
  uuid: string,
  endedAt: Date
): Promise<boolean> => {
  const result = await prisma.meeting.updateMany({
    where: {
      platform: "ZOOM",
      platform_meeting_uuid: uuid,
      deleted_at: null,
    },
    data: {
      status: "ENDED",
      actual_ended_at: endedAt,
    },
  });

  return result.count > 0;
};

export const upsertMeetingOccurrence = async (
  data: {
    platform_meeting_id: string;
    platform_meeting_uuid: string;
    started_at: Date;
    topic?: string | null;
  }
): Promise<void> => {
  const existingMeeting = await prisma.meeting.findFirst({
    where: {
      platform: "ZOOM",
      platform_meeting_id: data.platform_meeting_id,
      topic: {
        not: null,
      },
      deleted_at: null,
    },
    orderBy: {
      created_at: "desc",
    },
    select: {
      topic: true,
    },
  });

  const topic = data.topic ?? existingMeeting?.topic ?? null;

  await prisma.meeting.upsert({
    where: {
      platform_meeting_uuid: data.platform_meeting_uuid,
    },
    update: {
      platform: "ZOOM",
      platform_meeting_id: data.platform_meeting_id,
      topic,
      status: "STARTED",
      actual_started_at: data.started_at,
      actual_ended_at: null,
    },
    create: {
      platform: "ZOOM",
      platform_meeting_id: data.platform_meeting_id,
      platform_meeting_uuid: data.platform_meeting_uuid,
      topic,
      status: "STARTED",
      actual_started_at: data.started_at,
    },
  });
};