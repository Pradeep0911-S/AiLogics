import type { Response } from "express";

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface CustomResponse extends Response {
  successResponse: <T>(data: T,message?: string,status?: number) => void;

  errorResponse: (message?: string,error?: unknown,status?: number) => void;

  validationError: (errors: ValidationIssue[],message?: string,status?: number) => void;
}