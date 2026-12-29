
import type { RequestHandler } from "express";

import { zoomWebhookSchema } from "../validators/zoom.validators";
import { generateZoomValidationToken } from "../helpers/zoom.helper";
import { HTTP_STATUS } from "../constants/httpStatus.constant";

import {
  startRtmsSignalingConnection,
  stopRtmsSignalingConnection,
} from "../services/rtms.service";

export const handleZoomWebhook: RequestHandler = (
  req,
  res
): void => {
  const result = zoomWebhookSchema.safeParse(req.body);

  if (!result.success) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid Zoom webhook payload",
    });
    return;
  }

  const data = result.data;

  if (data.event === "endpoint.url_validation") {
    const plainToken = data.payload.plainToken;

    res.status(HTTP_STATUS.OK).json({
      plainToken,
      encryptedToken: generateZoomValidationToken(plainToken),
    });

    return;
  }

  if (data.event === "meeting.rtms_started") {
    const {
      meeting_uuid,
      rtms_stream_id,
      server_urls,
    } = data.payload;

    console.log("RTMS STARTED");
    console.log("Meeting UUID:", meeting_uuid);
    console.log("Stream ID:", rtms_stream_id);
    console.log("Server URL:", server_urls);

    void startRtmsSignalingConnection(
      meeting_uuid,
      rtms_stream_id,
      server_urls
    ).catch((error) => {
      console.error("Failed to start RTMS:", error);
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "RTMS start event received",
    });

    return;
  }

  if (data.event === "meeting.rtms_stopped") {
    const {
      meeting_uuid,
      rtms_stream_id,
    } = data.payload;

    console.log("RTMS STOPPED");
    console.log("Meeting UUID:", meeting_uuid);
    console.log("Stream ID:", rtms_stream_id);

    void stopRtmsSignalingConnection(
      meeting_uuid,
      rtms_stream_id
    ).catch((error) => {
      console.error("Failed to stop RTMS:", error);
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "RTMS stop event received",
    });

    return;
  }

  console.log("Zoom webhook received:", data.event);

  res.sendStatus(HTTP_STATUS.OK);
};
