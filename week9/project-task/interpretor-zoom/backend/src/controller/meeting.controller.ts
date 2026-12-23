import type { RequestHandler } from "express";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { validateBody } from "../helper/controller.helper";
import { getMeetingParticipants } from "../services/meeting.service";
import { meetingIdParamsSchema } from "../validators/meeting.validator";

export const MeetingController = {
  getParticipants: (async (req, res, next): Promise<void> => {
    try {
      const { meetingId } = validateBody(
        meetingIdParamsSchema,
        req.params
      );

      const result = await getMeetingParticipants(meetingId);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Meeting participants retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }) satisfies RequestHandler,
};