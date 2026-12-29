export const parseUtcDate = (
  timestamp: string | undefined,
  fallbackTimestamp?: number
): Date | null => {
  const date =
    timestamp !== undefined
      ? new Date(timestamp)
      : fallbackTimestamp !== undefined
        ? new Date(fallbackTimestamp)
        : null;

  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

export const getDurationInSeconds = (
  start: Date,
  end: Date
): number => {
  return Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / 1000)
  );
};