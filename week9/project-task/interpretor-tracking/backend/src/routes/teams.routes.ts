import { Router } from "express";

import { TeamsController } from "../controller/teams/teams.controller";

const teamsRoutes = Router();

teamsRoutes.post("/teams/webhook",TeamsController.handleWebhook);

export default teamsRoutes;