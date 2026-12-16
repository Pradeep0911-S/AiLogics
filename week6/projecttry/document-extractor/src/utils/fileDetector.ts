import path from "node:path";
import fs from "node:fs/promises";
import { fileTypeFromFile } from "file-type";

export async function detectFileType(filePath: string): Promise<string> {
  const extension = path.extname(filePath).toLowerCase();

  const supported = [".pdf", ".docx", ".doc", ".odt", ".rtf"];

  if (!supported.includes(extension)) {
    throw new Error(`Unsupported file extension: ${extension}`);
  }

  const detected = await fileTypeFromFile(filePath);

  if (extension === ".pdf") {
    if (detected?.mime !== "application/pdf") {
      throw new Error("Invalid PDF file.");
    }
  }

  if (extension === ".docx" || extension === ".odt") {
    const buffer = await fs.readFile(filePath);

    // ZIP files start with PK signatures.
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      [0x03, 0x05, 0x07].includes(buffer[2]!) &&
      [0x04, 0x06, 0x08].includes(buffer[3]!);

    if (!isZip) {
      throw new Error(`Invalid ${extension} file: ZIP signature missing.`);
    }

    // Validate the internal document structure.
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(buffer);

    if (extension === ".docx" && !zip.file("word/document.xml")) {
      throw new Error("Invalid DOCX: word/document.xml missing.");
    }

    if (extension === ".odt" && !zip.file("content.xml")) {
      throw new Error("Invalid ODT: content.xml missing.");
    }
  }

  return extension.slice(1);
}