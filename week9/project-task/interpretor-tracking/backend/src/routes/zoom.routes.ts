import { Router } from "express";
import { ZoomController } from "../controller/zoom.controller";
import { verifyZoomSignature } from "../validators/zoom/zoomSignature.validation";

const zoomRoutes = Router();

zoomRoutes.post("/zoom/webhook",verifyZoomSignature,ZoomController.handleWebhook);

export default zoomRoutes;