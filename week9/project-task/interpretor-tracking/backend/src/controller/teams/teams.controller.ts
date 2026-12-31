import type { RequestHandler } from "express";

import { ENV } from "../../config/env.config";
import { HTTP_STATUS } from "../../constants/httpStatus.constant";

import { teamsWebhookSchema } from "../../validators/teams/teams.validators";

import {
  handleTeamsWebhookNotifications,
} from "../../services/teams/teamsWebhook.service";

export class TeamsController {
  public static readonly handleWebhook: RequestHandler = (
    req,
    res
  ): void => {
    try {
      // Microsoft Graph endpoint validation.
      const validationToken = req.query.validationToken;

      if (typeof validationToken === "string") {
        res
          .status(HTTP_STATUS.OK)
          .type("text/plain")
          .send(validationToken);

        return;
      }

      const parsedBody = teamsWebhookSchema.safeParse(req.body);

      if (!parsedBody.success) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          message: "Invalid Microsoft Teams webhook payload",
        });

        return;
      }

      if (!ENV.TEAMS_WEBHOOK_CLIENT_STATE) {
        res.status(503).json({
          success: false,
          message: "Teams webhook client state is not configured",
        });

        return;
      }

      const notifications = parsedBody.data.value;

      const isValid = notifications.every(
        (notification) =>
          notification.clientState ===
          ENV.TEAMS_WEBHOOK_CLIENT_STATE
      );

      if (!isValid) {
        res.status(HTTP_STATUS.UNAUTHORIZED).json({
          success: false,
          message: "Invalid Microsoft Teams client state",
        });

        return;
      }

      // Acknowledge quickly so Graph does not wait
      // for the complete event processing.
      res.status(202).json({
        success: true,
        message: "Teams notifications accepted",
      });

      // Process notifications after responding.
      void handleTeamsWebhookNotifications(notifications)
        .catch((error) => {
          console.error(
            "Teams notification processing failed:",
            error
          );
        });

    } catch (error) {
      console.error("Teams webhook error:", error);

      if (!res.headersSent) {
        res.status(
          HTTP_STATUS.INTERNAL_SERVER_ERROR
        ).json({
          success: false,
          message: "Failed to process Teams webhook",
        });
      }
    }
  };
}