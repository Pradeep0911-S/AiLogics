import { Router } from "express";

import { GoogleOAuthController } from "../controller/google/googleOAuth.controller";
import { GoogleMeetController } from "../controller/google/googleMeet.controller";

import {
  verifyGooglePubSubPush,
} from "../validators/google/googlePubSub.validation";

const googleRoutes = Router();

// OAuth
googleRoutes.get(
  "/google/oauth/start",
  GoogleOAuthController.start
);

googleRoutes.get(
  "/google/oauth/callback",
  GoogleOAuthController.callback
);

// Google Meet setup
googleRoutes.get(
  "/google/meet/user-candidates",
  GoogleMeetController.getUserCandidates
);

googleRoutes.post(
  "/google/meet/subscription",
  GoogleMeetController.createSubscription
);

// Pub/Sub webhook
googleRoutes.post(
  "/google/pubsub/webhook",
  verifyGooglePubSubPush,
  GoogleMeetController.handlePubSubWebhook
);

googleRoutes.post(
  "/google/meet/subscription/renew",
  GoogleMeetController.renewSubscription
);

export default googleRoutes;