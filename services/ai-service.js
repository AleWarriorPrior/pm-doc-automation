'use strict';

const fs = require('fs');
const path = require('path');
const { logError } = require('./logger');

// Load AI config
const configPath = path.join(__dirname, '..', 'config', 'ai-config.json');
let config = { baseUrl: 'https://aihubmix.com/v1', apiKey: '', defaultModel: 'gpt-4o' };

function loadConfig() {
  try {
    const data = fs.readFileSync(configPath, 'utf8');
    config = JSON.parse(data);
  } catch (err) {
    // Use defaults if file doesn't exist
  }
}

loadConfig();

// System prompt for PM assistant
const SYSTEM_PROMPT = `You are a professional project manager assistant. Generate clear, concise, and actionable project documentation content. Use professional language suitable for formal project management documents. Keep responses focused and practical.`;

// Field-specific prompt templates
const FIELD_PROMPTS = {
  ProjectDescription: (context) =>
    `Write a comprehensive project description for: "${context.projectTitle}" at ${context.company || 'the client organization'}. ` +
    `Include project scope, objectives, and key context. Keep it professional and suitable for a Statement of Work. ` +
    `Format as 2-3 paragraphs.`,

  Deliverables: (context) =>
    `List 5-8 key deliverables for a project titled "${context.projectTitle}". ` +
    `Be specific and measurable. Format as a bullet list with clear, actionable items.`,

  Assumptions: (context) =>
    `List common project assumptions for a project titled "${context.projectTitle}". ` +
    `Consider timeline, resources, dependencies, and external factors. ` +
    `Format as a bullet list with 5-7 items.`,

  Risks: (context) =>
    `Identify 5 common risks for a project titled "${context.projectTitle}". ` +
    `Include a brief description and potential impact for each. ` +
    `Format as a bullet list.`
};

/**
 * Generate content using AI
 * @param {string} field - Field name (ProjectDescription, Deliverables, etc.)
 * @param {object} context - Project context (company, projectTitle, etc.)
 * @param {string} model - Optional model override
 * @returns {Promise<string>} Generated content
 */
async function generateContent(field, context, model) {
  if (!config.apiKey) {
    throw new Error('AI API key not configured. Please configure in Settings.');
  }

  const normalizedField = field.charAt(0).toUpperCase() + field.slice(1);
  const promptTemplate = FIELD_PROMPTS[normalizedField];
  if (!promptTemplate) {
    throw new Error(`Unknown field: ${field}. Supported: projectDescription, deliverables, assumptions, risks`);
  }

  const userPrompt = promptTemplate(context);
  const modelToUse = model || config.defaultModel;

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: modelToUse,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1500
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    logError('ai-service', `API error ${response.status}`, { field, errorText });
    throw new Error(`AI API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

async function refineContent(field, currentContent, refinementType, model) {
  if (!config.apiKey) {
    throw new Error('AI API key not configured. Please configure in Settings.');
  }

  const refinementInstructions = {
    more_formal: 'Rewrite this content in a more formal, professional tone suitable for a business document. Maintain all the original information.',
    shorter: 'Make this content more concise while preserving the key points. Aim for about half the length.',
    more_detailed: 'Expand this content with more detail and specificity. Add examples where appropriate.',
    fix_grammar: 'Fix any grammar, spelling, or punctuation errors. Preserve the original meaning and tone.'
  };

  const instruction = refinementInstructions[refinementType] || refinementInstructions.more_formal;

  const userPrompt = `${instruction}\n\nOriginal content:\n${currentContent}`;

  const modelToUse = model || config.defaultModel;

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: modelToUse,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.5,
      max_tokens: 2000
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    logError('ai-service', `API error ${response.status}`, { field, refinementType, errorText });
    throw new Error(`AI API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/**
 * Get current AI configuration (without exposing API key)
 */
function getConfig() {
  return {
    provider: config.provider || 'openai-compatible',
    baseUrl: config.baseUrl,
    apiKey: config.apiKey ? '***' + config.apiKey.slice(-4) : '',
    defaultModel: config.defaultModel,
    isConfigured: !!config.apiKey
  };
}

/**
 * Save AI configuration
 */
function saveConfig(newConfig) {
  config = {
    provider: newConfig.provider || 'openai-compatible',
    baseUrl: newConfig.baseUrl || 'https://aihubmix.com/v1',
    apiKey: newConfig.apiKey || '',
    defaultModel: newConfig.defaultModel || 'gpt-4o'
  };

  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  return getConfig();
}

module.exports = {
  generateContent,
  refineContent,
  getConfig,
  saveConfig,
  FIELD_PROMPTS
};
