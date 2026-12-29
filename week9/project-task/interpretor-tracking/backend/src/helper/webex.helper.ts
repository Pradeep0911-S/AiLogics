import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import type { Request } from "express";
import type { RawBodyRequest } from "../types/custom/request.type";

export const verifyWebexWebhookSignature = (
  req: Request,
  secret: string
): boolean => {
  const request = req as RawBodyRequest;
  const rawBody = request.rawBody;

  const webexSignature = req.headers["x-webex-signature"];
  const sparkSignature = req.headers["x-spark-signature"];

  if (!rawBody || !secret) {
    return false;
  }

  // Prefer the newer Webex signature header.
  if (typeof webexSignature === "string") {
    const signatureParts = webexSignature.split(",");

    for (const part of signatureParts) {
      const [algorithm, receivedSignature] = part
        .trim()
        .split("=", 2);

      if (!algorithm || !receivedSignature) {
        continue;
      }

      let digestAlgorithm: "sha256" | "sha512" | null = null;

      if (algorithm === "SHA-256") {
        digestAlgorithm = "sha256";
      } else if (algorithm === "SHA-512") {
        digestAlgorithm = "sha512";
      }

      if (!digestAlgorithm) {
        continue;
      }

      const expectedSignature = createHmac(
        digestAlgorithm,
        secret
      )
        .update(rawBody)
        .digest("hex");

      if (
        safeCompare(
          expectedSignature,
          receivedSignature.toLowerCase()
        )
      ) {
        return true;
      }
    }

    return false;
  }

  // Compatibility with the legacy Spark signature.
  if (typeof sparkSignature === "string") {
    const expectedSignature = createHmac("sha1", secret)
      .update(rawBody)
      .digest("hex");

    return safeCompare(expectedSignature, sparkSignature);
  }

  return false;
};

const safeCompare = (
  expected: string,
  received: string
): boolean => {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, receivedBuffer);
};

/**
 * Webex instance IDs can look like:
 * scheduledMeetingId_I_instanceNumber
 *
 * Return the scheduled meeting ID for database lookup.
 */
export const getWebexBaseMeetingId = (
  meetingId: string
): string => {
  return meetingId.split("_I_")[0] ?? meetingId;
};