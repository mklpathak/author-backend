/**
 * Content Block Types and Validation
 */

import * as functions from "firebase-functions";

export interface ContentBlockType {
  name: string;
  description: string;
  requiredFields: string[];
  optionalFields: string[];
  example: Record<string, unknown>;
}

export const CONTENT_BLOCK_TYPES: Record<string, ContentBlockType> = {
  text: {
    name: "Text",
    description: "Plain text paragraph",
    requiredFields: ["content"],
    optionalFields: ["alignment"],
    example: {type: "text", content: "This is a paragraph.", alignment: "left"},
  },
  heading: {
    name: "Heading",
    description: "Heading text (h1-h6)",
    requiredFields: ["content", "level"],
    optionalFields: ["id"],
    example: {type: "heading", content: "Section Title", level: 2},
  },
  code: {
    name: "Code",
    description: "Code snippet with syntax highlighting",
    requiredFields: ["content"],
    optionalFields: ["language", "fileName", "showLineNumbers"],
    example: {
      type: "code",
      content: 'def hello():\\n    print("Hello")',
      language: "python",
      showLineNumbers: true,
    },
  },
  image: {
    name: "Image",
    description: "Image with URL and optional caption",
    requiredFields: ["url"],
    optionalFields: ["alt", "caption", "width", "height"],
    example: {type: "image", url: "https://example.com/image.jpg", alt: "Description"},
  },
  quote: {
    name: "Quote",
    description: "Block quote with optional attribution",
    requiredFields: ["content"],
    optionalFields: ["author", "source"],
    example: {type: "quote", content: "Be the change...", author: "Gandhi"},
  },
  list: {
    name: "List",
    description: "Ordered or unordered list",
    requiredFields: ["items", "listType"],
    optionalFields: ["startNumber"],
    example: {type: "list", listType: "ordered", items: ["First", "Second"]},
  },
  video: {
    name: "Video",
    description: "Video embed (YouTube, Vimeo, etc.)",
    requiredFields: ["url"],
    optionalFields: ["platform", "title", "thumbnail"],
    example: {type: "video", url: "https://youtube.com/watch?v=...", platform: "youtube"},
  },
  divider: {
    name: "Divider",
    description: "Horizontal divider/separator",
    requiredFields: [],
    optionalFields: ["style"],
    example: {type: "divider", style: "solid"},
  },
  link: {
    name: "Link Card",
    description: "Link preview card",
    requiredFields: ["url"],
    optionalFields: ["title", "description", "thumbnail"],
    example: {type: "link", url: "https://example.com", title: "Example"},
  },
  callout: {
    name: "Callout",
    description: "Alert/info/warning/success box",
    requiredFields: ["content"],
    optionalFields: ["variant", "title", "icon"],
    example: {type: "callout", content: "Important note!", variant: "info"},
  },
  math: {
    name: "Math Equation",
    description: "Mathematical equation (LaTeX format)",
    requiredFields: ["content"],
    optionalFields: ["display", "label"],
    example: {type: "math", content: "E = mc^2", display: "block"},
  },
  mermaid: {
    name: "Mermaid Diagram",
    description: "Mermaid diagram (flowchart, sequence, gantt, etc.)",
    requiredFields: ["content"],
    optionalFields: ["title", "theme"],
    example: {
      type: "mermaid",
      content: "graph TD\\n    A[Start] --> B[End]",
      title: "Flow Diagram",
    },
  },
  table: {
    name: "Table",
    description: "Data table with headers and rows",
    requiredFields: ["headers", "rows"],
    optionalFields: ["caption", "striped"],
    example: {
      type: "table",
      headers: ["Name", "Age"],
      rows: [["Alice", "25"], ["Bob", "30"]],
    },
  },
};

/**
 * Validate a content block
 */
export function validateContentBlock(block: Record<string, unknown>): {valid: boolean; error?: string} {
  if (!block.type) {
    return {valid: false, error: "Content block must have a 'type' field"};
  }

  const blockType = block.type as string;
  const schema = CONTENT_BLOCK_TYPES[blockType];

  if (!schema) {
    const validTypes = Object.keys(CONTENT_BLOCK_TYPES).join(", ");
    return {valid: false, error: `Unsupported content block type: ${blockType}. Valid types: ${validTypes}`};
  }

  // Check required fields
  for (const field of schema.requiredFields) {
    if (!(field in block)) {
      return {valid: false, error: `Missing required field '${field}' for type '${blockType}'`};
    }
  }

  // Type-specific validation
  if (blockType === "heading") {
    const level = block.level as number;
    if (typeof level !== "number" || level < 1 || level > 6) {
      return {valid: false, error: "Heading level must be between 1 and 6"};
    }
  }

  if (blockType === "list") {
    const listType = block.listType as string;
    if (listType !== "ordered" && listType !== "unordered") {
      return {valid: false, error: "List type must be 'ordered' or 'unordered'"};
    }
    if (!Array.isArray(block.items)) {
      return {valid: false, error: "List items must be an array"};
    }
  }

  if (blockType === "callout") {
    const variant = block.variant as string | undefined;
    if (variant && !["info", "warning", "error", "success"].includes(variant)) {
      return {valid: false, error: "Callout variant must be 'info', 'warning', 'error', or 'success'"};
    }
  }

  if (blockType === "math") {
    const display = block.display as string | undefined;
    if (display && !["inline", "block"].includes(display)) {
      return {valid: false, error: "Math display must be 'inline' or 'block'"};
    }
  }

  if (blockType === "table") {
    const headers = block.headers as unknown[];
    const rows = block.rows as unknown[][];
    if (!Array.isArray(headers) || !Array.isArray(rows)) {
      return {valid: false, error: "Table must have 'headers' and 'rows' arrays"};
    }
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== headers.length) {
        return {valid: false, error: "All table rows must have the same number of columns as headers"};
      }
    }
  }

  return {valid: true};
}

/**
 * Get list of supported content block types
 */
export const getSupportedContentBlocks = functions.https.onCall(async () => {
  const contentBlocks = Object.entries(CONTENT_BLOCK_TYPES).map(([type, schema]) => ({
    type,
    name: schema.name,
    description: schema.description,
    requiredFields: schema.requiredFields,
    optionalFields: schema.optionalFields,
    example: schema.example,
  }));

  return {
    success: true,
    contentBlocks,
    totalTypes: contentBlocks.length,
  };
});
