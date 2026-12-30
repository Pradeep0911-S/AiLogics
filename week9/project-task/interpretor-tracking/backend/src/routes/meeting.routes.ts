import { Router } from "express";
import { MeetingController } from "../controller/meeting.controller";
import { WebexAttendanceController } from "../controller/webex/webexAttendance.controller";

const meetingRoutes = Router();

meetingRoutes.get("/meetings/:meetingId/participants",MeetingController.getParticipants);

meetingRoutes.get("/meetings/:meetingId/webex-attendance",WebexAttendanceController.getReport);

export default meetingRoutes;