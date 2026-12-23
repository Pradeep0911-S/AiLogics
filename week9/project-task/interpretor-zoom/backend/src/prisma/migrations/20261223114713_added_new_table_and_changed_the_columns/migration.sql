/*
  Warnings:

  - You are about to drop the column `zoom_meeting_id` on the `tl_meetings` table. All the data in the column will be lost.
  - You are about to drop the column `zoom_meeting_uuid` on the `tl_meetings` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[platform_meeting_uuid]` on the table `tl_meetings` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `platform_meeting_id` to the `tl_meetings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `platform_meeting_uuid` to the `tl_meetings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "MeetingPlatform" AS ENUM ('WEBEX', 'TEAMS', 'ZOOM', 'GOOGLE_MEET', 'OTHER');

-- DropIndex
DROP INDEX "tl_meetings_zoom_meeting_uuid_key";

-- AlterTable
ALTER TABLE "tl_meetings" DROP COLUMN "zoom_meeting_id",
DROP COLUMN "zoom_meeting_uuid",
ADD COLUMN     "platform" "MeetingPlatform" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "platform_meeting_id" VARCHAR(100) NOT NULL,
ADD COLUMN     "platform_meeting_uuid" VARCHAR(255) NOT NULL;

-- CreateTable
CREATE TABLE "tl_meeting_participants" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "interpreter_id" UUID,
    "join_event_key" VARCHAR(500) NOT NULL,
    "participant_uuid" VARCHAR(255),
    "provider_user_id" VARCHAR(255),
    "participant_user_id" VARCHAR(255),
    "display_name" VARCHAR(255),
    "email" VARCHAR(255),
    "phone_number" VARCHAR(50),
    "joined_at" TIMESTAMPTZ(6) NOT NULL,
    "left_at" TIMESTAMPTZ(6),
    "duration_seconds" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tl_meeting_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tl_meeting_participants_join_event_key_key" ON "tl_meeting_participants"("join_event_key");

-- CreateIndex
CREATE UNIQUE INDEX "tl_meetings_platform_meeting_uuid_key" ON "tl_meetings"("platform_meeting_uuid");

-- AddForeignKey
ALTER TABLE "tl_meeting_participants" ADD CONSTRAINT "tl_meeting_participants_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "tl_meetings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tl_meeting_participants" ADD CONSTRAINT "tl_meeting_participants_interpreter_id_fkey" FOREIGN KEY ("interpreter_id") REFERENCES "tl_interpreter_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
