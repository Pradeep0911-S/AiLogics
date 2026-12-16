import fs from "node:fs/promises";
import path from "node:path";

import { detectFileType } from "./utils/fileDetector.js";
import { extractDocument } from "./extractors/documentExtractor.js";

async function main() {
  const inputFile = process.argv[2];

  if (!inputFile) {
    console.error(
      "Usage: npm run dev -- <file-path>"
    );
    process.exitCode = 1;
    return;
  }

  const filePath = path.resolve(inputFile);

  try {
    await fs.access(filePath);

    const fileName = path.basename(filePath);
    const fileType = await detectFileType(filePath);

    console.log(`Processing: ${fileName}`);

    const result = await extractDocument(
      filePath,
      fileName,
      fileType,
    );

    const outputDirectory = path.resolve(
      process.cwd(),
      "src",
      "output",
    );

    await fs.mkdir(outputDirectory, { recursive: true });

    const textOutput = path.join(
      outputDirectory,
      `${fileName}_extracted.txt`,
    );

    const jsonOutput = path.join(
      outputDirectory,
      `${fileName}_extracted.json`,
    );

    await fs.writeFile(textOutput, result.text, "utf-8");

    await fs.writeFile(
      jsonOutput,
      JSON.stringify(result, null, 2),
      "utf-8",
    );

    console.log("\nExtraction completed!");
    console.log(`Text: ${textOutput}`);
    console.log(`JSON: ${jsonOutput}`);
    console.log(`Attachments: ${result.attachments.length}`);
    console.log(`Warnings: ${result.warnings.length}`);

  } catch (error) {
    console.error(
      "Extraction failed:",
      error instanceof Error ? error.message : error,
    );

    process.exitCode = 1;
  }
}

main();