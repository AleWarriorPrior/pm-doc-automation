# pm-doc-automation — Design Doc

> **Version**: 1.0  
> **Status**: Draft  
> **Last Updated**: 2026-03-31

## Overview

Expand `pm-doc-automation` with AI-powered content writing assistance and richer project metadata capture. Users can generate project management documents (SOWs, briefs, charters) with AI assistance, using their own AI provider (AIHubMix or compatible OpenAI endpoints).

---

## 1. AI Integration

### 1.1 AI Provider Configuration

**Storage**: `config/ai-config.json`

```json
{
  "provider": "openai-compatible",
  "baseUrl": "https://aihubmix.com/v1",
  "apiKey": "",
  "defaultModel": "gpt-4o"
}
```

| Field | Type | Description |
|---|---|---|
| `provider` | string | Always `"openai-compatible"` (extensible later) |
| `baseUrl` | string | API base URL (default: AIHubMix) |
| `apiKey` | string | Bearer token |
| `defaultModel` | string | Default model ID |

**Model Options** (recommended presets):
- `gpt-4o` — Fast, general purpose
- `gpt-4-turbo` — Higher capability
- `gpt-3.5-turbo` — Budget option

### 1.2 AI API Endpoint

**Route**: `POST /api/ai/generate`

**Request**:
```json
{
  "prompt": "string",
  "model": "string (optional)",
  "systemPrompt": "string (optional)"
}
```

**Response**:
```json
{
  "success": true,
  "content": "string"
}
```

**Error Response** (HTTP 400/500):
```json
{
  "success": false,
  "error": "string"
}
```

### 1.3 AI Service Implementation

**File**: `services/ai-service.js`

```javascript
const AI_BASE_URL = 'https://aihubmix.com/v1'; // default

async function generateWithAI(prompt, apiKey, baseUrl = AI_BASE_URL, model = 'gpt-4o') {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 2000
    })
  });

  if (!response.ok) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
```

### 1.4 Configuration UI

**Route**: `GET /settings` → `public/settings.html`

Settings form fields:
- API Base URL (text input, default: `https://aihubmix.com/v1`)
- API Key (password input)
- Default Model (dropdown: gpt-4o, gpt-4-turbo, gpt-3.5-turbo, Custom)

Settings persisted to `config/ai-config.json` via `POST /api/config/ai`.

---

## 2. Extended Input Fields

### 2.1 Document Type Selection

**New field**: Document Type (dropdown)

| Value | Template | Extensions |
|---|---|---|
| `sow` | SOW Template (AU) | .docx |
| `proposal` | Proposal Template | .docx |
| `proposal-zh` | Proposal Template (Simplified Chinese) | .docx |
| `closure` | Project Closure Report | .docx |
| `status` | Delivery Project Status Report | .xlsm |
| `quality` | Quality Management Plan | .docx |
| `risk` | Risk Management Plan | .docx |
| `rapid` | RAPID Initiation Document | .docx |

*Note: Kick-off Presentation (.pptx), Status Report (.xlsx), RAID Registers (.xlsm) — future phases.*

### 2.2 Extended Form Fields

**New input fields** added to `public/index.html`:

| Field | Type | Placeholder | Required |
|---|---|---|---|
| Client Contact Name | text | `<<ClientContact>>` | No |
| Client Email | email | `<<ClientEmail>>` | No |
| Project Description | textarea | `<<ProjectDescription>>` | Yes |
| Project Start Date | date | `<<StartDate>>` | No |
| Project End Date | date | `<<EndDate>>` | No |
| Budget | number | `<<Budget>>` | No |
| Currency | select | `<<Currency>>` | No |
| Project Manager | text | `<<ProjectManager>>` | No |
| Deliverables | textarea | `<<Deliverables>>` | No |
| Assumptions | textarea | `<<Assumptions>>` | No |
| Risks | textarea | `<<Risks>>` | No |

**Preserved existing fields**:
- Company / Client Name → `<<Company>>`
- Project Title → `<<Pursuit.Title>>`
- Due Date → `<<Due Date>>`

### 2.3 Field Mapping (Server-Side)

**File**: `server.js` — `POST /api/generate`

```javascript
const data = {
  'Company': req.body.company || req.body.ClientName || '',
  'Pursuit.Title': req.body.projectTitle || '',
  'Due Date': req.body.dueDate || '',
  // New fields
  'ClientContact': req.body.clientContact || '',
  'ClientEmail': req.body.clientEmail || '',
  'ProjectDescription': req.body.projectDescription || '',
  'StartDate': req.body.startDate || '',
  'EndDate': req.body.endDate || '',
  'Budget': req.body.budget || '',
  'Currency': req.body.currency || 'USD',
  'ProjectManager': req.body.projectManager || '',
  'Deliverables': req.body.deliverables || '',
  'Assumptions': req.body.assumptions || '',
  'Risks': req.body.risks || ''
};
```

