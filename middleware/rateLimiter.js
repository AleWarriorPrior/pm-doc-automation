'use strict';

// In-memory rate limiter for AI endpoints
// 10 requests per minute per IP
const rateLimit = new Map();
const WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS = 10;

/**
 * Rate limiting middleware for AI endpoints
 * Limits to 10 requests per minute per IP address
 */
function aiRateLimiter(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();

  // Clean up old entries periodically
  if (rateLimit.size > 1000) {
    for (const [key, record] of rateLimit.entries()) {
      if (now > record.resetTime) {
        rateLimit.delete(key);
      }
    }
  }

  const record = rateLimit.get(ip);

  if (!record || now > record.resetTime) {
    // New window
    rateLimit.set(ip, { count: 1, resetTime: now + WINDOW_MS });
    return next();
  }

  if (record.count >= MAX_REQUESTS) {
    const retryAfter = Math.ceil((record.resetTime - now) / 1000);
    res.set('Retry-After', retryAfter.toString());
    return res.status(429).json({
      success: false,
      error: 'Rate limit exceeded. Please wait before making more AI requests.',
      retryAfter: retryAfter
    });
  }

  record.count++;
  next();
}

/**
 * Get current rate limit status for an IP
 * @param {string} ip - IP address
 * @returns {object} Rate limit status
 */
function getRateLimitStatus(ip) {
  const now = Date.now();
  const record = rateLimit.get(ip);

  if (!record || now > record.resetTime) {
    return {
      remaining: MAX_REQUESTS,
      resetIn: 0
    };
  }

  return {
    remaining: Math.max(0, MAX_REQUESTS - record.count),
    resetIn: Math.ceil((record.resetTime - now) / 1000)
  };
}

module.exports = {
  aiRateLimiter,
  getRateLimitStatus,
  MAX_REQUESTS,
  WINDOW_MS
};
