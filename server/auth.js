'use strict';
/* Пароли, cookie-сессии и простой rate-limit. */
const crypto = require('crypto');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(v) {
  return String(v || '').trim().toLowerCase();
}
function validEmail(v) {
  return EMAIL_RE.test(v) && v.length <= 160;
}
function validPassword(v) {
  return typeof v === 'string' && v.length >= 8 && v.length <= 200;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHex) {
  try {
    const got = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const exp = Buffer.from(expectedHex, 'hex');
    return got.length === exp.length && crypto.timingSafeEqual(got, exp);
  } catch (_) {
    return false;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) {
      try { out[k] = decodeURIComponent(v); } catch (_) { out[k] = v; }
    }
  }
  return out;
}

function isHttps(req) {
  if (process.env.IG_BEHIND_PROXY === '1') {
    return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  }
  return false;
}

function setSessionCookie(req, res, token, maxAgeSec) {
  const parts = [
    `ig_session=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}
function clearSessionCookie(req, res) {
  const parts = ['ig_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.map = new Map();
  }
  check(key) {
    const t = Date.now();
    let e = this.map.get(key);
    if (!e || e.reset < t) {
      e = { count: 0, reset: t + this.windowMs };
      this.map.set(key, e);
    }
    e.count++;
    if (this.map.size > 5000) {
      for (const [k, v] of this.map) if (v.reset < t) this.map.delete(k);
    }
    return e.count <= this.limit;
  }
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // curl / нативные клиенты
  try {
    const o = new URL(origin);
    return o.host === req.headers.host;
  } catch (_) {
    return false;
  }
}

module.exports = {
  normalizeEmail, validEmail, validPassword,
  hashPassword, verifyPassword,
  parseCookies, setSessionCookie, clearSessionCookie,
  isHttps, RateLimiter, sameOrigin
};
