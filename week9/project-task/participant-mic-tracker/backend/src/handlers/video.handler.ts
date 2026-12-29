
type VideoPacket = {
  msg_type: number;
  content?: {
    user_id?: string | number;
    user_name?: string;
    timestamp?: number;
    data?: string;
  };
};

export const handleVideoMessage = (
  message: VideoPacket
): void => {
  if (message.msg_type !== 15 || !message.content) {
    return;
  }

  const {
    user_id,
    user_name,
    timestamp,
    data,
  } = message.content;

  console.log("VIDEO PACKET RECEIVED", {
    participantId: user_id,
    participantName: user_name,
    timestamp,
    dataSize: data?.length ?? 0,
  });
};
