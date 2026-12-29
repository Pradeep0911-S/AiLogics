import { Router } from "express";

import interpreterRoutes from "./interpreter.routes";
import zoomRoutes from "./zoom.routes";
import webexRoutes from "./webex.routes";
import billingRoutes from "./billing.routes";
import meetingRoutes from "./meeting.routes";

const routes = Router();

routes.use(interpreterRoutes);
routes.use(zoomRoutes);
routes.use(webexRoutes);
routes.use(billingRoutes);
routes.use(meetingRoutes);

export default routes;