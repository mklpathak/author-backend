/**
 * PDF to Topics Converter using Gemini AI
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import {GoogleGenerativeAI} from "@google/generative-ai";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import pdfParse from "pdf-parse";
import {CONTENT_BLOCK_TYPES} from "./contentBlocks";
import {processPdfImages, generateImageContext} from "./pdfImageExtractor";

/**
 * Extract text from PDF file
 */
async function extractPdfText(pdfPath: string, maxPages = 50): Promise<string> {
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const data = await pdfParse(dataBuffer, {max: maxPages});

    return data.text;
  } catch (error) {
    functions.logger.error("Error extracting PDF text:", error);
    throw error;
  }
}

/**
 * Create Gemini AI prompt for converting PDF to topics
 */
function createGeminiPrompt(imageContext = ""): string {
  const blockDescriptions = Object.entries(CONTENT_BLOCK_TYPES).map(([type, schema]) => {
    const required = schema.requiredFields.join(", ");
    const optional = schema.optionalFields.length ? schema.optionalFields.join(", ") : "none";
    return `- **${type}**: ${schema.description}\\n  Required: ${required}\\n  Optional: ${optional}`;
  }).join("\\n");

  return `You are an expert educational content creator. Convert the following educational PDF content into structured topics with an overview mind map.

## Available Content Block Types:

${blockDescriptions}

## Instructions:

1. **Create a Mind Map Overview** (REQUIRED):
   - The FIRST content block of the FIRST topic MUST be a 'mermaid' type mind map
   - This mind map should provide a visual overview of the entire content structure
   - Use Mermaid mindmap syntax: \`mindmap\\n  root((Main Topic))\\n    Subtopic 1\\n      Concept A\\n      Concept B\\n    Subtopic 2\\n      Concept C\`
   - Make it comprehensive and hierarchical
   - Title it "Content Overview" or similar

2. **Analyze the content** and break it into logical topics (3-5 topics recommended)

3. **Choose appropriate content blocks** based on the content:
   - For mathematical equations: use 'math' type with LaTeX format
   - For code examples: use 'code' type with appropriate language
   - For diagrams/flowcharts: use 'mermaid' type with Mermaid syntax (graph TD, flowchart, sequenceDiagram, classDiagram)
   - For mind maps: use 'mermaid' type with mindmap syntax
   - For definitions/concepts: use 'text' and 'heading' types
   - For important notes: use 'callout' type
   - For comparisons: use 'table' type
   - For lists: use 'list' type

4. **Generate Mermaid diagrams** where appropriate:
   - For mind maps: \`mindmap\\n  root((Topic))\\n    Branch1\\n      Item1\\n      Item2\\n    Branch2\`
   - For flowcharts: \`graph TD\\n  A[Start] --> B[Process]\\n  B --> C[End]\`
   - For sequences: \`sequenceDiagram\\n  participant A\\n  participant B\\n  A->>B: Message\`
   - For class diagrams: \`classDiagram\\n  class Name{\\n    +attribute\\n    +method()\\n  }\`
   - Use descriptive node labels and proper styling

5. **Format math equations** in LaTeX:
   - Use proper LaTeX syntax: \`\\\\frac{a}{b}\`, \`\\\\sum_{i=1}^{n}\`, etc.
   - Use 'inline' display for inline math, 'block' for standalone equations
   - Escape special characters properly

6. **Create engaging topics**:
   - Each topic should have a clear title and description
   - Include 5-15 content blocks per topic
   - Add relevant tags
   - Estimate reading time (5-20 minutes per topic)${imageContext}

## Output Format:

Return ONLY a JSON array of topics. Each topic must follow this structure:

[
  {
    "title": "Topic Title",
    "description": "Brief description",
    "contentBlocks": [
      {"type": "mermaid", "content": "mindmap\\\\n  root((Main Topic))\\\\n    Concept 1\\\\n      Detail A\\\\n      Detail B\\\\n    Concept 2\\\\n      Detail C", "title": "Content Overview"},
      {"type": "heading", "content": "Introduction", "level": 2},
      {"type": "text", "content": "Explanatory text..."},
      {"type": "math", "content": "x = \\\\frac{-b \\\\pm \\\\sqrt{b^2 - 4ac}}{2a}", "display": "block"},
      {"type": "mermaid", "content": "graph TD\\\\nA[Start] --> B[End]", "title": "Process Flow"}
    ],
    "tags": ["mathematics", "algebra"],
    "readTimeMinutes": 10
  }
]

## Important:
- Return ONLY valid JSON, no markdown code blocks
- The FIRST content block of the FIRST topic MUST be a mindmap
- Ensure all content blocks have required fields
- Use proper escaping for special characters
- For Mermaid diagrams, use \\\\n for newlines in the content string
- Generate at least 3 topics

Now, here is the PDF content to convert:

`;
}

