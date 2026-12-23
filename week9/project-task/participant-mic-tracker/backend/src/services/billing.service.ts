import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { AppError } from "../handler/errorHandler";
import * as billingRepo from "../repositories/billing.repository";
import type { BillingResponse } from "../types/billing.type";

export const generateBilling = async (
  meetingId: string
): Promise<BillingResponse> => {
  const meeting = await billingRepo.findMeetingForBilling(meetingId);

  if (!meeting) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, "Meeting not found");
  }

  if (meeting.status !== "ENDED" || !meeting.actual_ended_at) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "Billing can only be generated after the meeting has ended"
    );
  }

  if (!meeting.interpreter_id || !meeting.interpreter) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "No active interpreter is assigned to this meeting"
    );
  }

  const existingBilling = await billingRepo.findExistingBilling(meetingId);

  if (existingBilling) {
    throw new AppError(
      HTTP_STATUS.CONFLICT,
      "Billing has already been generated for this meeting"
    );
  }

  // Close an interpreter session that was still open when the meeting ended.
  await billingRepo.closeOpenAttendanceSessions(
    meeting.id,
    meeting.interpreter_id,
    meeting.actual_ended_at
  );

  const totalConnectedSeconds = await billingRepo.getAttendanceTotal(
    meeting.id,
    meeting.interpreter_id
  );

  if (totalConnectedSeconds <= 0) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "No completed interpreter attendance was found for this meeting"
    );
  }

  const payableSeconds = totalConnectedSeconds;
  const hourlyRate = meeting.interpreter.hourly_rate;

  const hourlyRateCents = Math.round(hourlyRate * 100);

  const totalAmountCents = Math.round(
    (payableSeconds * hourlyRateCents) / 3600
  );

  const totalAmount = totalAmountCents / 100;

  return billingRepo.createBilling({
    meeting_id: meeting.id,
    interpreter_id: meeting.interpreter_id,
    total_connected_seconds: totalConnectedSeconds,
    payable_seconds: payableSeconds,
    hourly_rate: hourlyRate,
    total_amount: totalAmount,
  });
};