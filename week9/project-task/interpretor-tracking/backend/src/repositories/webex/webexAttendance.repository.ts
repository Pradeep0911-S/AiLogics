import { prisma } from "../../database/prisma.client";
import { AppError } from "../../handler/errorHandler";
import { HTTP_STATUS } from "../../constants/httpStatus.constant";

export const getWebexMeetingId = async (meetingId: string) => {
  const meeting = await prisma.meeting.findFirst({
    where: {
      id: meetingId,
      deleted_at: null,
    },
    select: {
      id: true,
      platform: true,
      platform_meeting_uuid: true,
      platform_meeting_id: true,
    },
  });

  if (!meeting) {
    throw new AppError(
      HTTP_STATUS.NOT_FOUND,
      "Meeting not found"
    );
  }

  if (meeting.platform !== "WEBEX") {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "This meeting is not a Webex meeting"
    );
  }

  const webexMeetingId =
    meeting.platform_meeting_uuid ||
    meeting.platform_meeting_id;

  if (!webexMeetingId) {
    throw new AppError(
      HTTP_STATUS.NOT_FOUND,
      "Webex meeting ID not found"
    );
  }

  return webexMeetingId;
};