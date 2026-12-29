import * as interpreterNameRepo from "../repositories/interpreter-name.repository";

export const findInterpreterByName = async (
  participantName: string | undefined
): Promise<string | null> => {
  const normalizedName = participantName
    ?.trim()
    .replace(/\s+/g, " ");

  if (!normalizedName) {
    return null;
  }

  const interpreter = await interpreterNameRepo.findActiveByName(
    normalizedName
  );

  if (!interpreter) {
    console.info(
      "No unique active interpreter found for participant name:",
      normalizedName
    );
    return null;
  }

  console.info(
    "Interpreter identified by participant name:",
    normalizedName
  );

  return interpreter.id;
};