import { OfficeParser } from "officeparser";

import type {
  ExtractionResult,
  ExtractedAttachment,
} from "../types/document.js";

import { reconstructLayout } from "../processing/layoutReconstructor.js";

export async function extractDocument(
  filePath: string,
  fileName: string,
  fileType: string,
): Promise<ExtractionResult> {

  const ast = await OfficeParser.parseOffice(filePath, {
    extractAttachments: true,
    ocr: true,
    ocrConfig: {
      language: "eng",
      preserveLayout: true,
    },
  });

  // Original layout-preserving text
  const textResult = await ast.to("text");

  // Flowing text without spatial padding
  const flowingResult = await ast.to("text", {
    textConfig: {
      preserveLayout: false,
    },
  });

  // Structured Markdown
  const markdownResult = await ast.to("md");

  // Reconstruct hierarchical content
  const structuredContent = reconstructLayout(ast.content);

  const attachments: ExtractedAttachment[] = (
    ast.attachments ?? []
  ).map((attachment) => ({
    name: attachment.name,
    mimeType: attachment.mimeType,
    type: attachment.type,
    ...(attachment.ocrText !== undefined
      ? { ocrText: attachment.ocrText }
      : {}),
  }));

  return {
    fileName,
    fileType,
    extractedAt: new Date().toISOString(),

    metadata: ast.metadata,

    text: String(textResult.value),
    flowingText: String(flowingResult.value),
    markdown: String(markdownResult.value),

    structuredContent,

    attachments,
    warnings: ast.warnings ?? [],
  };
}