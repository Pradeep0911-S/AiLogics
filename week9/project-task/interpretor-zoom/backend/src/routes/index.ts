import { Router } from "express";
import interpreterRoutes from "./interpreter.routes";
import zoomRoutes from "./zoom.routes";
import billingRoutes from "./billing.routes";

const routes = Router();

routes.use(interpreterRoutes);
routes.use(zoomRoutes);
routes.use(billingRoutes)

export default routes;