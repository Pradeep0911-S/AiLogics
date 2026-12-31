import type {
  TeamsNotification,
} from "../../validators/teams/teams.validators";
import { teamsGraphRequest } from "./teamsGraph.service";

interface TeamsCalendarEvent {
  id: string;
  subject?: string;
  start?: {
    dateTime: string;
    timeZone: string;
  };
  end?: {
    dateTime: string;
    timeZone: string;
  };
  isOnlineMeeting?: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: {
    joinUrl?: string;
  };
  organizer?: {
    emailAddress?: {
      name?: string;
      address?: string;
    };
  };
}

const handleCalendarNotification = async (
  notification: TeamsNotification
): Promise<void> => {
  console.info("Teams calendar notification received:", {
    changeType: notification.changeType,
    resource: notification.resource,
  });

  if (notification.changeType === "deleted") {
    console.info(
      "Teams calendar event was deleted:",
      notification.resourceData?.id
    );
    return;
  }

  const resource = notification.resource.replace(/^\/+/, "");

  const event = await teamsGraphRequest<TeamsCalendarEvent>(
    `/${resource}`
  );

  console.info("Teams calendar event details:", {
    id: event.id,
    subject: event.subject,
    isOnlineMeeting: event.isOnlineMeeting,
    onlineMeetingProvider: event.onlineMeetingProvider,
    joinUrl: event.onlineMeeting?.joinUrl,
    organizer: event.organizer?.emailAddress?.address,
    start: event.start?.dateTime,
    end: event.end?.dateTime,
  });

  if (
    !event.isOnlineMeeting ||
    !event.onlineMeeting?.joinUrl
  ) {
    console.info("Calendar event is not a Teams online meeting.");
    return;
  }

  console.info("Teams online meeting detected:", event.id);

  // Next step: save the meeting and prepare its call-event subscription.
};

const handleMeetingCallNotification = async (
  notification: TeamsNotification
): Promise<void> => {
  console.info("Teams meeting call notification received:", {
    changeType: notification.changeType,
    resource: notification.resource,
    subscriptionId: notification.subscriptionId,
  });

  if (notification.encryptedContent) {
    console.info(
      "Encrypted Teams meeting event received."
    );

    // Certificate-based decryption will be added next.
    return;
  }

  console.warn(
    "Teams meeting notification does not contain encrypted event data."
  );
};

export const handleTeamsWebhookNotifications = async (
  notifications: TeamsNotification[]
): Promise<void> => {
  for (const notification of notifications) {
    const resource = notification.resource.toLowerCase();

    if (resource.includes("/meetingcallevents")) {
      await handleMeetingCallNotification(notification);
      continue;
    }

    if (resource.includes("/events")) {
      await handleCalendarNotification(notification);
      continue;
    }

    console.warn(
      "Unknown Microsoft Graph notification resource:",
      notification.resource
    );
  }
};