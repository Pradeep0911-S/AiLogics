
import { isSpeech } from "../services/audio.vad.service";
import { processParticipantAudio } from "../services/speaking-duration.service";

type AudioPacket = {
  msg_type: number;
  content?: {
    user_id?: string | number;
    user_name?: string;
    timestamp?: number;
    data?: string;
  };
};

export const handleAudioMessage = async (
  message: AudioPacket
): Promise<void> => {
  if (message.msg_type !== 14 || !message.content) {
    return;
  }

  const {
    user_id,
    user_name,
    timestamp,
    data,
  } = message.content;

  if (
    user_id === undefined ||
    timestamp === undefined ||
    !data
  ) {
    console.warn("Incomplete RTMS audio packet");
    return;
  }

  const audioBuffer = Buffer.from(data, "base64");

  const speechDetected = isSpeech(audioBuffer);

  await processParticipantAudio(
    String(user_id),
    user_name ?? "Unknown participant",
    timestamp,
    speechDetected
  );
};
