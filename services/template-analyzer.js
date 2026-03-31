'use strict';

const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

// Placeholder patterns to detect
const PLACEHOLDER_PATTERNS = [
  { regex: /<<([^>>]+)>>/g, name: 'angle' },           // <<Name>>
  { regex: /\{\{([^}]+)\}\}/g, name: 'brace' },        // {{Name}}
  { regex: /\{([^}]+)\}/g, name: 'curly' },            // {Name}
  { regex: /%([^%]+)%/g, name: 'percent' }             // %Name%
];

/**
 * Detect all placeholders in a docx file
 * @param {string} templatePath - Path to the .docx file
 * @returns {string[]} Array of unique placeholder names
 */
function detectPlaceholders(templatePath) {
  try {
    const content = fs.readFileSync(templatePath);
    const zip = new PizZip(content);
    const docXml = zip.file('word/document.xml');

    if (!docXml) {
      return [];
    }

    const xml = docXml.asText();
    const placeholders = new Set();

    for (const pattern of PLACEHOLDER_PATTERNS) {
      let match;
      // Reset regex state
      pattern.regex.lastIndex = 0;

      while ((match = pattern.regex.exec(xml)) !== null) {
        // Trim whitespace and store
        placeholders.add(match[1].trim());
      }
    }

    return Array.from(placeholders);
  } catch (err) {
    console.error('Error detecting placeholders:', err);
    return [];
  }
}

/**
 * Get placeholders for a specific template
 * @param {string} templateName - Name of the template (e.g., 'sow', 'proposal')
 * @returns {object} Object with template name and placeholders with status
 */
function getTemplatePlaceholders(templateName) {
  const templateMap = {
    'sow': 'sow-template.docx',
    'proposal': 'proposal-template.docx',
    'proposal-zh': 'proposal-template-zh.docx',
    'closure': 'closure-template.docx',
    'status': 'status-template.xlsm',
    'quality': 'quality-template.docx',
    'risk': 'risk-template.docx',
    'rapid': 'rapid-template.docx'
  };

  const filename = templateMap[templateName];
  if (!filename) {
    return { template: templateName, placeholders: [], error: 'Unknown template' };
  }

  const templatePath = path.join(__dirname, '..', 'templates', filename);

  if (!fs.existsSync(templatePath)) {
    return { template: templateName, filename, placeholders: [], error: 'Template not found' };
  }

  const placeholders = detectPlaceholders(templatePath);

  // Map known form fields to placeholders
  const fieldMapping = {
    'Company': 'mapped',
    'Pursuit.Title': 'mapped',
    'Due Date': 'mapped',
    'ClientContact': 'unmapped',
    'ClientEmail': 'unmapped',
    'ProjectDescription': 'unmapped',
    'StartDate': 'unmapped',
    'EndDate': 'unmapped',
    'Budget': 'unmapped',
    'Currency': 'unmapped',
    'ProjectManager': 'unmapped',
    'Deliverables': 'unmapped',
    'Assumptions': 'unmapped',
    'Risks': 'unmapped'
  };

  const placeholdersWithStatus = placeholders.map(name => ({
    name,
    status: fieldMapping[name] || 'unmapped'
  }));

  return {
    template: templateName,
    filename,
    placeholders: placeholdersWithStatus
  };
}

/**
 * Get placeholders for all available templates
 * @returns {object[]} Array of template placeholder info
 */
function getAllTemplatePlaceholders() {
  const templates = ['sow', 'proposal', 'proposal-zh', 'closure', 'quality', 'risk', 'rapid'];

  return templates.map(name => getTemplatePlaceholders(name));
}

module.exports = {
  detectPlaceholders,
  getTemplatePlaceholders,
  getAllTemplatePlaceholders,
  PLACEHOLDER_PATTERNS
};
