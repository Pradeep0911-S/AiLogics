
import { prisma } from "../../database/prisma.client";

const seed = async (): Promise<void> => {
  const interpreterEmail = "interpreter@example.com";
  const zoomMeetingUuid = "test-zoom-meeting-uuid-2026";

  // Create or update the test interpreter
  const interpreter = await prisma.interpreter.upsert({
    where: {
      email: interpreterEmail,
    },
    update: {
      name: "Test Interpreter",
      deleted_at: null,
    },
    create: {
      name: "Test Interpreter",
      email: interpreterEmail,
    },
  });

  // Create or update the test meeting
  const now = new Date();

  const meeting = await prisma.meeting.upsert({
    where: {
      zoom_meeting_uuid: zoomMeetingUuid,
    },
    update: {
      interpreter_id: interpreter.id,
      deleted_at: null,
    },
    create: {
      interpreter_id: interpreter.id,
      zoom_meeting_id: "12345678901",
      zoom_meeting_uuid: zoomMeetingUuid,
      topic: "Test Interpreter Meeting",
      scheduled_start: now,
      scheduled_end: new Date(now.getTime() + 60 * 60 * 1000),
      status: "SCHEDULED",
    },
  });

  console.log("Seeding completed successfully!");
  console.log("Interpreter:", {
    id: interpreter.id,
    email: interpreter.email,
  });
  console.log("Meeting:", {
    id: meeting.id,
    zoom_meeting_uuid: meeting.zoom_meeting_uuid,
  });
};

seed()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
