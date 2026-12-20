import { Router } from "express";
import interpreterRoutes from "./interpreter.routes";
import zoomRoutes from "./zoom.routes";

const routes = Router();

routes.use(interpreterRoutes);
routes.use(zoomRoutes);

export default routes;