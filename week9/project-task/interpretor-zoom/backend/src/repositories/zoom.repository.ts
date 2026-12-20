import { prisma } from "../database/prisma.client";

export const findMeetingByZoomUuid = async (uuid: string) => {
  return prisma.meeting.findFirst({
    where: {
      zoom_meeting_uuid: uuid,
      deleted_at: null,
    },
    select: {
      id: true,
      interpreter_id: true,
    },
  });
};

export const findInterpreterByEmail = async (email: string) => {
  return prisma.interpreter.findFirst({
    where: {
      email: email.toLowerCase(),
      deleted_at: null,
    },
    select: {
      id: true,
    },
  });
};

export const createAttendanceSession = async (data: {
  meeting_id: string;
  interpreter_id: string;
  participant_uuid: string | null;
  joined_at: Date;
  join_event_key: string;
}) => {
  return prisma.attendance.createMany({
    data: {
      meeting_id: data.meeting_id,
      interpreter_id: data.interpreter_id,
      participant_uuid: data.participant_uuid,
      joined_at: data.joined_at,
      join_event_key: data.join_event_key,
    },
    skipDuplicates: true,
  });
};

export const findOpenAttendanceSession = async (data: {
  meeting_id: string;
  interpreter_id: string;
  participant_uuid: string;
  left_at: Date;
}) => {
  return prisma.attendance.findFirst({
    where: {
      meeting_id: data.meeting_id,
      interpreter_id: data.interpreter_id,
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
  });
};

export const closeAttendanceSession = async (
  attendanceId: string,
  leftAt: Date,
  durationSeconds: number
) => {
  return prisma.attendance.update({
    where: { id: attendanceId },
    data: {
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
  });
};