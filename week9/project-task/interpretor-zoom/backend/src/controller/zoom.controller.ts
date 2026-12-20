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
    const secret = ENV.ZOOM_WEBHOOK_SECRET_TOKEN;

    if (!secret) {
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: "Zoom webhook configuration is missing",
      });
      return;
    }

    const body = req.body as ZoomWebhookBody;

    if (!verifyZoomWebhookSignature(req)) {
      res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: "Invalid Zoom webhook signature",
      });
      return;
    }

    if (body.event === "endpoint.url_validation") {
      const plainToken = body.payload?.plainToken;

      if (typeof plainToken !== "string" || !plainToken) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          message: "Invalid validation token",
        });
        return;
      }

      const encryptedToken = generateZoomValidationToken(plainToken);

      res.status(HTTP_STATUS.OK).json({
        plainToken,
        encryptedToken,
      });
      return;
    }

    if (typeof body.event !== "string") {
      res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: "Invalid Zoom webhook event",
      });
      return;
    }

    try {
      await handleZoomWebhookEvent(body as ZoomWebhookBody);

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