import type { RequestHandler } from "express";
import { HTTP_STATUS } from "../../constants/httpStatus.constant";
import { validateBody } from "../../helper/controller.helper";
import { meetingIdParamsSchema } from "../../validators/meeting.validator";
import { getWebexAttendanceReport } from "../../services/webex/webexAttendance.service";

export const WebexAttendanceController = {
  getReport: (async (req, res, next): Promise<void> => {
    try {
      const { meetingId } = validateBody(
        meetingIdParamsSchema,
        req.params
      );

      const result =
        await getWebexAttendanceReport(meetingId);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Webex attendance report retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }) satisfies RequestHandler,
};