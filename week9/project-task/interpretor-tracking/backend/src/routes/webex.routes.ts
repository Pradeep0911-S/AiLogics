import { Router } from "express";

import { WebexController } from "../controller/webex.controller";
import { WebexOAuthController } from "../controller/webexOAuth.controller";
import { verifyWebexSignature } from "../validators/webexSignature.validation";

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