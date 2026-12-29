import type { Request, Response } from "express";
import * as InterpreterService from "../services/interpreter.service";
import { validateBody } from "../helper/controller.helper";
import { createInterpreterSchema } from "../validators/interpreter.validator";
import { HTTP_STATUS } from "../constants/httpStatus.constant";

export class InterpreterController {
  public static readonly getInterpreters = async (_req: Request, res: Response): Promise<void> => {
    const interpreters = await InterpreterService.getInterpreters();

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Active interpreter details",
      data: interpreters,
    });
  };

  public static readonly createInterpreters = async (req: Request, res: Response): Promise<void> => {
    const data = validateBody(createInterpreterSchema, req.body);
    const interpreter = await InterpreterService.newInterpreter(data);

    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: "Interpreter created successfully",
      data: interpreter,
    });
  };
}