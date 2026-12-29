import { Router } from "express";
import { InterpreterController } from "../controller/interpreter.controller";

const interpreterRoutes = Router();

interpreterRoutes.post("/interpreter", InterpreterController.createInterpreters);
interpreterRoutes.get("/interpreter", InterpreterController.getInterpreters);

export default interpreterRoutes;