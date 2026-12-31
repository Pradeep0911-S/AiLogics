import type { RequestHandler } from "express";
import {
  renewGoogleMeetSubscription,
} from "../../services/google/googleMeet.service";
import {
  createGoogleMeetUserSubscription,
  getGoogleMeetUserCandidates,
  handleGoogleMeetEvent,
} from "../../services/google/googleMeet.service";
import { ENV } from "../../config/env.config";

export class GoogleMeetController {
  public static readonly getUserCandidates: RequestHandler = async (
    _req,
    res,
    next
  ): Promise<void> => {
    try {
      const candidates = await getGoogleMeetUserCandidates();

      res.status(200).json({
        success: true,
        message: "Google Meet user candidates retrieved",
        data: candidates,
      });
    } catch (error) {
      next(error);
    }
  };

  public static readonly createSubscription: RequestHandler = async (
    req,
    res,
    next
  ): Promise<void> => {
    try {
      const userId = req.body?.userId;

      if (
        typeof userId !== "string" ||
        !userId.startsWith("users/")
      ) {
        res.status(400).json({
          success: false,
          message: "A valid Google userId is required",
        });
        return;
      }

      const subscription =
        await createGoogleMeetUserSubscription(userId);

      res.status(201).json({
        success: true,
        message: "Google Meet subscription created",
        data: subscription,
      });
    } catch (error) {
      next(error);
    }
  };

  public static readonly handlePubSubWebhook: RequestHandler = async (
    req,
    res,
    next
  ): Promise<void> => {
    try {
      const message = req.body?.message;

      if (typeof message?.data !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid Pub/Sub message",
        });
        return;
      }

      const decoded = Buffer.from(
        message.data,
        "base64"
      ).toString("utf8");

      const parsed = JSON.parse(decoded) as {
        type?: string;
        data?: Record<string, unknown>;
      } & Record<string, unknown>;

      const eventType =
        message.attributes?.["ce-type"] ??
        parsed.type;

      const eventData =
        parsed.data &&
        typeof parsed.data === "object"
          ? parsed.data
          : parsed;

      if (typeof eventType !== "string") {
        console.warn("Google Pub/Sub message has no event type");

        // Acknowledge messages that are not Meet events.
        res.status(204).send();
        return;
      }

      await handleGoogleMeetEvent(eventType, eventData);

      // Pub/Sub considers a successful 2xx response acknowledged.
      res.status(204).send();
    } catch (error) {
      console.error("Google Meet webhook processing failed:", error);

      // A non-2xx response allows Pub/Sub to retry delivery.
      next(error);
    }
  };
  public static readonly renewSubscription: RequestHandler = async (
    _req,
    res,
    next
    ): Promise<void> => {
    try {
        const subscriptionName =
        ENV.GOOGLE_WORKSPACE_SUBSCRIPTION_NAME;

        if (!subscriptionName) {
        res.status(400).json({
            success: false,
            message: "GOOGLE_WORKSPACE_SUBSCRIPTION_NAME is missing",
        });
        return;
        }

        const result = await renewGoogleMeetSubscription(
        subscriptionName
        );

        res.status(200).json({
        success: true,
        message: "Google Meet subscription renewed",
        data: result,
        });
    } catch (error) {
        next(error);
    }
    };
}