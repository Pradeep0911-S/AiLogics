
import { prisma } from "../database/prisma.client";

type ParticipantState = {
  participantId: string;
  participantName: string;
  lastTimestamp: number;
  lastPacketAt: number;
  speakingTimeMs: number;
  pendingMs: number;
  isSpeaking: boolean;
  micActive: boolean;
};

const participants = new Map<string, ParticipantState>();

const DEFAULT_PACKET_DURATION_MS = 20;
const MAX_PACKET_GAP_MS = 100;
const MIC_INACTIVE_TIMEOUT_MS = 1000;

let meetingUuid: string | null = null;
let meetingDbId: string | null = null;
let flushTimer: ReturnType<typeof setInterval> | null = null;
let micTimer: ReturnType<typeof setInterval> | null = null;

export const startSpeakingTracking = async (
  uuid: string
): Promise<void> => {
  meetingUuid = uuid;

  const meeting = await prisma.meeting.upsert({
    where: { meetingUuid: uuid },
    update: {},
    create: {
      meetingUuid: uuid,
      startedAt: new Date(),
    },
  });

  meetingDbId = meeting.id;

  flushTimer = setInterval(() => {
    void flushSpeakingDurations();
  }, 5000);

  micTimer = setInterval(checkMicActivity, 500);
};

export const processParticipantAudio = async (
  participantId: string,
  participantName: string,
  timestamp: number,
  speechDetected: boolean
): Promise<void> => {
  if (!meetingDbId) {
    return;
  }

  const key = participantId;
  const now = Date.now();

  let state = participants.get(key);

  if (!state) {
    state = {
      participantId,
      participantName,
      lastTimestamp: timestamp,
      lastPacketAt: now,
      speakingTimeMs: 0,
      pendingMs: 0,
      isSpeaking: false,
      micActive: true,
    };

    participants.set(key, state);

    console.log(
      `Participant audio active: ${participantName} (${participantId})`
    );

    return;
  }

  if (timestamp <= state.lastTimestamp) {
    return;
  }

  const packetGap = timestamp - state.lastTimestamp;

  const duration =
    packetGap > 0 && packetGap <= MAX_PACKET_GAP_MS
      ? packetGap
      : DEFAULT_PACKET_DURATION_MS;

  state.lastTimestamp = timestamp;
  state.lastPacketAt = now;
  state.participantName = participantName;

  if (!state.micActive) {
    console.log(`Participant audio active: ${participantName}`);
    state.micActive = true;
  }

  if (speechDetected) {
    state.speakingTimeMs += duration;
    state.pendingMs += duration;

    if (!state.isSpeaking) {
      state.isSpeaking = true;
      console.log(`Speaking started: ${participantName}`);
    }
  } else if (state.isSpeaking) {
    state.isSpeaking = false;
    console.log(`Speaking stopped: ${participantName}`);
  }
};

const checkMicActivity = (): void => {
  const now = Date.now();

  for (const state of participants.values()) {
    if (
      state.micActive &&
      now - state.lastPacketAt > MIC_INACTIVE_TIMEOUT_MS
    ) {
      state.micActive = false;
      state.isSpeaking = false;

      console.log(
        `Participant audio inactive (inferred): ${state.participantName}`
      );
    }
  }
};

export const flushSpeakingDurations = async (): Promise<void> => {
  if (!meetingDbId) {
    return;
  }

  for (const state of participants.values()) {
    const duration = state.pendingMs;

    if (duration <= 0) {
      continue;
    }

    state.pendingMs = 0;

    try {
      await prisma.meetingParticipant.upsert({
        where: {
          meetingId_participantId: {
            meetingId: meetingDbId,
            participantId: state.participantId,
          },
        },
        update: {
          speakingTimeMs: {
            increment: BigInt(duration),
          },
          participantName: state.participantName,
        },
        create: {
          meetingId: meetingDbId,
          participantId: state.participantId,
          participantName: state.participantName,
          speakingTimeMs: BigInt(duration),
        },
      });
    } catch (error) {
      // Restore the pending duration if persistence fails.
      state.pendingMs += duration;

      console.error(
        "Failed to save participant speaking duration:",
        error
      );
    }
  }
};

export const stopSpeakingTracking = async (): Promise<void> => {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }

  if (micTimer) {
    clearInterval(micTimer);
    micTimer = null;
  }

  await flushSpeakingDurations();

  if (meetingUuid) {
    await prisma.meeting.update({
      where: { meetingUuid },
      data: {
        endedAt: new Date(),
      },
    });
  }

  participants.clear();
  meetingUuid = null;
  meetingDbId = null;
};