/**
 * Parse Gemini response
 */
function parseGeminiResponse(responseText: string): Record<string, unknown>[] {
  try {
    let text = responseText.trim();

    // Remove markdown code blocks if present
    if (text.startsWith("```json")) {
      text = text.substring(7);
    }
    if (text.startsWith("```")) {
      text = text.substring(3);
    }
    if (text.endsWith("```")) {
      text = text.substring(0, text.length - 3);
    }

    text = text.trim();
    const topics = JSON.parse(text);

    if (!Array.isArray(topics)) {
      throw new Error("Response is not a JSON array");
    }

    return topics;
  } catch (error) {
    functions.logger.error("Failed to parse Gemini response:", error);
    functions.logger.error("Response text:", responseText.substring(0, 500));
    throw new Error(`Invalid JSON response from Gemini: ${error}`);
  }
}

/**
 * Download PDF from Firebase Storage to temporary location
 */
async function downloadPdfFromStorage(storagePath: string): Promise<string> {
  try {
    // Get the default storage bucket explicitly
    // For Firebase, this is usually projectId.appspot.com
    const bucket = admin.storage().bucket();
    functions.logger.info(`Accessing bucket: ${bucket.name}`);
    functions.logger.info(`Downloading file from path: ${storagePath}`);
    
    const file = bucket.file(storagePath);
    
    // Check if file exists
    const [exists] = await file.exists();
    if (!exists) {
      functions.logger.error(`File not found in Storage: ${storagePath}`);
      throw new functions.https.HttpsError(
        "not-found",
        `PDF file not found in Storage at path: ${storagePath}`
      );
    }
    
    // Download to temp location
    const tempFilePath = path.join(os.tmpdir(), `pdf_${Date.now()}.pdf`);
    await file.download({destination: tempFilePath});
    
    functions.logger.info(`Successfully downloaded PDF from ${storagePath} to ${tempFilePath}`);
    return tempFilePath;
  } catch (error: any) {
    functions.logger.error("Error downloading PDF from Storage:", {
      error: error.message,
      code: error.code,
      storagePath: storagePath,
    });
    
    // Provide more specific error messages
    if (error.code === 403 || error.message?.includes("permission")) {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Firebase Function does not have permission to access the PDF file. " +
        "Please ensure the service account has Storage Object Viewer role."
      );
    }
    
    throw new functions.https.HttpsError(
      "internal",
      `Failed to download PDF from Storage: ${error.message || error}`
    );
  }
}

/**
 * Convert PDF to topics using Gemini AI
 */
