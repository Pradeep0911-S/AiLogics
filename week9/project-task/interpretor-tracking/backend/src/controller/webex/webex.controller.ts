import type { RequestHandler } from "express";

import { validateBody } from "../../helper/controller.helper";
import { webexWebhookSchema } from "../../validators/webex/webex.validators";
import { handleWebexWebhookEvent } from "../../services/webex/webex.service";

export class WebexController {
  public static readonly handleWebhook: RequestHandler = async (
    req,
    res,
    next
  ): Promise<void> => {
    try {
      const body = validateBody(webexWebhookSchema, req.body);

      await handleWebexWebhookEvent(body);

      res.status(200).json({
        success: true,
        message: "Webex webhook processed successfully",
      });
    } catch (error) {
      next(error);
    }
  };
}