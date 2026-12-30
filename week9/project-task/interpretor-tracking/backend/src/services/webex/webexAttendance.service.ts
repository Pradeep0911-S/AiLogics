
import { ENV } from "../../config/env.config";
import { AppError } from "../../handler/errorHandler";
import { HTTP_STATUS } from "../../constants/httpStatus.constant";
import * as webexAttendanceRepo from "../../repositories/webex/webexAttendance.repository";

interface WebexParticipantResponse {
  items: Record<string, unknown>[];
}

export const getWebexAttendanceReport = async (
  meetingId: string
) => {
  const webexMeetingId =
    await webexAttendanceRepo.getWebexMeetingId(meetingId);

  const initialUrl = new URL(
    "https://webexapis.com/v1/meetingParticipants"
  );

  initialUrl.searchParams.set("meetingId", webexMeetingId);
  initialUrl.searchParams.set("max", "100");

  let nextUrl: string | null = initialUrl.toString();

  const allParticipants: Record<string, unknown>[] = [];

  while (nextUrl) {
    const response = await fetch(nextUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${ENV.WEBEX_ACCESS_TOKEN}`,
        Accept: "application/json",
      },
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Webex meeting participants API error:", result);

      throw new AppError(
        response.status === 401 || response.status === 403
          ? HTTP_STATUS.FORBIDDEN
          : HTTP_STATUS.BAD_REQUEST,
        "Unable to retrieve Webex meeting participants"
      );
    }

    const participantResponse =
      result as WebexParticipantResponse;

    allParticipants.push(
      ...(participantResponse.items ?? [])
    );

    const linkHeader = response.headers.get("Link");

    const nextLink = linkHeader
      ?.split(",")
      .map((link) => link.trim())
      .find((link) => /rel="?next"?/.test(link));

    const nextMatch = nextLink?.match(/<([^>]+)>/);

    nextUrl = nextMatch?.[1] ?? null;
  }

  return {
    items: allParticipants,
  };
};
