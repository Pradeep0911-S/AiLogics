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
      actual_ended_at: true,
      interpreter: {
        select: {
          hourly_rate: true,
          deleted_at: true,
        },
      },
    },
  });

  if (!meeting) return null;

  return {
    id: meeting.id,
    interpreter_id: meeting.interpreter_id,
    status: meeting.status,
    actual_ended_at: meeting.actual_ended_at,
    interpreter:
      meeting.interpreter && !meeting.interpreter.deleted_at
        ? { hourly_rate: Number(meeting.interpreter.hourly_rate) }
        : null,
  };
};

export const closeOpenAttendanceSessions = async (
  meetingId: string,
  interpreterId: string,
  endedAt: Date
): Promise<void> => {
  const sessions = await prisma.attendance.findMany({
    where: {
      meeting_id: meetingId,
      interpreter_id: interpreterId,
      left_at: null,
      deleted_at: null,
      joined_at: { lte: endedAt },
    },
    select: {
      id: true,
      joined_at: true,
    },
  });

  for (const session of sessions) {
    const durationSeconds = Math.max(
      0,
      Math.floor(
        (endedAt.getTime() - session.joined_at.getTime()) / 1000
      )
    );

    await prisma.attendance.updateMany({
      where: {
        id: session.id,
        left_at: null,
        deleted_at: null,
      },
      data: {
        left_at: endedAt,
        duration_seconds: durationSeconds,
      },
    });
  }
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
    _sum: {
      duration_seconds: true,
    },
  });

  return result._sum.duration_seconds ?? 0;
};

export const findExistingBilling = async (
  meetingId: string
): Promise<ExistingBillingLookup | null> => {
  return prisma.billing.findFirst({
    where: {
      meeting_id: meetingId,
      deleted_at: null,
    },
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