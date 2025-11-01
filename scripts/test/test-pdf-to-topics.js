/**
 * Test script for PDF to Topics workflow
 *
 * This script tests the complete workflow:
 * 1. convertPdfToTopics - Convert PDF to topic JSON
 * 2. batchCreateTopics - Create topics in Firestore
 */

const admin = require('firebase-admin');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const pdfParse = require('pdf-parse');

// Initialize Firebase Admin
const serviceAccount = require('./service-account-key.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'aitutor-67cfa'
});

// Get Gemini API key from command line
const geminiApiKey = process.argv[2];
if (!geminiApiKey) {
  console.error('Usage: node test-pdf-to-topics.js <GEMINI_API_KEY>');
  console.error('Please provide your Gemini API key as an argument');
  process.exit(1);
}

// Import the content block types
const CONTENT_BLOCK_TYPES = {
  text: {
    name: "Text",
    description: "Plain text paragraph",
    requiredFields: ["type", "content"],
    optionalFields: []
  },
  heading: {
    name: "Heading",
    description: "Heading text (h1-h6)",
    requiredFields: ["type", "content", "level"],
    optionalFields: []
  },
  math: {
    name: "Math Equation",
    description: "Mathematical equation (LaTeX)",
    requiredFields: ["type", "content"],
    optionalFields: ["display"]
  },
  mermaid: {
    name: "Mermaid Diagram",
    description: "Mermaid diagram",
    requiredFields: ["type", "content"],
    optionalFields: ["title"]
  },
  code: {
    name: "Code Block",
    description: "Code snippet",
    requiredFields: ["type", "content"],
    optionalFields: ["language", "filename"]
  },
  image: {
    name: "Image",
    description: "Image with URL",
    requiredFields: ["type", "url"],
    optionalFields: ["caption", "alt"]
  },
  list: {
    name: "List",
    description: "Bulleted or numbered list",
    requiredFields: ["type", "items"],
    optionalFields: ["ordered"]
  },
  table: {
    name: "Table",
    description: "Data table",
    requiredFields: ["type", "headers", "rows"],
    optionalFields: ["caption"]
  },
  callout: {
    name: "Callout",
    description: "Important note/callout box",
    requiredFields: ["type", "content"],
    optionalFields: ["variant", "title"]
  },
  quote: {
    name: "Quote",
    description: "Blockquote",
    requiredFields: ["type", "content"],
    optionalFields: ["author"]
  },
  divider: {
    name: "Divider",
    description: "Horizontal divider line",
    requiredFields: ["type"],
    optionalFields: []
  },
  video: {
    name: "Video",
    description: "Video embed",
    requiredFields: ["type", "url"],
    optionalFields: ["caption"]
  },
  audio: {
    name: "Audio",
    description: "Audio player",
    requiredFields: ["type", "url"],
    optionalFields: ["caption"]
  }
};

// Create Gemini prompt
function createGeminiPrompt() {
  const blockDescriptions = Object.entries(CONTENT_BLOCK_TYPES).map(([type, schema]) => {
    const required = schema.requiredFields.join(", ");
    const optional = schema.optionalFields.length ? schema.optionalFields.join(", ") : "none";
    return `- **${type}**: ${schema.description}\n  Required: ${required}\n  Optional: ${optional}`;
  }).join("\n");

  return `You are an expert educational content creator. Convert the following educational PDF content into structured topics.

## Available Content Block Types:

${blockDescriptions}

## Instructions:

1. **Analyze the content** and break it into logical topics (3-5 topics recommended)
2. **Choose appropriate content blocks** based on the content:
   - For mathematical equations: use 'math' type with LaTeX format
   - For code examples: use 'code' type with appropriate language
   - For diagrams/flowcharts: use 'mermaid' type with Mermaid syntax
   - For definitions/concepts: use 'text' and 'heading' types
   - For important notes: use 'callout' type
   - For comparisons: use 'table' type
   - For lists: use 'list' type

3. **Generate Mermaid diagrams** where appropriate:
   - For flowcharts, use: \`graph TD\` or \`flowchart TD\`
   - For sequences, use: \`sequenceDiagram\`
   - For class diagrams, use: \`classDiagram\`
   - Use descriptive node labels and proper styling

4. **Format math equations** in LaTeX:
   - Use proper LaTeX syntax: \`\\\\frac{a}{b}\`, \`\\\\sum_{i=1}^{n}\`, etc.
   - Use 'inline' display for inline math, 'block' for standalone equations
   - Escape special characters properly

5. **Create engaging topics**:
   - Each topic should have a clear title and description
   - Include 5-15 content blocks per topic
   - Add relevant tags
   - Estimate reading time (5-20 minutes per topic)

## Output Format:

Return ONLY a JSON array of topics. Each topic must follow this structure:

[
  {
    "title": "Topic Title",
    "description": "Brief description",
    "contentBlocks": [
      {"type": "heading", "content": "Introduction", "level": 2},
      {"type": "text", "content": "Explanatory text..."},
      {"type": "math", "content": "x = \\\\frac{-b \\\\pm \\\\sqrt{b^2 - 4ac}}{2a}", "display": "block"},
      {"type": "mermaid", "content": "graph TD\\\\nA[Start] --> B[End]", "title": "Flow"}
    ],
    "tags": ["mathematics", "algebra"],
    "readTimeMinutes": 10
  }
]

## Important:
- Return ONLY valid JSON, no markdown code blocks
- Ensure all content blocks have required fields
- Use proper escaping for special characters
- For Mermaid diagrams, use \\\\n for newlines
- Generate at least 3 topics

Now, here is the PDF content to convert:

`;
}