---

## 3. AI Writing Assistant

### 3.1 Inline AI Assistance

**UI**: Two AI action buttons next to each text field

```
┌─────────────────────────────────────────────┐
│ Project Description                          │
│ ┌─────────────────────────────────────────┐  │
│ │                                         │  │
│ │ [                              ]        │  │
│ └─────────────────────────────────────────┘  │
│                      [✨ Generate] [🔄 Refine] │
│                      [📋 Use Suggestion]      │
└─────────────────────────────────────────────┘
```

**Actions**:
- **Generate**: Creates new content based on project context (other form fields)
- **Refine**: Improves existing text in the field (sends current content + refinement goal)

**Flow** (Generate):
1. User clicks "Generate"
2. Loading spinner replaces button
3. `POST /api/ai/generate` with field-specific prompt + project context
4. AI suggestion appears in preview panel below the field
5. User clicks "Use Suggestion" to populate field, or "Cancel" to dismiss

**Flow** (Refine):
1. User clicks "Refine" (enabled only when field has content)
2. Modal/popover asks: "How should I refine this?" (options: Make it more formal, Shorter, More detailed, Fix grammar)
3. `POST /api/ai/refine` with current content + refinement type
4. AI suggestion appears in preview panel
5. User clicks "Use Suggestion" to replace field content

### 3.2 AI API Endpoints

**Route**: `POST /api/ai/generate`

Generate new content based on form context.

```json
// Request
{
  "field": "projectDescription",
  "context": {
    "company": "Acme Corp",
    "projectTitle": "CRM Integration",
    "documentType": "sow"
  }
}

// Response
{
  "success": true,
  "content": "string"
}
```

**Route**: `POST /api/ai/refine`

Refine existing content with a goal.

```json
// Request
{
  "field": "projectDescription",
  "currentContent": "string",
  "refinementType": "more_formal" | "shorter" | "more_detailed" | "fix_grammar"
}

// Response
{
  "success": true,
  "content": "string"
}
```

### 3.2 AI Prompt Templates

**System Prompt** (constant):
```
You are a professional project manager assistant. Generate clear, concise, 
and actionable project documentation content. Use professional language 
suitable for formal project management documents.
```

**Field-Specific Prompts**:

| Field | User Prompt Template |
|---|---|
| Project Description | `Write a comprehensive project description for: <<projectTitle>> at <<company>>. Include project scope, objectives, and key context.` |
| Deliverables | `List 5-8 key deliverables for a project titled "<<projectTitle>>". Be specific and measurable.` |
| Assumptions | `List common project assumptions for a <<industry/type>> project. Consider timeline, resources, dependencies, and external factors.` |
| Risks | `Identify 5 common risks for a <<projectTitle>> project. Include description and potential impact for each.` |

---

## 4. Document Generation Enhancement

### 4.1 Template Selection by Document Type

**New logic**: Document type determines which template to use.

```javascript
const TEMPLATE_MAP = {
  'sow': 'templates/sow-template.docx',
  'proposal': 'templates/proposal-template.docx',
  'proposal-zh': 'templates/proposal-template-zh.docx',
  'closure': 'templates/closure-template.docx',
  'status': 'templates/status-template.xlsm',
  'quality': 'templates/quality-template.docx',
  'risk': 'templates/risk-template.docx',
  'rapid': 'templates/rapid-template.docx'
};
```

### 4.2 Output Filename Convention

**Format**: `{project-name}-{document-type}-{timestamp}.{ext}`

**Examples**:
- `acme-crm-proposal-20260331.docx`
- `tech-startup-sow-20260331.docx`

---

## 5. File Structure

```
pm-doc-automation/
├── server.js                 # Express server (extended)
├── generate.js               # CLI generator (unchanged)
├── config/
│   └── ai-config.json         # AI provider configuration (NEW)
├── services/
│   └── ai-service.js          # AI API client (NEW)
├── public/
│   ├── index.html             # Main form (redesigned)
│   ├── settings.html          # AI settings page (NEW)
│   └── css/
│       └── style.css          # Shared styles (NEW)
├── templates/                 # Existing .docx templates
├── pm_references/             # Source templates (reference only)
├── output/                    # Generated files (gitignored)
└── package.json
```

---

