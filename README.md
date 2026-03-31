# PM Document Automation Tool

Generates Insight project documents from a simple web form.

## How to Run

```bash
npm install
node server.js
```

Open http://localhost:3000 in your browser.

## How to Use

1. Fill in the form: Client Name, Project Title, Due Date
2. Click "Generate Documents"
3. Click "Download SOW" to get the .docx file

## Current Templates

- **SOW** — Statement of Work (Professional Services, AU)

## How It Works

The tool reads Insight's Word templates, finds placeholders like `<<Company>>`, and replaces them with your project data. The output is a standard .docx file you can open in Word.

## Adding More Templates

1. Copy the .docx template into the `templates/` folder
2. Note the placeholder names (e.g. `<<Client>>`, `<<Project Title>>`)
3. Update `server.js` to map form fields to template placeholders

## Files

```
├── server.js              Express server (API + static files)
├── generate.js            Standalone generator script
├── templates/
│   └── sow-template.docx  Insight SOW template
├── public/
│   └── index.html         Web form
├── output/                Generated documents land here
└── README.md
```
