-- AlterTable
ALTER TABLE "tl_meetings" ADD COLUMN     "actual_ended_at" TIMESTAMPTZ(6),
ADD COLUMN     "actual_started_at" TIMESTAMPTZ(6);
