import type {
  BillingStatus,
  MeetingStatus,
} from "../database/prisma-client/enums";

export interface BillingResponse {
  id: string;
  meeting_id: string;
  interpreter_id: string;
  total_connected_seconds: number;
  payable_seconds: number;
  hourly_rate: number;
  total_amount: number;
  status: BillingStatus;
  created_at: Date;
}

export interface BillingMeetingLookup {
  id: string;
  interpreter_id: string | null;
  status: MeetingStatus;
  actual_ended_at: Date | null;
  interpreter: { hourly_rate: number } | null;
}

export interface ExistingBillingLookup {
  id: string;
}

export interface CreateBillingInput {
  meeting_id: string;
  interpreter_id: string;
  total_connected_seconds: number;
  payable_seconds: number;
  hourly_rate: number;
  total_amount: number;
}