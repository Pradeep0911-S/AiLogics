-- DropForeignKey
ALTER TABLE "tl_meetings" DROP CONSTRAINT "tl_meetings_interpreter_id_fkey";

-- AlterTable
ALTER TABLE "tl_meetings" ALTER COLUMN "interpreter_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "tl_meetings" ADD CONSTRAINT "tl_meetings_interpreter_id_fkey" FOREIGN KEY ("interpreter_id") REFERENCES "tl_interpreter_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
