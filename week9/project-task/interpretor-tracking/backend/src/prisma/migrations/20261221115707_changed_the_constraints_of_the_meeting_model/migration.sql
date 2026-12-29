-- AlterTable
ALTER TABLE "tl_meetings" ALTER COLUMN "scheduled_start" DROP NOT NULL,
ALTER COLUMN "scheduled_end" DROP NOT NULL;
