import type { RequestHandler } from "express";
import { ENV } from "../config/env.config";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import {
  verifyZoomWebhookSignature,
  generateZoomValidationToken,
} from "../helper/zoom.helper";
import { handleZoomWebhookEvent } from "../services/zoom.service";
import { zoomWebhookSchema } from "../validators/zoom.validators";
import type { ZoomWebhookBody } from "../types/zoom.type";

export class ZoomController {
  public static readonly handleWebhook: RequestHandler = async (
    req,
    res
  ): Promise<void> => {
    const parsed = zoomWebhookSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: "Invalid Zoom webhook payload",
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    const body = parsed.data as ZoomWebhookBody;

    // Zoom's URL validation challenge is not signed like normal events.
    if (body.event === "endpoint.url_validation") {
      if (!ENV.ZOOM_WEBHOOK_SECRET_TOKEN) {
        res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
          success: false,
          message: "Zoom webhook configuration is missing",
        });
        return;
      }

      const { plainToken } = body.payload;

      res.status(HTTP_STATUS.OK).json({
        plainToken,
        encryptedToken: generateZoomValidationToken(plainToken),
      });

      return;
    }

    if (!ENV.ZOOM_WEBHOOK_SECRET_TOKEN) {
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Zoom webhook configuration is missing",
      });
      return;
    }

    if (!verifyZoomWebhookSignature(req)) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: "Invalid Zoom webhook signature",
      });
      return;
    }

    try {
      await handleZoomWebhookEvent(body);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Webhook processed successfully",
      });
    } catch (error) {
      console.error("Zoom webhook processing failed:", error);

      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Failed to process Zoom webhook",
      });
    }
  };
}