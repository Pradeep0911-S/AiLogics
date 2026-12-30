import type { RequestHandler } from "express";
import { ENV } from "../../config/env.config";
import { verifyWebexWebhookSignature } from "../../helper/webex.helper";

export const verifyWebexSignature: RequestHandler = (
  req,
  res,
  next
): void => {
  if (!ENV.WEBEX_WEBHOOK_SECRET) {
    res.status(500).json({
      success: false,
      message: "Webex webhook configuration is missing",
    });
    return;
  }

  if (
    !verifyWebexWebhookSignature(
      req,
      ENV.WEBEX_WEBHOOK_SECRET
    )
  ) {
    res.status(401).json({
      success: false,
      message: "Invalid Webex webhook signature",
    });
    return;
  }

  next();
};