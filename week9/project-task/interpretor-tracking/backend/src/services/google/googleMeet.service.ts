import { createHash } from "node:crypto";

import { prisma } from "../../database/prisma.client";
import { getGoogleOAuthClient } from "./googleOAuth.service";
import * as interpreterNameService from "../interpreterName.service";

import { ENV } from "../../config/env.config";

const MEET_API = "https://meet.googleapis.com/v2";
const EVENTS_API = "https://workspaceevents.googleapis.com/v1";

const GOOGLE_MEET_EVENTS = [
  "google.workspace.meet.conference.v2.started",
  "google.workspace.meet.conference.v2.ended",
  "google.workspace.meet.participant.v2.joined",
  "google.workspace.meet.participant.v2.left",
];

interface GoogleApiResponse {
  [key: string]: unknown;
}

interface GoogleParticipant {
  name: string;

  signedinUser?: {
    user?: string;
    displayName?: string;
  };

  anonymousUser?: {
    displayName?: string;
  };

  phoneUser?: {
    displayName?: string;
  };
}
interface GoogleParticipantSession {
  name: string;
  startTime?: string;
  endTime?: string;
}

interface GoogleConferenceRecord {
  name: string;
  space?: string;
  startTime?: string;
  endTime?: string;
}

const waitForGoogleOperation = async (
  operationName: string
): Promise<GoogleApiResponse> => {
  for (let attempt = 0; attempt < 30; attempt++) {
    const operation = await googleApiRequest<
      GoogleApiResponse & {
        done?: boolean;
        error?: { message?: string };
        response?: GoogleApiResponse;
      }
    >(`${EVENTS_API}/${operationName}`);

    if (operation.done) {
      if (operation.error) {
        throw new Error(
          operation.error.message ?? "Google operation failed"
        );
      }

      return operation.response ?? {};
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error("Google operation timed out");
};

const getAccessToken = async (): Promise<string> => {
  const oauthClient = getGoogleOAuthClient();

  const response = await oauthClient.getAccessToken();

  if (!response.token) {
    throw new Error("Unable to obtain Google access token");
  }

  return response.token;
};

const googleApiRequest = async <T extends GoogleApiResponse>(
  url: string,
  method = "GET",
  body?: object
): Promise<T> => {
  const accessToken = await getAccessToken();

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(
      `Google API error (${response.status}): ${responseText}`
    );
  }

  return responseText
    ? (JSON.parse(responseText) as T)
    : ({} as T);
};

const parseDate = (value?: string): Date | null => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const createSessionKey = (sessionName: string): string => {
  return (
    "GOOGLE_MEET:" +
    createHash("sha256")
      .update(sessionName)
      .digest("hex")
  );
};

// --------------------------------------------------
// 1. Find Google user IDs from previous conferences
// --------------------------------------------------

export const getGoogleMeetUserCandidates = async () => {
  const candidates = new Map<
    string,
    { userId: string; displayName: string | null }
  >();

  let pageToken: string | undefined;

  do {
    const query = new URLSearchParams({
      pageSize: "100",
    });

    if (pageToken) {
      query.set("pageToken", pageToken);
    }

    const result = await googleApiRequest<
      GoogleApiResponse & {
        conferenceRecords?: GoogleConferenceRecord[];
        nextPageToken?: string;
      }
    >(`${MEET_API}/conferenceRecords?${query.toString()}`);

    for (const conference of result.conferenceRecords ?? []) {
      let participantPageToken: string | undefined;

      do {
        const participantQuery = new URLSearchParams({
          pageSize: "100",
        });

        if (participantPageToken) {
          participantQuery.set("pageToken", participantPageToken);
        }

        const participantsResult = await googleApiRequest<
          GoogleApiResponse & {
            participants?: GoogleParticipant[];
            nextPageToken?: string;
          }
        >(
          `${MEET_API}/${conference.name}/participants?${participantQuery}`
        );

        for (const participant of participantsResult.participants ?? []) {
          const signedInUser = participant.signedinUser;

          if (signedInUser?.user) {
            candidates.set(signedInUser.user, {
              userId: signedInUser.user,
              displayName: signedInUser.displayName ?? null,
            });
          }
        }

        participantPageToken = participantsResult.nextPageToken;
      } while (participantPageToken);
    }

    pageToken = result.nextPageToken;
  } while (pageToken);

  return Array.from(candidates.values());
};

// --------------------------------------------------
// 2. Subscribe to all meetings owned by your account
// --------------------------------------------------

export const createGoogleMeetUserSubscription = async (
  userId: string
) => {
  if (!userId.startsWith("users/")) {
    throw new Error("Invalid Google user ID");
  }

  const operation = await googleApiRequest<
    GoogleApiResponse & { name?: string }
  >(`${EVENTS_API}/subscriptions`, "POST", {
    targetResource: `//cloudidentity.googleapis.com/${userId}`,
    eventTypes: GOOGLE_MEET_EVENTS,
    notificationEndpoint: {
      pubsubTopic: ENV.GOOGLE_PUBSUB_TOPIC,
    },
  });

  if (!operation.name) {
    throw new Error("Google did not return an operation name");
  }

  return waitForGoogleOperation(operation.name);
};

// --------------------------------------------------
// 3. List every participant and every session
// --------------------------------------------------

const getParticipants = async (
  conferenceRecordName: string
): Promise<GoogleParticipant[]> => {
  const participants: GoogleParticipant[] = [];

  let pageToken: string | undefined;

  do {
    const query = new URLSearchParams({
      pageSize: "100",
    });

    if (pageToken) {
      query.set("pageToken", pageToken);
    }

    const result = await googleApiRequest<
      GoogleApiResponse & {
        participants?: GoogleParticipant[];
        nextPageToken?: string;
      }
    >(
      `${MEET_API}/${conferenceRecordName}/participants?${query}`
    );

    participants.push(...(result.participants ?? []));

    pageToken = result.nextPageToken;
  } while (pageToken);

  return participants;
};

const getParticipantSessions = async (
  participantName: string
): Promise<GoogleParticipantSession[]> => {
  const sessions: GoogleParticipantSession[] = [];

  let pageToken: string | undefined;

  do {
    const query = new URLSearchParams({
      pageSize: "250",
    });

    if (pageToken) {
      query.set("pageToken", pageToken);
    }

    const result = await googleApiRequest<
      GoogleApiResponse & {
        participantSessions?: GoogleParticipantSession[];
        nextPageToken?: string;
      }
    >(
      `${MEET_API}/${participantName}/participantSessions?${query}`
    );

    sessions.push(...(result.participantSessions ?? []));

    pageToken = result.nextPageToken;
  } while (pageToken);

  return sessions;
};

// --------------------------------------------------
// 4. Save one participant session
// --------------------------------------------------

const saveParticipantSession = async (
  meetingId: string,
  conferenceEndedAt: Date | null,
  participant: GoogleParticipant,
  session: GoogleParticipantSession
): Promise<void> => {
  const joinedAt = parseDate(session.startTime);

  if (!joinedAt) {
    console.warn("Google Meet session has no valid start time:", session.name);
    return;
  }

  const leftAt =
    parseDate(session.endTime) ?? conferenceEndedAt;

  const durationSeconds = leftAt
    ? Math.max(
        0,
        Math.floor(
          (leftAt.getTime() - joinedAt.getTime()) / 1000
        )
      )
    : null;

    const signedInUser = participant.signedinUser;

    const displayName =
        signedInUser?.displayName ??
        participant.anonymousUser?.displayName ??
        participant.phoneUser?.displayName ??
        null;

  // Google Meet does not guarantee that participant email is available.
  const interpreterId =
    await interpreterNameService.findInterpreterByName(
      displayName ?? undefined
    );

  const joinEventKey = createSessionKey(session.name);

  await prisma.meetingParticipant.upsert({
    where: {
      join_event_key: joinEventKey,
    },
    create: {
      meeting_id: meetingId,
      interpreter_id: interpreterId,
      join_event_key: joinEventKey,
      participant_uuid: session.name,
      provider_user_id: signedInUser?.user ?? null,
      participant_user_id: participant.name,
      display_name: displayName,
      email: null,
      phone_number: null,
      joined_at: joinedAt,
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
    update: {
      interpreter_id: interpreterId,
      display_name: displayName,
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
  });

  if (!interpreterId) {
    return;
  }

  // Keep the existing one-interpreter-per-meeting behavior.
  await prisma.meeting.updateMany({
    where: {
      id: meetingId,
      interpreter_id: null,
    },
    data: {
      interpreter_id: interpreterId,
    },
  });

  const attendanceKey = joinEventKey;

  await prisma.attendance.upsert({
    where: {
      join_event_key: attendanceKey,
    },
    create: {
      join_event_key: attendanceKey,
      meeting_id: meetingId,
      interpreter_id: interpreterId,
      participant_uuid: session.name,
      joined_at: joinedAt,
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
    update: {
      left_at: leftAt,
      duration_seconds: durationSeconds,
    },
  });
};

// --------------------------------------------------
// 5. Synchronize a complete conference
// --------------------------------------------------

export const syncGoogleConferenceRecord = async (
  conferenceRecordName: string
): Promise<void> => {
  const conference = await googleApiRequest<
    GoogleConferenceRecord & GoogleApiResponse
  >(`${MEET_API}/${conferenceRecordName}`);

  const startedAt =
    parseDate(conference.startTime) ?? new Date();

  const endedAt = parseDate(conference.endTime);

  const meeting = await prisma.meeting.upsert({
    where: {
      platform_meeting_uuid: conference.name,
    },
    create: {
      platform: "GOOGLE_MEET",
      platform_meeting_id:
        conference.space ?? conference.name,
      platform_meeting_uuid: conference.name,
      topic: null,
      scheduled_start: null,
      scheduled_end: null,
      actual_started_at: startedAt,
      actual_ended_at: endedAt,
      status: endedAt ? "ENDED" : "STARTED",
    },
    update: {
      actual_started_at: startedAt,
      actual_ended_at: endedAt,
      status: endedAt ? "ENDED" : "STARTED",
    },
    select: {
      id: true,
    },
  });

  const participants = await getParticipants(conference.name);

  for (const participant of participants) {
    const sessions = await getParticipantSessions(
      participant.name
    );

    for (const session of sessions) {
      await saveParticipantSession(
        meeting.id,
        endedAt,
        participant,
        session
      );
    }
  }

  console.info(
    "Google Meet conference synchronized:",
    conference.name,
    "Participants:",
    participants.length
  );
};

// --------------------------------------------------
// 6. Process a Google Meet event
// --------------------------------------------------

export const handleGoogleMeetEvent = async (
  eventType: string,
  data: Record<string, unknown>
): Promise<void> => {
  const conferenceRecord = data.conferenceRecord as
    | { name?: string }
    | undefined;

  const participantSession = data.participantSession as
    | { name?: string }
    | undefined;

  let conferenceRecordName = conferenceRecord?.name;

  if (!conferenceRecordName && participantSession?.name) {
    conferenceRecordName = participantSession.name.split(
      "/participants/"
    )[0];
  }

  if (!conferenceRecordName) {
    console.warn(
      "Google Meet event has no conference record name:",
      eventType
    );
    return;
  }

  const supportedEvent = GOOGLE_MEET_EVENTS.includes(eventType);

  if (!supportedEvent) {
    console.info("Ignoring Google event:", eventType);
    return;
  }

  await syncGoogleConferenceRecord(conferenceRecordName);
};

export const renewGoogleMeetSubscription = async (
  subscriptionName: string
) => {
  if (!subscriptionName.startsWith("subscriptions/")) {
    throw new Error("Invalid Google subscription name");
  }

  const operation = await googleApiRequest<
    GoogleApiResponse & { name?: string }
  >(
    `${EVENTS_API}/${subscriptionName}?updateMask=ttl`,
    "PATCH",
    {
      ttl: "0s",
    }
  );

  if (!operation.name) {
    throw new Error("Google did not return a renewal operation");
  }

  return waitForGoogleOperation(operation.name);
};