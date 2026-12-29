
import WebSocket from "ws";

import { generateRtmsSignature } from "../helpers/rtms.helper";

import { handleAudioMessage } from "../handlers/audio.handler";
import { handleVideoMessage } from "../handlers/video.handler";
import { handleTranscriptMessage } from "../handlers/transcript.handler";

import {
  startSpeakingTracking,
  stopSpeakingTracking,
} from "./speaking-duration.service";

type MediaUrls = {
  audio?: string;
  video?: string;
  transcript?: string;
};

type RtmsConnection = {
  meetingUuid: string;
  streamId: string;
  signalingSocket: WebSocket;
  mediaSockets: WebSocket[];
  readySent: boolean;
};

const activeConnections = new Map<string, RtmsConnection>();

const getKey = (meetingUuid: string, streamId: string) =>
  `${meetingUuid}:${streamId}`;

const parseMessage = (data: WebSocket.RawData): any => {
  const text = Buffer.isBuffer(data)
    ? data.toString("utf8")
    : Array.isArray(data)
      ? Buffer.concat(data).toString("utf8")
      : Buffer.from(data).toString("utf8");

  return JSON.parse(text);
};

const sendKeepAlive = (socket: WebSocket, message: any): void => {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(
    JSON.stringify({
      msg_type: 13,
      timestamp: message.timestamp,
    })
  );
};

const sendClientReady = (connection: RtmsConnection): void => {
  if (connection.readySent) {
    return;
  }

  if (connection.signalingSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  connection.signalingSocket.send(
    JSON.stringify({
      msg_type: 7,
      rtms_stream_id: connection.streamId,
    })
  );

  connection.readySent = true;

  console.log("RTMS CLIENT_READY_ACK sent");
};

const connectMedia = (
  connection: RtmsConnection,
  mediaUrl: string,
  mediaType: number
): void => {
  const socket = new WebSocket(mediaUrl);

  connection.mediaSockets.push(socket);

  socket.on("open", () => {
    console.log("RTMS media connection opened:", mediaType);

    const handshake = {
      msg_type: 3,
      protocol_version: 1,
      sequence: 0,
      meeting_uuid: connection.meetingUuid,
      rtms_stream_id: connection.streamId,
      signature: generateRtmsSignature(
        connection.meetingUuid,
        connection.streamId
      ),
      media_type: mediaType,
    };

    socket.send(JSON.stringify(handshake));
  });

  socket.on("message", async (rawData) => {
    try {
      const message = parseMessage(rawData);

      if (message.msg_type === 4) {
        if (message.status_code === 0) {
          console.log("RTMS media handshake successful:", mediaType);
          sendClientReady(connection);
        } else {
          console.error(
            "RTMS media handshake failed:",
            message.status_code,
            message.reason
          );
        }

        return;
      }

      if (message.msg_type === 12) {
        sendKeepAlive(socket, message);
        return;
      }

      if (message.msg_type === 14) {
        await handleAudioMessage(message);
        return;
      }

      if (message.msg_type === 15) {
        handleVideoMessage(message);
        return;
      }

      if (message.msg_type === 17) {
        handleTranscriptMessage(message);
        return;
      }

      console.log("Other RTMS media message:", message.msg_type);
    } catch (error) {
      console.error("RTMS media message error:", error);
    }
  });

  socket.on("error", (error) => {
    console.error("RTMS media WebSocket error:", error);
  });

  socket.on("close", (code, reason) => {
    console.log(
      "RTMS media WebSocket closed:",
      mediaType,
      code,
      reason.toString()
    );
  });
};

export const startRtmsSignalingConnection = async (
  meetingUuid: string,
  streamId: string,
  serverUrl: string
): Promise<void> => {
  const key = getKey(meetingUuid, streamId);

  if (activeConnections.has(key)) {
    console.log("RTMS connection already exists:", key);
    return;
  }

  await startSpeakingTracking(meetingUuid);

  const signalingSocket = new WebSocket(serverUrl);

  const connection: RtmsConnection = {
    meetingUuid,
    streamId,
    signalingSocket,
    mediaSockets: [],
    readySent: false,
  };

  activeConnections.set(key, connection);

  signalingSocket.on("open", () => {
    console.log("RTMS signaling connected:", meetingUuid);

    const handshake = {
      msg_type: 1,
      protocol_version: 1,
      sequence: 1,
      meeting_uuid: meetingUuid,
      rtms_stream_id: streamId,
      signature: generateRtmsSignature(meetingUuid, streamId),
      buffer_data: true,
    };

    signalingSocket.send(JSON.stringify(handshake));

    console.log("RTMS signaling handshake sent");
  });

  signalingSocket.on("message", (rawData) => {
    try {
      const message = parseMessage(rawData);

      console.log("RTMS signaling message:", message);

      if (message.msg_type === 2) {
        if (message.status_code !== 0) {
          console.error(
            "RTMS signaling handshake failed:",
            message.status_code,
            message.reason
          );
          return;
        }

        const mediaUrls: MediaUrls =
          message.media_server?.server_urls ?? {};

        if (mediaUrls.audio) {
          connectMedia(connection, mediaUrls.audio, 1);
        }

        if (mediaUrls.video) {
          connectMedia(connection, mediaUrls.video, 2);
        }

        if (mediaUrls.transcript) {
          connectMedia(connection, mediaUrls.transcript, 8);
        }

        return;
      }

      if (message.msg_type === 12) {
        sendKeepAlive(signalingSocket, message);
      }
    } catch (error) {
      console.error("RTMS signaling message error:", error);
    }
  });

  signalingSocket.on("error", (error) => {
    console.error("RTMS signaling WebSocket error:", error);
  });

  signalingSocket.on("close", (code, reason) => {
    console.log(
      "RTMS signaling WebSocket closed:",
      code,
      reason.toString()
    );
  });
};

export const stopRtmsSignalingConnection = async (
  meetingUuid: string,
  streamId?: string
): Promise<void> => {
  for (const [key, connection] of activeConnections) {
    if (
      connection.meetingUuid !== meetingUuid ||
      (streamId && connection.streamId !== streamId)
    ) {
      continue;
    }

    console.log("Stopping RTMS:", key);

    for (const socket of connection.mediaSockets) {
      if (
        socket.readyState === WebSocket.OPEN ||
        socket.readyState === WebSocket.CONNECTING
      ) {
        socket.close();
      }
    }

    if (
      connection.signalingSocket.readyState === WebSocket.OPEN ||
      connection.signalingSocket.readyState === WebSocket.CONNECTING
    ) {
      connection.signalingSocket.close();
    }

    activeConnections.delete(key);
    await stopSpeakingTracking();
  }
};
