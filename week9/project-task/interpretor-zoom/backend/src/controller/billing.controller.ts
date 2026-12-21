import type { Request, Response, NextFunction } from "express";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { generateBilling } from "../services/billing.service";
import { AppError } from "../handler/errorHandler";

export const BillingController = {
  generateBilling: async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const meetingId = req.params.meetingId;

    if (typeof meetingId !== "string") {
    throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid meeting ID"
    );
    }

    const billing = await generateBilling(meetingId);

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        message: "Billing generated successfully",
        data: billing,
      });
    } catch (error) {
      next(error);
    }
  },
};