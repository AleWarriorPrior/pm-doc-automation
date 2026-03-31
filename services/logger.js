'use strict';

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'logs');
const ERROR_LOG = path.join(LOG_DIR, 'error.log');

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function formatTimestamp() {
  return new Date().toISOString();
}

function logError(context, message, details) {
  ensureLogDir();
  const entry = {
    timestamp: formatTimestamp(),
    context,
    message,
    details: details || null
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(ERROR_LOG, line);
  console.error(`[ERROR] ${context}: ${message}`, details || '');
}

function logInfo(context, message) {
  ensureLogDir();
  const entry = {
    timestamp: formatTimestamp(),
    context,
    message
  };
  const line = JSON.stringify(entry) + '\n';
  fs.appendFileSync(path.join(LOG_DIR, 'info.log'), line);
}

module.exports = {
  logError,
  logInfo
};
