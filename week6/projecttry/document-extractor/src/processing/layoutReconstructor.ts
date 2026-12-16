export interface StructuredNode {
  type: string;
  text: string;
  metadata?: unknown;
  formatting?: unknown;
  bounds?: unknown;
  children: StructuredNode[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function reconstructNode(node: unknown): StructuredNode | null {
  if (!isObject(node)) return null;

  const children = Array.isArray(node.children)
    ? node.children
        .map(reconstructNode)
        .filter((child): child is StructuredNode => child !== null)
    : [];

  return {
    type: typeof node.type === "string" ? node.type : "unknown",
    text: typeof node.text === "string" ? node.text : "",
    metadata: node.metadata,
    formatting: node.formatting,
    bounds: node.bounds,
    children,
  };
}

export function reconstructLayout(content: unknown[]): StructuredNode[] {
  return content
    .map(reconstructNode)
    .filter((node): node is StructuredNode => node !== null);
}