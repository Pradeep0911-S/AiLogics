import { Router } from "express";

import teamsRoutes from "./teams.routes";
import interpreterRoutes from "./interpreter.routes";
import zoomRoutes from "./zoom.routes";
import webexRoutes from "./webex.routes";
import googleRoutes from "./google.routes";
import billingRoutes from "./billing.routes";
import meetingRoutes from "./meeting.routes";

const routes = Router();

routes.use(interpreterRoutes);
routes.use(zoomRoutes);
routes.use(webexRoutes);
routes.use(googleRoutes);
routes.use(billingRoutes);
routes.use(meetingRoutes);
routes.use(teamsRoutes);

export default routes;