import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { AppError } from "../handler/errorHandler";
import * as billingRepo from "../repositories/billing.repository";
import type { BillingResponse } from "../types/billing.type";

export const generateBilling = async (
  meetingId: string
): Promise<BillingResponse> => {
  // 1. Find the meeting and the interpreter's hourly rate
  const meeting = await billingRepo.findMeetingForBilling(meetingId);

  if (!meeting) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "Meeting not found"
    );
  }
  if (!meeting.interpreter_id || !meeting.interpreter) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "Cannot generate billing because no interpreter is assigned to this meeting"
    );
  }

  // 2. Prevent duplicate billing for the same meeting
  const existingBilling = await billingRepo.findExistingBilling(meetingId);

  if (existingBilling) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "Billing has already been generated for this meeting"
    );
  }

  // 3. Billing is allowed only after the meeting ends
  if (meeting.status !== "ENDED") {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      "Billing can only be generated for ended meetings"
    );
  }

  // 4. Get the total connected duration in seconds
  const totalConnectedSeconds = await billingRepo.getAttendanceTotal(
    meeting.id,
    meeting.interpreter_id
  );

  // 5. Use exact connected seconds as payable seconds
  const payableSeconds = totalConnectedSeconds;

  // 6. Convert hourly rate to integer cents
  const hourlyRate = meeting.interpreter.hourly_rate;
  const hourlyRateCents = Math.round(hourlyRate * 100);

  const totalAmountCents = Math.round(
    (payableSeconds * hourlyRateCents) / 3600
  );

  const totalAmount = totalAmountCents / 100;

  // 7. Save the billing record
  return billingRepo.createBilling({
    meeting_id: meeting.id,
    interpreter_id: meeting.interpreter_id,
    total_connected_seconds: totalConnectedSeconds,
    payable_seconds: payableSeconds,
    hourly_rate: hourlyRate,
    total_amount: totalAmount,
  });
};