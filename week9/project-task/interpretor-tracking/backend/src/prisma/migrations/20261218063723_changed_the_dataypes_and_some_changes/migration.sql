/*
  Warnings:

  - The `created_by` column on the `tl_attendance` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `updated_by` column on the `tl_attendance` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `created_by` column on the `tl_billing` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `updated_by` column on the `tl_billing` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to alter the column `name` on the `tl_interpreter_users` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(150)`.
  - You are about to alter the column `email` on the `tl_interpreter_users` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(255)`.
  - The `created_by` column on the `tl_interpreter_users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `updated_by` column on the `tl_interpreter_users` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to alter the column `zoom_meeting_id` on the `tl_meetings` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(50)`.
  - You are about to alter the column `zoom_meeting_uuid` on the `tl_meetings` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(255)`.
  - You are about to alter the column `topic` on the `tl_meetings` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(500)`.
  - The `created_by` column on the `tl_meetings` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `updated_by` column on the `tl_meetings` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "tl_attendance" DROP COLUMN "created_by",
ADD COLUMN     "created_by" UUID,
DROP COLUMN "updated_by",
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "tl_billing" DROP COLUMN "created_by",
ADD COLUMN     "created_by" UUID,
DROP COLUMN "updated_by",
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "tl_interpreter_users" ALTER COLUMN "name" SET DATA TYPE VARCHAR(150),
ALTER COLUMN "email" SET DATA TYPE VARCHAR(255),
DROP COLUMN "created_by",
ADD COLUMN     "created_by" UUID,
DROP COLUMN "updated_by",
ADD COLUMN     "updated_by" UUID;

-- AlterTable
ALTER TABLE "tl_meetings" ALTER COLUMN "zoom_meeting_id" SET DATA TYPE VARCHAR(50),
ALTER COLUMN "zoom_meeting_uuid" SET DATA TYPE VARCHAR(255),
ALTER COLUMN "topic" SET DATA TYPE VARCHAR(500),
DROP COLUMN "created_by",
ADD COLUMN     "created_by" UUID,
DROP COLUMN "updated_by",
ADD COLUMN     "updated_by" UUID;
