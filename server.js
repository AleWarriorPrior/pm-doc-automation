'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

const app = express();
const PORT = 3000;

const aiService = require('./services/ai-service');
const templateAnalyzer = require('./services/template-analyzer');
const { aiRateLimiter } = require('./middleware/rateLimiter');
const { logError } = require('./services/logger');

app.use(express.json());

app.get('/settings', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'settings.html'));
});

app.use(express.static('public'));

// Template mapping by document type
const TEMPLATE_MAP = {
  'sow': 'sow-template.docx',
  'proposal': 'proposal-template.docx',
  'proposal-zh': 'proposal-template-zh.docx',
  'closure': 'closure-template.docx',
  'status': 'status-template.xlsm',
  'quality': 'quality-template.docx',
  'risk': 'risk-template.docx',
  'rapid': 'rapid-template.docx'
};

function generateFromTemplate(templatePath, outputPath, data) {
  const content = fs.readFileSync(templatePath, 'binary');
  const zip = new PizZip(content);
  const docXml = zip.file('word/document.xml');
  let xml = docXml.asText();

  Object.entries(data).forEach(([key, value]) => {
    const encodedPlaceholder = `&lt;&lt;${key}&gt;&gt;`;
    xml = xml.split(encodedPlaceholder).join(value || '');
  });

  zip.file('word/document.xml', xml);
  const buf = zip.generate({ type: 'nodebuffer' });
  fs.writeFileSync(outputPath, buf);
  return outputPath;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const months = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function sanitizeFilename(name) {
  return (name || 'project').replace(/[^a-zA-Z0-9-_]/g, '-').substring(0, 50);
}

// POST /api/generate - Generate document with current fields
app.post('/api/generate', (req, res) => {
  const body = req.body;
  const documentType = body.documentType || 'sow';
  const templateFile = TEMPLATE_MAP[documentType];

  if (!templateFile) {
    return res.status(400).json({
      success: false,
      error: `Unknown document type: ${documentType}`
    });
  }

  const templatePath = path.join(__dirname, 'templates', templateFile);
  if (!fs.existsSync(templatePath)) {
    return res.status(400).json({
      success: false,
      error: `Template not found: ${templateFile}`
    });
  }

  const outputDir = path.join(__dirname, 'output', Date.now().toString());
  fs.mkdirSync(outputDir, { recursive: true });

  const safeName = sanitizeFilename(body['Pursuit.Title'] || body.Company || 'project');
  const ext = path.extname(templateFile);
  const outputPath = path.join(outputDir, `${safeName}-${documentType}${ext}`);

  const data = {
    'Company': body.Company || body.ClientName || '',
    'Pursuit.Title': body.projectTitle || body['Pursuit.Title'] || '',
    'Due Date': formatDate(body.dueDate || body['Due Date']),
    'ClientContact': body.clientContact || '',
    'ClientEmail': body.clientEmail || '',
    'ProjectDescription': body.projectDescription || '',
    'StartDate': formatDate(body.startDate || body['StartDate']),
    'EndDate': formatDate(body.endDate || body['EndDate']),
    'Budget': body.budget || '',
    'Currency': body.currency || 'USD',
    'ProjectManager': body.projectManager || '',
    'Deliverables': body.deliverables || '',
    'Assumptions': body.assumptions || '',
    'Risks': body.risks || ''
  };

  try {
    generateFromTemplate(templatePath, outputPath, data);
    res.json({
      success: true,
      files: [{ name: path.basename(outputPath), type: documentType }],
      downloadUrl: `/api/download/${path.basename(outputDir)}/${path.basename(outputPath)}`
    });
  } catch (err) {
    logError('generate', err.message, { documentType, templateFile });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/download/:dir/:file - Download generated file
app.get('/api/download/:dir/:file', (req, res) => {
  const filePath = path.join(__dirname, 'output', req.params.dir, req.params.file);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

// GET /api/config/ai - Get AI configuration
app.get('/api/config/ai', (req, res) => {
  res.json({ success: true, config: aiService.getConfig() });
});

// POST /api/config/ai - Save AI configuration
app.post('/api/config/ai', (req, res) => {
  const { baseUrl, apiKey, defaultModel } = req.body;

  if (!apiKey || typeof apiKey !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'API key is required'
    });
  }

  try {
    const config = aiService.saveConfig({ baseUrl, apiKey, defaultModel });
    res.json({ success: true, config });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/generate - Generate AI content (rate limited)
app.post('/api/ai/generate', aiRateLimiter, async (req, res) => {
  const { field, context, model } = req.body;

  if (!field) {
    return res.status(400).json({
      success: false,
      error: 'Field name is required'
    });
  }

  try {
    const content = await aiService.generateContent(field, context, model);
    res.json({ success: true, content });
  } catch (err) {
    logError('ai-generate', err.message, { field });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/refine - Refine content (rate limited)
app.post('/api/ai/refine', aiRateLimiter, async (req, res) => {
  const { field, currentContent, refinementType, model } = req.body;

  if (!field || !currentContent || !refinementType) {
    return res.status(400).json({
      success: false,
      error: 'Field, currentContent, and refinementType are required'
    });
  }

  const validTypes = ['more_formal', 'shorter', 'more_detailed', 'fix_grammar'];
  if (!validTypes.includes(refinementType)) {
    return res.status(400).json({
      success: false,
      error: `Invalid refinement type. Valid: ${validTypes.join(', ')}`
    });
  }

  try {
    const content = await aiService.refineContent(field, currentContent, refinementType, model);
    res.json({ success: true, content });
  } catch (err) {
    logError('ai-refine', err.message, { field, refinementType });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/templates/:name/placeholders - Get placeholders for a template
app.get('/api/templates/:name/placeholders', (req, res) => {
  const result = templateAnalyzer.getTemplatePlaceholders(req.params.name);
  res.json(result);
});

// GET /api/templates - List all available templates
app.get('/api/templates', (req, res) => {
  const templates = Object.keys(TEMPLATE_MAP).map(key => ({
    type: key,
    file: TEMPLATE_MAP[key]
  }));
  res.json({ success: true, templates });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Settings: http://localhost:${PORT}/settings`);
});
