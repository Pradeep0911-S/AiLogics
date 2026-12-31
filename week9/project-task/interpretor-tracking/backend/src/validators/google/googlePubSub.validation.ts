import type { RequestHandler } from "express";
import { google } from "googleapis";

import { ENV } from "../../config/env.config";

const oauthClient = new google.auth.OAuth2();

export const verifyGooglePubSubPush: RequestHandler = async (
  req,
  res,
  next
): Promise<void> => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Missing Google Pub/Sub authorization token",
      });
      return;
    }

    const idToken = authorization.substring("Bearer ".length);

    const ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: ENV.GOOGLE_PUBSUB_PUSH_AUDIENCE,
    });

    const payload = ticket.getPayload();

    if (
      !payload ||
      payload.email !== ENV.GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT_EMAIL ||
      payload.email_verified !== true
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid Google Pub/Sub service account",
      });
      return;
    }

    next();
  } catch (error) {
    console.error("Google Pub/Sub token verification failed:", error);

    res.status(401).json({
      success: false,
      message: "Google Pub/Sub authentication failed",
    });
  }
};