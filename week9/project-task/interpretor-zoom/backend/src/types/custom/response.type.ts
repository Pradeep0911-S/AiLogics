import { Response } from "express";

export interface CustomInterfacse extends Response{
    successResponse: (data: any, message?: string, status?: number) => void;
    errorResponse: (message?: string, error?: any, status?: number) => void;
    validationError: (errors: any[], message?: string, status?: number) => void;
}