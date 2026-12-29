/*
  Warnings:

  - A unique constraint covering the columns `[join_event_key]` on the table `tl_attendance` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "tl_attendance" ADD COLUMN     "join_event_key" VARCHAR(255),
ADD COLUMN     "participant_uuid" VARCHAR(255);

-- CreateIndex
CREATE UNIQUE INDEX "tl_attendance_join_event_key_key" ON "tl_attendance"("join_event_key");
