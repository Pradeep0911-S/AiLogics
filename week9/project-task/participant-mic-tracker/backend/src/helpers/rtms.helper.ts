
import { createHmac } from "node:crypto";
import { ENV } from "../config/env.config";

export const generateRtmsSignature = (
  meetingUuid: string,
  rtmsStreamId: string
): string => {
  const message = `${ENV.ZOOM_CLIENT_ID},${meetingUuid},${rtmsStreamId}`;

  return createHmac("sha256", ENV.ZOOM_CLIENT_SECRET)
    .update(message)
    .digest("hex");
};
