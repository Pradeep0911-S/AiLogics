import { prisma } from "../database/prisma.client";

export interface CreateMeetingParticipantInput {
  meeting_id: string;
  interpreter_id: string | null;
  join_event_key: string;
  participant_uuid: string | null;
  provider_user_id: string | null;
  participant_user_id: string | null;
  display_name: string | null;
  email: string | null;
  phone_number: string | null;
  joined_at: Date;
}

export const createParticipantSession = async (
  data: CreateMeetingParticipantInput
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

export const getParticipantsByMeetingId = async (
  meetingId: string
) => {
  return prisma.meetingParticipant.findMany({
    where: {
      meeting_id: meetingId,
    },
    orderBy: {
      joined_at: "asc",
    },
    select: {
      id: true,
      participant_uuid: true,
      provider_user_id: true,
      participant_user_id: true,
      display_name: true,
      email: true,
      phone_number: true,
      joined_at: true,
      left_at: true,
      duration_seconds: true,
      interpreter: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });
};