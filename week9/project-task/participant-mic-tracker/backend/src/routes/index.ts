
import { Router } from "express";
import webhookRoutes from "./webhook.routes";

const routes = Router();

routes.use(webhookRoutes);

export default routes;
