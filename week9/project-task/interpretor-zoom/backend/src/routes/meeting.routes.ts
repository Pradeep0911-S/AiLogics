import { Router } from "express";
import { MeetingController } from "../controller/meeting.controller";

const meetingRoutes = Router();

meetingRoutes.get("/meetings/:meetingId/participants",MeetingController.getParticipants);

export default meetingRoutes;