## 6. API Routes Summary

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/generate` | Generate document with current fields |
| `GET` | `/api/download/:dir/:file` | Download generated file |
| `GET` | `/api/config/ai` | Get AI configuration |
| `POST` | `/api/config/ai` | Save AI configuration |
| `POST` | `/api/ai/generate` | Generate AI content for a field (rate limited: 10/min) |
| `POST` | `/api/ai/refine` | Refine existing content (rate limited: 10/min) |
| `GET` | `/api/templates/:name/placeholders` | Get detected placeholders for a template |
| `GET` | `/settings` | Serve settings page |

---

## 7. Security Considerations

- [ ] API key stored server-side only (never exposed to client)
- [ ] Input sanitization on all user inputs before AI prompts
- [x] Rate limiting: 10 requests/minute per IP for AI endpoints
- [ ] AI prompts bounded to prevent prompt injection
- [ ] Config file excluded from version control (add to .gitignore if not present)

### 7.1 Rate Limiting Implementation

**File**: `middleware/rateLimiter.js`

```javascript
const rateLimit = new Map(); // IP -> { count, resetTime }

function aiRateLimiter(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  const maxRequests = 10;
  
  const record = rateLimit.get(ip);
  
  if (!record || now > record.resetTime) {
    rateLimit.set(ip, { count: 1, resetTime: now + windowMs });
    return next();
  }
  
  if (record.count >= maxRequests) {
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded. Please wait before making more requests.'
    });
  }
  
  record.count++;
  next();
}
```

---

## 8. Future Phases

### Phase 2 (This Implementation)
- **Excel generation**: Status Report (.xlsx/.xlsm), RAID Registers (.xlsm) using `exceljs`
- **PowerPoint generation**: Kick-off Presentation (.pptx) using `pptxgenjs`
- **Placeholder detection**: Auto-detect placeholders from any template
- **Template analyzer UI**: Settings page shows placeholder mapping

---

## 9. Acceptance Criteria

- [ ] User can configure AI provider URL, API key, and default model
- [ ] AI "Generate" creates content for text fields based on project context
- [ ] AI "Refine" improves existing field content (4 refinement types)
- [ ] Rate limiting: 10 AI requests/minute per IP, returns 429 when exceeded
- [ ] All new fields are saved to generated documents with correct placeholders
- [ ] Document type selector generates the appropriate template
- [ ] Settings page persists configuration to `config/ai-config.json`
- [ ] Placeholder detection auto-finds `<<Name>>`, `{{Name}}`, `{Name}`, `%Name%` patterns
- [ ] Settings page shows template placeholders with unmapped field highlighting
- [ ] API errors return user-friendly error messages
- [ ] Form validates required fields before submission

---

## Appendix A: Existing Placeholders in Templates

| Template | Known Placeholders |
|---|---|
| SOW Template (AU) | `<<Company>>`, `<<Pursuit.Title>>`, `<<Due Date>>` |
| Proposal Template | `<<Company>>`, `<<Pursuit.Title>>`, `<<Due Date>>` |

### 4.3 Placeholder Detection & Template Analysis

**File**: `services/template-analyzer.js`

Automatically detect placeholders from any uploaded or existing template.

```javascript
const PLACEHOLDER_PATTERNS = [
  /<<([^>>]+)>>>/g,           // <<Name>>
  /\{\{([^}]+)\}\}/g,         // {{Name}}
  /\{([^}]+)\}/g,            // {Name}
  /%([^%]+)%/g               // %Name%
];

function detectPlaceholders(docxPath) {
  // Extract word/document.xml from docx
  // Scan for all placeholder patterns
  // Return unique placeholder names
  return ['Company', 'Pursuit.Title', 'Due Date', ...];
}

function getTemplatePlaceholders(templatePath) {
  const zip = PizZip.load(fs.readFileSync(templatePath));
  const documentXml = zip.file('word/document.xml').asText();
  
  const placeholders = new Set();
  for (const pattern of PLACEHOLDER_PATTERNS) {
    let match;
    while ((match = pattern.exec(documentXml)) !== null) {
      placeholders.add(match[1].trim());
    }
  }
  return Array.from(placeholders);
}
```

**Route**: `GET /api/templates/:name/placeholders`

Returns detected placeholders for a template.

```json
{
  "template": "sow-template.docx",
  "placeholders": [
    { "name": "Company", "status": "mapped" },
    { "name": "Pursuit.Title", "status": "mapped" },
    { "name": "Due Date", "status": "mapped" },
    { "name": "Budget", "status": "unmapped" }
  ]
}
```

**UI Enhancement**: 
- Settings page shows template placeholders with field mapping
- Unmapped placeholders highlighted in yellow
- Auto-suggest field mapping based on placeholder name similarity

### 4.4 Supported File Formats (Phase 2)

| Format | Library | Route |
|---|---|---|
| `.docx` | PizZip + docxtemplater | Existing |
| `.xlsx` | exceljs | `POST /api/generate/excel` |
| `.xlsm` | exceljs | `POST /api/generate/excel` |
| `.pptx` | pptxgenjs | `POST /api/generate/pptx` |

**Note**: Kick-off Presentation (.pptx), Status Report (.xlsm), RAID Registers (.xlsm) require Phase 2 implementation.
