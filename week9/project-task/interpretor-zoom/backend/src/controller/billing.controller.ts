import type { RequestHandler } from "express";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { AppError } from "../handler/errorHandler";
import { generateBilling } from "../services/billing.service";
import { meetingIdParamsSchema } from "../validators/billing.validator";

export const BillingController = {
  generateBilling: (async (req, res): Promise<void> => {
    const parsedParams = meetingIdParamsSchema.safeParse(req.params);

    if (!parsedParams.success) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: "Invalid meeting ID",
        errors: parsedParams.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    try {
      const billing = await generateBilling(parsedParams.data.meetingId);

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        message: "Billing generated successfully",
        data: billing,
      });
    } catch (error) {
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }

      throw error;
    }
  }) satisfies RequestHandler,
};