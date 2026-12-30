import type { RequestHandler } from "express";

import {
  createWebexAuthorizationUrl,
  exchangeWebexAuthorizationCode,
} from "../../services/webex/webexOAuth.service";

export class WebexOAuthController {
  public static readonly start: RequestHandler = (
    _req,
    res,
    next
  ): void => {
    try {
      const authorizationUrl = createWebexAuthorizationUrl();
      res.redirect(authorizationUrl);
    } catch (error) {
      next(error);
    }
  };

  public static readonly callback: RequestHandler = async (
    req,
    res,
    next
  ): Promise<void> => {
    try {
      const code = req.query.code;
      const state = req.query.state;
      const oauthError = req.query.error;

      if (typeof oauthError === "string") {
        res.status(400).json({
          success: false,
          message: "Webex authorization was denied",
          error: oauthError,
        });
        return;
      }

      if (typeof code !== "string" || typeof state !== "string") {
        res.status(400).json({
          success: false,
          message: "Authorization code or state is missing",
        });
        return;
      }

      const tokens = await exchangeWebexAuthorizationCode(
        code,
        state
      );

      res.status(200).json({
        success: true,
        message:
          "Webex authorization successful. Copy the tokens into your .env file.",
        data: {
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expires_in: tokens.expires_in,
          refresh_token_expires_in:
            tokens.refresh_token_expires_in,
          token_type: tokens.token_type,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}