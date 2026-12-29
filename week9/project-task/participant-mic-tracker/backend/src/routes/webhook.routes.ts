
import { Router } from "express";
import { handleZoomWebhook } from "../handlers/webhook.handler";
import { verifyZoomSignature } from "../validators/zoomSignature.validation";

const webhookRoutes = Router();

webhookRoutes.post("/webhook/zoom",verifyZoomSignature,handleZoomWebhook);

export default webhookRoutes;
