import type {
  BillingStatus,
  MeetingStatus,
} from "../database/prisma-client/enums";

// Public response shape: only what the API should expose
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

// Used by the service to validate the meeting before billing
export interface BillingMeetingLookup {
  id: string;
  interpreter_id: string | null;
  status: MeetingStatus;
  interpreter: { hourly_rate: number } | null;
}

// Used by the duplicate-billing check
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