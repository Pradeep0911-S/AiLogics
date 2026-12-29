
type TranscriptPacket = {
  msg_type: number;
  content?: {
    user_id?: string | number;
    user_name?: string;
    start_time?: number;
    end_time?: number;
    timestamp?: number;
    language?: number;
    data?: string;
  };
};

export const handleTranscriptMessage = (
  message: TranscriptPacket
): void => {
  if (message.msg_type !== 17 || !message.content) {
    return;
  }

  const {
    user_id,
    user_name,
    start_time,
    end_time,
    language,
    data,
  } = message.content;

  console.log("TRANSCRIPT RECEIVED", {
    participantId: user_id,
    participantName: user_name,
    startTime: start_time,
    endTime: end_time,
    language,
    transcript: data,
  });
};
