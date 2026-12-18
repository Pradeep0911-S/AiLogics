import { NextFunction, Request, Response, ErrorRequestHandler } from "express";
import { HTTP_STATUS } from "../constants/httpStatus.constant";
import { ZodError } from "zod";


export const notFound = (req: Request, res: Response, next: NextFunction):void => {
  res.status(HTTP_STATUS.NOT_FOUND).json({
    status: "failed",
    success: false,
    message: "Route not found",
  });
};


export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string) 
    {
      super(message);
      this.name = "AppError";
    }
}


export const globalErrorHandler: ErrorRequestHandler = (error,req,res,next) : void => {
  if (error instanceof ZodError) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  console.error(error);

  res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    success: false,
    message: "Internal server error",
  });
};