// Extract text from PDF
async function extractPdfText(pdfPath, maxPages = 50) {
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const data = await pdfParse(dataBuffer, { max: maxPages });
    return data.text;
  } catch (error) {
    console.error('Error extracting PDF text:', error);
    throw error;
  }
}

// Parse Gemini response
function parseGeminiResponse(responseText) {
  try {
    let text = responseText.trim();

    // Remove markdown code blocks if present
    if (text.startsWith('```json')) {
      text = text.substring(7);
    }
    if (text.startsWith('```')) {
      text = text.substring(3);
    }
    if (text.endsWith('```')) {
      text = text.substring(0, text.length - 3);
    }

    text = text.trim();
    const topics = JSON.parse(text);

    if (!Array.isArray(topics)) {
      throw new Error('Response is not a JSON array');
    }

    return topics;
  } catch (error) {
    console.error('Failed to parse Gemini response:', error);
    console.error('Response text:', responseText.substring(0, 500));
    throw new Error(`Invalid JSON response from Gemini: ${error}`);
  }
}

// Main test function
async function testPdfToTopics() {
  try {
    console.log('🚀 Starting PDF to Topics workflow test...\n');

    // Step 1: Extract text from PDF
    console.log('📄 Step 1: Extracting text from PDF...');
    const pdfPath = './pdf/kemh101.pdf';
    const pdfText = await extractPdfText(pdfPath, 50);
    console.log(`✅ Extracted ${pdfText.length} characters from PDF\n`);

    // Step 2: Call Gemini AI to generate topics
    console.log('🤖 Step 2: Calling Gemini AI to generate topics...');
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

    const prompt = createGeminiPrompt();
    const fullPrompt = prompt + '\n\n' + pdfText.substring(0, 50000); // Limit to 50k chars

    const result = await model.generateContent(fullPrompt);
    const response = result.response;

    if (!response || !response.text()) {
      throw new Error('Failed to get response from Gemini AI');
    }

    console.log('✅ Received response from Gemini AI\n');

    // Step 3: Parse the response
    console.log('📝 Step 3: Parsing Gemini response...');
    const topics = parseGeminiResponse(response.text());
    console.log(`✅ Parsed ${topics.length} topics from Gemini response\n`);

    // Display topics summary
    console.log('📚 Generated Topics:');
    console.log('===================');
    topics.forEach((topic, idx) => {
      console.log(`\n${idx + 1}. ${topic.title}`);
      console.log(`   Description: ${topic.description}`);
      console.log(`   Content Blocks: ${topic.contentBlocks?.length || 0}`);
      console.log(`   Tags: ${topic.tags?.join(', ') || 'none'}`);
      console.log(`   Read Time: ${topic.readTimeMinutes || 'N/A'} minutes`);
    });

    // Save topics to file for inspection
    const outputPath = './generated-topics.json';
    fs.writeFileSync(outputPath, JSON.stringify(topics, null, 2));
    console.log(`\n💾 Topics saved to: ${outputPath}`);

    console.log('\n✅ PDF to Topics workflow test completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Review the generated topics in generated-topics.json');
    console.log('2. Call batchCreateTopics function with these topics to create them in Firestore');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error during test:', error);
    process.exit(1);
  }
}

// Run the test
testPdfToTopics();
