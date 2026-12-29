
const RMS_SPEECH_THRESHOLD = 450;

export const isSpeech = (audio: Buffer): boolean => {
  if (audio.length < 2) {
    return false;
  }

  let sumSquares = 0;
  let sampleCount = 0;

  // RTMS raw L16 audio is interpreted as signed 16-bit samples.
  for (let i = 0; i + 1 < audio.length; i += 2) {
    const sample = audio.readInt16BE(i);

    sumSquares += sample * sample;
    sampleCount++;
  }

  if (sampleCount === 0) {
    return false;
  }

  const rms = Math.sqrt(sumSquares / sampleCount);

  return rms >= RMS_SPEECH_THRESHOLD;
};
