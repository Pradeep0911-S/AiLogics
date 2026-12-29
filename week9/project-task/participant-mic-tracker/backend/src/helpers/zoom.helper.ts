import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request } from "express";
import { ENV } from "../config/env.config";
import type { RawBodyRequest } from "../types/custom/request.type";

export const verifyZoomWebhookSignature = (req: Request): boolean => {
  const secret = ENV.ZOOM_WEBHOOK_SECRET_TOKEN;
  const signature = req.headers["x-zm-signature"];
  const timestamp = req.headers["x-zm-request-timestamp"];
  const rawBody = (req as RawBodyRequest).rawBody;

  if (
    !secret ||
    typeof signature !== "string" ||
    typeof timestamp !== "string" ||
    !rawBody
  ) {
    return false;
  }

  const timestampNumber = Number(timestamp);

  if (
    !Number.isFinite(timestampNumber) ||
    Math.abs(Date.now() - timestampNumber * 1000) > 5 * 60 * 1000
  ) {
    return false;
  }

  const message = `v0:${timestamp}:${rawBody.toString("utf8")}`;

  const expectedSignature =
    "v0=" +
    createHmac("sha256", secret)
      .update(message)
      .digest("hex");

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(receivedBuffer, expectedBuffer);
};

export const generateZoomValidationToken = (
  plainToken: string
): string => {
  const secret = ENV.ZOOM_WEBHOOK_SECRET_TOKEN;

  if (!secret) {
    throw new Error("Zoom webhook secret is not configured");
  }

  return createHmac("sha256", secret)
    .update(plainToken)
    .digest("hex");
};