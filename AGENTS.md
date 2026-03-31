# AGENTS.md — pm-doc-automation

## Project Overview

A Node.js web app that generates Insight project documents (SOWs) from Word templates via a browser form. Uses **Express 5** as the server, **PizZip/docxtemplater** for .docx manipulation, and vanilla HTML/CSS/JS for the frontend.

## Quick Commands

| Action | Command |
|---|---|
| Install deps | `npm install` |
| Start server | `node server.js` |
| Run standalone generator | `node generate.js` |
| Run tests | **None configured** — `npm test` is a placeholder |
| Lint | **None configured** (no ESLint/Prettier) |
| Dev server | `node server.js` (serves on `http://localhost:3000`) |

The server auto-serves static files from `public/` and generated docs land in `output/`.

## Architecture

```
server.js          Express server: POST /api/generate, GET /api/download/:dir/:file
generate.js        Standalone script for CLI-based doc generation
public/index.html  Single-page form (Client Name, Project Title, Due Date)
templates/         .docx templates with <<Placeholder>> markers
output/            Generated .docx files (gitignored)
```

### Key Flow
1. Frontend POSTs form data as JSON to `/api/generate`
2. `server.js` calls `generateFromTemplate()` — reads template XML via PizZip, does string replacement on `<<key>>` placeholders, writes new .docx
3. Response includes a download URL pointing to `/api/download/:dir/:file`

### Template Placeholders
Templates use `<<PlaceholderName>>` format in `word/document.xml`. Map form field names to placeholders in the `data` object passed to `generateFromTemplate()`. Current fields: `Company`, `Pursuit.Title`, `Due Date`.

## Code Style

- **Module system**: CommonJS (`require`/`module.exports`). No ESM.
- **No TypeScript** — plain `.js` files only.
- **Formatting**: No enforced formatter. Use 2-space indentation, single quotes, semicolons.
- **Naming**: camelCase for variables/functions. Files use kebab-case or plain lowercase.
- **Inline styles**: Frontend CSS is inline in `index.html` (no external stylesheets).
- **Error handling**: `try/catch` around template generation. Return `{ success: false, error: ... }` JSON on failure with HTTP 500. Return 404 JSON when download file missing.
- **Imports**: Group Node built-ins first (`fs`, `path`), then third-party (`pizzip`, `express`).
- **No async/await in server** — all file I/O is synchronous (`readFileSync`, `writeFileSync`, `mkdirSync`). This is intentional for simplicity.

## Adding New Templates

1. Drop `.docx` into `templates/`
2. Identify `<<Placeholder>>` names inside the template's `word/document.xml`
3. Add a new route or extend the `data` object mapping in `server.js`
4. Update the form in `public/index.html` with matching input fields
5. Output filename convention: `{project-name}-{template-type}.docx`

## Constraints

- **No test framework** — if adding tests, consider `node:test` (built into Node 22) or add Jest/Vitest
- **No linter/formatter** — if adding, ESLint with the recommended config is a good fit for this style
- **Express 5** — be aware of differences from Express 4 (e.g., promises in route handlers are caught automatically)
- **Path traversal risk** — the download route joins user-supplied params directly. Validate/sanitize if exposing publicly
- **`output/` is gitignored** — generated files don't persist across deploys
- **Node >= 18** required (project uses features from modern Node; tested with v22)

## Common Tasks

**Add a new form field to an existing template:**
1. Edit `public/index.html` — add `<input>` with `name` matching the placeholder
2. Edit `server.js` `POST /api/generate` — the field is already passed via `req.body` automatically

**Debug template generation:**
- Run `node generate.js` to test standalone with hardcoded data
- Check `output/` for the generated .docx — open in Word to verify placeholder replacement
- If placeholders aren't replacing, inspect the template's `word/document.xml` (unzip the .docx) to verify exact placeholder strings
