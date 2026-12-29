import type { RequestHandler } from "express";
import { ENV } from "../config/env.config";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { verifyZoomWebhookSignature } from "../helpers/zoom.helper";

export const verifyZoomSignature: RequestHandler = (
  req,
  res,
  next
): void => {
  if (!ENV.ZOOM_WEBHOOK_SECRET_TOKEN) {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Zoom webhook configuration is missing",
    });
    return;
  }

  // Zoom URL validation challenge is handled separately.
  if (typeof req.body === "object" &&
    req.body !== null &&
    req.body.event === "endpoint.url_validation"
  ) {
    next();
    return;
  }

  if (!verifyZoomWebhookSignature(req)) {
    res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: "Invalid Zoom webhook signature",
    });
    return;
  }

  next();
};