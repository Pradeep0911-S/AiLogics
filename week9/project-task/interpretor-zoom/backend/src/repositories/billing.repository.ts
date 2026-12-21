import { prisma } from "../database/prisma.client";
import type {
  BillingMeetingLookup,
  BillingResponse,
  CreateBillingInput,
  ExistingBillingLookup,
} from "../types/billing.type";

const billingSelect = {
  id: true,
  meeting_id: true,
  interpreter_id: true,
  total_connected_seconds: true,
  payable_seconds: true,
  hourly_rate: true,
  total_amount: true,
  status: true,
  created_at: true,
} as const;

export const findMeetingForBilling = async (
  meetingId: string
): Promise<BillingMeetingLookup | null> => {
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, deleted_at: null },
    select: {
      id: true,
      interpreter_id: true,
      status: true,
      interpreter: { select: { hourly_rate: true } },
    },
  });

  if (!meeting) return null;

  return {
    ...meeting,
    interpreter: meeting.interpreter
      ? { hourly_rate: Number(meeting.interpreter.hourly_rate) }
      : null,
  };
};

export const getAttendanceTotal = async (
  meetingId: string,
  interpreterId: string
): Promise<number> => {
  const result = await prisma.attendance.aggregate({
    where: {
      meeting_id: meetingId,
      interpreter_id: interpreterId,
      left_at: { not: null },
      deleted_at: null,
    },
    _sum: { duration_seconds: true },
  });

  return result._sum.duration_seconds ?? 0;
};

export const findExistingBilling = async (
  meetingId: string
): Promise<ExistingBillingLookup | null> => {
  return prisma.billing.findUnique({
    where: { meeting_id: meetingId },
    select: { id: true },
  });
};

export const createBilling = async (
  data: CreateBillingInput
): Promise<BillingResponse> => {
  const billing = await prisma.billing.create({
    data,
    select: billingSelect,
  });

  return {
    ...billing,
    hourly_rate: Number(billing.hourly_rate),
    total_amount: Number(billing.total_amount),
  };
};