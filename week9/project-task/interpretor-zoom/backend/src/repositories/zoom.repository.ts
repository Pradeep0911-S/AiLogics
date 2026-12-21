import { prisma } from "../database/prisma.client";
import type {
  CreateAttendanceInput,
  FindOpenAttendanceInput,
  MeetingLookup,
  OpenAttendanceSession,
} from "../types/zoom.type";

export const findMeetingByZoomUuid = async (
  uuid: string
): Promise<MeetingLookup | null> => {
  return prisma.meeting.findFirst({
    where: { zoom_meeting_uuid: uuid, deleted_at: null },
    select: { id: true, interpreter_id: true },
  });
};

// Returns false when the join event was already stored (duplicate)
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
      joined_at: { lte: data.left_at },
    },
    orderBy: { joined_at: "desc" },
    select: { id: true, joined_at: true },
  });
};

export const closeAttendanceSession = async (
  attendanceId: string,
  leftAt: Date,
  durationSeconds: number
): Promise<void> => {
  await prisma.attendance.update({
    where: { id: attendanceId },
    data: { left_at: leftAt, duration_seconds: durationSeconds },
  });
};


export const saveZoomMeeting = async (data: {
  zoom_meeting_id: string;
  zoom_meeting_uuid: string;
  topic: string | null;
  scheduled_start: Date | null;
  scheduled_end: Date | null;
}): Promise<void> => {
  await prisma.meeting.upsert({
    where: {
      zoom_meeting_uuid: data.zoom_meeting_uuid,
    },
    update: {
      zoom_meeting_id: data.zoom_meeting_id,
      topic: data.topic,
      scheduled_start: data.scheduled_start,
      scheduled_end: data.scheduled_end,
    },
    create: {
      zoom_meeting_id: data.zoom_meeting_id,
      zoom_meeting_uuid: data.zoom_meeting_uuid,
      topic: data.topic,
      scheduled_start: data.scheduled_start,
      scheduled_end: data.scheduled_end,
    },
    select: { id: true },
  });
};


export const markMeetingAsEnded = async (
  uuid: string
): Promise<boolean> => {
  const result = await prisma.meeting.updateMany({
    where: {
      zoom_meeting_uuid: uuid,
      deleted_at: null,
    },
    data: {
      status: "ENDED",
    },
  });

  return result.count > 0;
};



export const markMeetingAsStarted = async (
  uuid: string,
  startTime: Date
): Promise<boolean> => {
  const result = await prisma.meeting.updateMany({
    where: { zoom_meeting_uuid: uuid, deleted_at: null },
    data: {
      status: "STARTED",
      scheduled_start: startTime,
    },
  });

  return result.count > 0;
};
