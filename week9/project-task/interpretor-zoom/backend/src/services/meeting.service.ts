import { prisma } from "../database/prisma.client";
import { AppError } from "../handler/errorHandler";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import * as meetingParticipantRepo from "../repositories/meetingParticipant.repository";

export const getMeetingParticipants = async (meetingId: string) => {
  const meeting = await prisma.meeting.findFirst({
    where: {
      id: meetingId,
      deleted_at: null,
    },
    select: {
      id: true,
      platform: true,
      platform_meeting_id: true,
      platform_meeting_uuid: true,
      topic: true,
    },
  });

  if (!meeting) {
    throw new AppError(
      HTTP_STATUS.NOT_FOUND,
      "Meeting not found"
    );
  }

  const participants =
    await meetingParticipantRepo.getParticipantsByMeetingId(meetingId);

  return {
    meeting,
    participants,
  };
};