import type { RequestHandler } from "express";

import {
  createGoogleAuthorizationUrl,
  exchangeGoogleAuthorizationCode,
} from "../../services/google/googleOAuth.service";

export class GoogleOAuthController {
  public static readonly start: RequestHandler = (
    _req,
    res,
    next
  ): void => {
    try {
      const authorizationUrl = createGoogleAuthorizationUrl();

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
          message: "Google authorization was denied",
          error: oauthError,
        });
        return;
      }

      if (
        typeof code !== "string" ||
        typeof state !== "string"
      ) {
        res.status(400).json({
          success: false,
          message: "Authorization code or state is missing",
        });
        return;
      }

      const tokens = await exchangeGoogleAuthorizationCode(
        code,
        state
      );

      res.status(200).json({
        success: true,
        message:
          "Google authorization successful. Save the refresh token in your .env file.",
        data: {
          refresh_token: tokens.refresh_token,
          expiry_date: tokens.expiry_date,
          token_type: tokens.token_type,
          scope: tokens.scope,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}