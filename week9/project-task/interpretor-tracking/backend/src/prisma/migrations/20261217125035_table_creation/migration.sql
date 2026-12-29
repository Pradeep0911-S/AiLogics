-- CreateEnum
CREATE TYPE "BillingStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'REJECTED');

-- CreateEnum
CREATE TYPE "MeetingStatus" AS ENUM ('SCHEDULED', 'STARTED', 'ENDED', 'CANCELLED');

-- CreateTable
CREATE TABLE "tl_attendance" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "interpreter_id" UUID NOT NULL,
    "joined_at" TIMESTAMPTZ(6) NOT NULL,
    "left_at" TIMESTAMPTZ(6),
    "duration_seconds" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tl_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tl_billing" (
    "id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "interpreter_id" UUID NOT NULL,
    "total_connected_seconds" INTEGER NOT NULL DEFAULT 0,
    "payable_seconds" INTEGER NOT NULL DEFAULT 0,
    "hourly_rate" DECIMAL(12,2) NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "BillingStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tl_billing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tl_interpreter_users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tl_interpreter_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tl_meetings" (
    "id" UUID NOT NULL,
    "interpreter_id" UUID NOT NULL,
    "zoom_meeting_id" TEXT NOT NULL,
    "zoom_meeting_uuid" TEXT NOT NULL,
    "topic" TEXT,
    "scheduled_start" TIMESTAMPTZ(6) NOT NULL,
    "scheduled_end" TIMESTAMPTZ(6) NOT NULL,
    "status" "MeetingStatus" NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "tl_meetings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tl_billing_meeting_id_key" ON "tl_billing"("meeting_id");

-- CreateIndex
CREATE UNIQUE INDEX "tl_interpreter_users_email_key" ON "tl_interpreter_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "tl_meetings_zoom_meeting_uuid_key" ON "tl_meetings"("zoom_meeting_uuid");

-- AddForeignKey
ALTER TABLE "tl_attendance" ADD CONSTRAINT "tl_attendance_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "tl_meetings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tl_attendance" ADD CONSTRAINT "tl_attendance_interpreter_id_fkey" FOREIGN KEY ("interpreter_id") REFERENCES "tl_interpreter_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tl_billing" ADD CONSTRAINT "tl_billing_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "tl_meetings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tl_billing" ADD CONSTRAINT "tl_billing_interpreter_id_fkey" FOREIGN KEY ("interpreter_id") REFERENCES "tl_interpreter_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tl_meetings" ADD CONSTRAINT "tl_meetings_interpreter_id_fkey" FOREIGN KEY ("interpreter_id") REFERENCES "tl_interpreter_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
