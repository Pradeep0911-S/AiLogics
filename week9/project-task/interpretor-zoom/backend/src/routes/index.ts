import { Router } from "express";
import interpreterRoutes from "./interpreter.routes";

const routes = Router();

routes.use(interpreterRoutes);

export default routes;