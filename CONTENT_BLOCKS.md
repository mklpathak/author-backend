# Content Block Types Documentation

## Overview

AiTutor supports **13 different content block types** for creating rich, interactive blog posts and educational content. Each content block type has specific required and optional fields.

## Supported Content Block Types

### 1. Text
Plain text paragraph

**Required Fields:**
- `content` (string) - The text content

**Optional Fields:**
- `alignment` (string) - Text alignment ('left', 'center', 'right', 'justify')

**Example:**
```json
{
  "type": "text",
  "content": "This is a paragraph of text.",
  "alignment": "left"
}
```

---

### 2. Heading
Heading text (h1-h6)

**Required Fields:**
- `content` (string) - The heading text
- `level` (integer) - Heading level (1-6)

**Optional Fields:**
- `id` (string) - HTML anchor ID for linking

**Example:**
```json
{
  "type": "heading",
  "content": "Section Title",
  "level": 2,
  "id": "section-title"
}
```

---

### 3. Code
Code snippet with syntax highlighting

**Required Fields:**
- `content` (string) - The code content

**Optional Fields:**
- `language` (string) - Programming language for syntax highlighting
- `fileName` (string) - Optional file name to display
- `showLineNumbers` (boolean) - Whether to show line numbers

**Example:**
```json
{
  "type": "code",
  "content": "def hello():\n    print(\"Hello, World!\")",
  "language": "python",
  "fileName": "hello.py",
  "showLineNumbers": true
}
```

**Supported Languages:**
- python, javascript, typescript, java, kotlin, swift
- cpp, c, rust, go, ruby, php, sql
- html, css, json, xml, yaml, markdown
- bash, shell, and more...

---

### 4. Image
Image with URL and optional caption

**Required Fields:**
- `url` (string) - Image URL

**Optional Fields:**
- `alt` (string) - Alt text for accessibility
- `caption` (string) - Image caption
- `width` (integer) - Image width in pixels
- `height` (integer) - Image height in pixels

**Example:**
```json
{
  "type": "image",
  "url": "https://example.com/image.jpg",
  "alt": "Description of image",
  "caption": "Image caption",
  "width": 800,
  "height": 600
}
```

---

### 5. Quote
Block quote with optional attribution

**Required Fields:**
- `content` (string) - The quote text

**Optional Fields:**
- `author` (string) - Quote author name
- `source` (string) - Source/citation

**Example:**
```json
{
  "type": "quote",
  "content": "The only way to do great work is to love what you do.",
  "author": "Steve Jobs",
  "source": "Stanford Commencement Speech"
}
```

---

### 6. List
Ordered or unordered list

**Required Fields:**
- `items` (array of strings) - List items
- `listType` (string) - List type ('ordered' or 'unordered')

**Optional Fields:**
- `startNumber` (integer) - Starting number for ordered lists

**Example:**
```json
{
  "type": "list",
  "listType": "ordered",
  "items": ["First item", "Second item", "Third item"],
  "startNumber": 1
}
```

---

### 7. Video
Video embed (YouTube, Vimeo, etc.)

**Required Fields:**
- `url` (string) - Video URL

**Optional Fields:**
- `platform` (string) - Video platform ('youtube', 'vimeo', etc.)
- `title` (string) - Video title
- `thumbnail` (string) - Thumbnail URL

**Example:**
```json
{
  "type": "video",
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "platform": "youtube",
  "title": "Video Title",
  "thumbnail": "https://example.com/thumb.jpg"
}
```

---

### 8. Divider
Horizontal divider/separator

**Required Fields:** None

**Optional Fields:**
- `style` (string) - Divider style ('solid', 'dashed', 'dotted')

**Example:**
```json
{
  "type": "divider",
  "style": "solid"
}
```

---

### 9. Link Card
Link preview card

**Required Fields:**
- `url` (string) - Link URL

**Optional Fields:**
- `title` (string) - Link title
- `description` (string) - Link description
- `thumbnail` (string) - Preview thumbnail URL

**Example:**
```json
{
  "type": "link",
  "url": "https://example.com",
  "title": "Example Website",
  "description": "This is an example link",
  "thumbnail": "https://example.com/thumb.jpg"
}
```

---

### 10. Callout
Alert/info/warning/success box

**Required Fields:**
- `content` (string) - Callout text

**Optional Fields:**
- `variant` (string) - Callout type ('info', 'warning', 'error', 'success')
- `title` (string) - Callout title
- `icon` (string) - Icon name

**Example:**
```json
{
  "type": "callout",
  "content": "This is important information!",
  "variant": "info",
  "title": "Note",
  "icon": "info-circle"
}
```

---

### 11. Math Equation ⭐ NEW
Mathematical equation in LaTeX format

**Required Fields:**
- `content` (string) - LaTeX math equation

**Optional Fields:**
- `display` (string) - Display mode ('inline' or 'block')
- `label` (string) - Equation label for referencing

**Example:**
```json
{
  "type": "math",
  "content": "E = mc^2",
  "display": "block",
  "label": "eq:einstein"
}
```

**Common LaTeX Examples:**
```latex
# Inline equation
x^2 + y^2 = z^2

# Fraction
\frac{a}{b}

# Square root
\sqrt{x}

# Summation
\sum_{i=1}^{n} i

# Integral
\int_{a}^{b} f(x) dx

# Matrix
\begin{matrix} a & b \\ c & d \end{matrix}
```

