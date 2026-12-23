import { Router } from "express";
import { ZoomController } from "../controller/zoom.controller";

const zoomRoutes = Router();

zoomRoutes.post("/zoom/webhook", ZoomController.handleWebhook);




export default zoomRoutes;