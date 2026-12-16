import type { StructuredNode } from "../processing/layoutReconstructor.js";

export interface ExtractedAttachment {
  name: string;
  mimeType: string;
  type: string;
  ocrText?: string;
}

export interface ExtractionResult {
  fileName: string;
  fileType: string;
  extractedAt: string;
  metadata: unknown;

  // Original parser outputs
  text: string;
  markdown: string;

  // New reconstructed output
  flowingText: string;
  structuredContent: StructuredNode[];

  attachments: ExtractedAttachment[];
  warnings: unknown[];
}