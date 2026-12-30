import { Router } from "express";

import { WebexController } from "../controller/webex/webex.controller";
import { WebexOAuthController } from "../controller/webex/webexOAuth.controller";
import { verifyWebexSignature } from "../validators/webex/webexSignature.validation";

const webexRoutes = Router();

webexRoutes.get(
  "/webex/oauth/start",
  WebexOAuthController.start
);

webexRoutes.get(
  "/webex/oauth/callback",
  WebexOAuthController.callback
);

webexRoutes.post(
  "/webex/webhook",
  verifyWebexSignature,
  WebexController.handleWebhook
);

export default webexRoutes;