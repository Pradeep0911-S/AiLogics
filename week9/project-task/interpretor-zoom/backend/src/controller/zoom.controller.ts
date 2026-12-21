
import type { RequestHandler } from "express";
import { ENV } from "../config/env.config";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import {
  verifyZoomWebhookSignature,
  generateZoomValidationToken,
} from "../helper/zoom.helper";
import { handleZoomWebhookEvent } from "../services/zoom.service";
import type { ZoomWebhookBody } from "../types/zoom.type";

export class ZoomController {
  public static readonly handleWebhook: RequestHandler = async (req, res): Promise<void> => {
    const body = req.body as ZoomWebhookBody;

    if (!ENV.ZOOM_WEBHOOK_SECRET_TOKEN) {
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Zoom webhook configuration is missing",
      });
      return;
    }

    // Handle Zoom's endpoint URL validation challenge first.
    if (body.event === "endpoint.url_validation") {
      const { plainToken } = body.payload;

      if (!plainToken) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          message: "Invalid validation token",
        });
        return;
      }

      res.status(HTTP_STATUS.OK).json({
        plainToken,
        encryptedToken: generateZoomValidationToken(plainToken),
      });
      return;
    }

    // Verify signatures for normal webhook events.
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
