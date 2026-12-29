import { ENV } from "../config/env.config";
import { AppError } from "../handler/errorHandler";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import * as webexAttendanceRepo from "../repositories/webexAttendance.repository";

export const getWebexAttendanceReport = async (
  meetingId: string
) => {
  const webexMeetingId =
    await webexAttendanceRepo.getWebexMeetingId(meetingId);

  const url = new URL(
    "https://webexapis.com/v1/meetingAttendeeReports"
  );

  url.searchParams.set("meetingId", webexMeetingId);

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${ENV.WEBEX_ACCESS_TOKEN}`,
      Accept: "application/json",
    },
  });

  const result = await response.json();

  if (!response.ok) {
    console.error("Webex attendee report API error:", result);

    throw new AppError(
      response.status === 401 || response.status === 403
        ? HTTP_STATUS.FORBIDDEN
        : HTTP_STATUS.BAD_REQUEST,
      "Unable to retrieve Webex attendance report"
    );
  }

  return result;
};