export const convertPdfToTopics = functions.https.onCall(async (request) => {
  if (!request.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const userId = request.auth.uid;
  const data = request.data as {
    pdfFileName?: string;
    pdfStoragePath?: string;
    subjectId?: string;
    geminiApiKey?: string;
    maxPages?: number;
  };
  const {pdfFileName, pdfStoragePath, subjectId = "general", geminiApiKey, maxPages = 50} = data;

  // Support both local files (pdfFileName) and Firebase Storage files (pdfStoragePath)
  if (!pdfFileName && !pdfStoragePath) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Either pdfFileName or pdfStoragePath is required"
    );
  }

  const apiKey = geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Gemini API key is required (provide in request or set GEMINI_API_KEY environment variable)"
    );
  }

  // Check user permissions
  const userRef = admin.firestore().collection("users").doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new functions.https.HttpsError("not-found", "User not found");
  }

  const userData = userDoc.data()!;
  if (userData.isSuspended) {
    throw new functions.https.HttpsError("permission-denied", "Suspended users cannot create topics");
  }

  // Get PDF path - either from Storage or local
  let pdfPath: string;
  let isTemporaryFile = false;

  if (pdfStoragePath) {
    // Download from Firebase Storage
    functions.logger.info(`Downloading PDF from Storage: ${pdfStoragePath}`);
    pdfPath = await downloadPdfFromStorage(pdfStoragePath);
    isTemporaryFile = true;
  } else {
    // Use local file (legacy support)
    pdfPath = path.join(process.cwd(), "pdf", pdfFileName!);
    if (!fs.existsSync(pdfPath)) {
      throw new functions.https.HttpsError("not-found", `PDF file not found: ${pdfFileName}`);
    }
  }

  try {
    // Extract text from PDF
    functions.logger.info(`Extracting text from PDF: ${pdfFileName}`);
    const pdfText = await extractPdfText(pdfPath, maxPages);

    if (!pdfText || pdfText.trim().length < 100) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "PDF appears to be empty or contains insufficient text"
      );
    }

    // Process images from PDF
    functions.logger.info("Checking for images in PDF");
    const tempTopicId = `temp_${Date.now()}`;
    const imageResult = await processPdfImages(pdfPath, tempTopicId, userId, maxPages);
    const imageContext = generateImageContext(imageResult.pagesWithImages);
    functions.logger.info(imageResult.message);

    // Configure Gemini AI
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({model: "gemini-2.5-flash"});

    // Create prompt and generate topics
    functions.logger.info("Sending content to Gemini AI for topic generation");
    const prompt = createGeminiPrompt(imageContext);
    const fullPrompt = prompt + "\\n\\n" + pdfText.substring(0, 50000); // Limit to 50k chars

    const result = await model.generateContent(fullPrompt);
    const response = result.response;

    if (!response || !response.text()) {
      throw new functions.https.HttpsError("internal", "Failed to get response from Gemini AI");
    }

    // Parse response
    functions.logger.info("Parsing Gemini response");
    const topicsData = parseGeminiResponse(response.text());

    if (!topicsData || topicsData.length === 0) {
      throw new functions.https.HttpsError("internal", "Gemini did not generate any topics");
    }

    // Create topics in Firestore
    functions.logger.info(`Creating ${topicsData.length} topics in Firestore`);
    const authorName = userData.fullName || userData.email || "Anonymous";
    const timestamp = admin.firestore.FieldValue.serverTimestamp();
    const topicIds: string[] = [];

    for (let idx = 0; idx < topicsData.length; idx++) {
      const topicData = topicsData[idx];

      const topic = {
        subjectId,
        title: (topicData.title as string) || `Topic ${idx + 1}`,
        description: (topicData.description as string) || "",
        bannerImageUrl: (topicData.bannerImageUrl as string) || null,
        contentBlocks: (topicData.contentBlocks as Record<string, unknown>[]) || [],
        authorId: userId,
        authorName,
        readTimeMinutes: (topicData.readTimeMinutes as number) || 10,
        tags: (topicData.tags as string[]) || [],
        viewCount: 0,
        likeCount: 0,
        order: idx,
        isPublished: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      const topicRef = admin.firestore().collection("topics").doc();
      await topicRef.set({id: topicRef.id, ...topic});
      topicIds.push(topicRef.id);

      functions.logger.info(`Created topic: ${topicRef.id} - ${topic.title}`);
    }

    return {
      success: true,
      topicsCreated: topicIds.length,
      topicIds,
      message: `Successfully created ${topicIds.length} topics from PDF`,
    };
  } catch (error) {
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }
    functions.logger.error("Error converting PDF to topics:", error);
    throw new functions.https.HttpsError("internal", `Failed to convert PDF to topics: ${error}`);
  } finally {
    // Clean up temporary file if it was downloaded from Storage
    if (isTemporaryFile && pdfPath && fs.existsSync(pdfPath)) {
      try {
        fs.unlinkSync(pdfPath);
        functions.logger.info(`Cleaned up temporary file: ${pdfPath}`);
      } catch (cleanupError) {
        functions.logger.warn("Failed to clean up temporary file:", cleanupError);
      }
    }
  }
});