---

### 12. Mermaid Diagram ⭐ NEW
Mermaid diagram (flowchart, sequence, gantt, etc.)

**Required Fields:**
- `content` (string) - Mermaid diagram code

**Optional Fields:**
- `title` (string) - Diagram title
- `theme` (string) - Theme ('default', 'dark', 'forest', 'neutral')

**Example:**
```json
{
  "type": "mermaid",
  "content": "graph TD\n    A[Start] --> B[Process]\n    B --> C[End]",
  "title": "Flow Diagram",
  "theme": "default"
}
```

**Mermaid Diagram Types:**

**Flowchart:**
```mermaid
graph TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Option 1]
    B -->|No| D[Option 2]
    C --> E[End]
    D --> E
```

**Sequence Diagram:**
```mermaid
sequenceDiagram
    Alice->>John: Hello John!
    John-->>Alice: Hi Alice!
```

**Gantt Chart:**
```mermaid
gantt
    title Project Schedule
    section Phase 1
    Design           :a1, 2024-01-01, 30d
    Development      :a2, after a1, 45d
```

**Class Diagram:**
```mermaid
classDiagram
    class Animal {
        +String name
        +makeSound()
    }
    class Dog {
        +bark()
    }
    Animal <|-- Dog
```

---

### 13. Table
Data table with headers and rows

**Required Fields:**
- `headers` (array of strings) - Table headers
- `rows` (array of arrays) - Table rows (each row must match header count)

**Optional Fields:**
- `caption` (string) - Table caption
- `striped` (boolean) - Alternating row colors

**Example:**
```json
{
  "type": "table",
  "headers": ["Name", "Age", "City"],
  "rows": [
    ["Alice", "25", "New York"],
    ["Bob", "30", "San Francisco"]
  ],
  "caption": "User Data",
  "striped": true
}
```

---

## API Function

### Get Supported Content Blocks

**Endpoint:** `get_supported_content_blocks`

**Authentication:** Not required (public)

**Request:**
```json
{
  "data": {}
}
```

**Response:**
```json
{
  "success": true,
  "contentBlocks": [
    {
      "type": "text",
      "name": "Text",
      "description": "Plain text paragraph",
      "requiredFields": ["content"],
      "optionalFields": ["alignment"],
      "example": { ... }
    },
    ...
  ],
  "totalTypes": 13
}
```

**curl Example:**
```bash
curl -X POST 'http://localhost:5001/PROJECT_ID/us-central1/get_supported_content_blocks' \
  -H 'Content-Type: application/json' \
  -d '{"data": {}}'
```

---

## Validation

All content blocks are validated when creating or updating a topic:

1. **Type validation** - Must be one of the 13 supported types
2. **Required fields** - All required fields must be present
3. **Field-specific validation**:
   - Heading level must be 1-6
   - List type must be 'ordered' or 'unordered'
   - Callout variant must be 'info', 'warning', 'error', or 'success'
   - Math display must be 'inline' or 'block'
   - Table rows must match header column count

**Error Example:**
```json
{
  "error": "Content block 3: Heading level must be between 1 and 6"
}
```

---

## Complete Topic Example

Here's a complete topic with multiple content block types:

```json
{
  "title": "Introduction to Quantum Computing",
  "description": "Learn the basics of quantum computing",
  "contentBlocks": [
    {
      "type": "heading",
      "content": "What is Quantum Computing?",
      "level": 2
    },
    {
      "type": "text",
      "content": "Quantum computing leverages quantum mechanics principles..."
    },
    {
      "type": "callout",
      "content": "Quantum computers can solve certain problems exponentially faster!",
      "variant": "info",
      "title": "Key Point"
    },
    {
      "type": "heading",
      "content": "Schrödinger Equation",
      "level": 3
    },
    {
      "type": "math",
      "content": "i\\hbar\\frac{\\partial}{\\partial t}\\Psi = \\hat{H}\\Psi",
      "display": "block",
      "label": "eq:schrodinger"
    },
    {
      "type": "heading",
      "content": "Quantum Circuit Example",
      "level": 3
    },
    {
      "type": "mermaid",
      "content": "graph LR\n    Q[Qubit] --> H[Hadamard]\n    H --> M[Measure]",
      "title": "Simple Quantum Circuit"
    },
    {
      "type": "code",
      "content": "# Create a quantum circuit\nqc = QuantumCircuit(1, 1)\nqc.h(0)  # Apply Hadamard gate\nqc.measure(0, 0)",
      "language": "python",
      "fileName": "quantum_circuit.py"
    }
  ],
  "tags": ["quantum", "physics", "computing"],
  "readTimeMinutes": 10
}
```

---

## Best Practices

1. **Use appropriate block types** - Choose the right block type for your content
2. **Provide alt text** - Always include alt text for images for accessibility
3. **Keep math readable** - Use block display for complex equations
4. **Test diagrams** - Verify mermaid syntax before creating topics
5. **Table formatting** - Ensure all rows have the same number of columns
6. **Code language** - Specify the programming language for proper highlighting
7. **Callout variants** - Use appropriate variants (info/warning/error/success)

---

## Future Enhancements

Potential future content block types:
- Audio embed
- File download
- Interactive quiz/poll
- Embedded iframe
- Collapsible section
- Timeline
- Comparison table
