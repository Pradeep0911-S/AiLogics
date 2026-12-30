import type { RequestHandler } from "express";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import {
  generateZoomValidationToken,
} from "../helper/zoom.helper";
import { validateBody } from "../helper/controller.helper";
import { handleZoomWebhookEvent } from "../services/zoom.service";
import { zoomWebhookSchema } from "../validators/zoom/zoom.validators";
import type { ZoomWebhookBody } from "../types/zoom.type";

export class ZoomController {
  public static readonly handleWebhook: RequestHandler = async (req,res,next): Promise<void> => {
    try {
      const body = validateBody(
        zoomWebhookSchema,
        req.body
      ) as ZoomWebhookBody;

      if (body.event === "endpoint.url_validation") {
        const { plainToken } = body.payload;

        res.status(HTTP_STATUS.OK).json({
          plainToken,
          encryptedToken: generateZoomValidationToken(plainToken),
        });

        return;
      }

      await handleZoomWebhookEvent(body);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Webhook processed successfully",
      });
    } catch (error) {
      next(error);
    }
  };
}