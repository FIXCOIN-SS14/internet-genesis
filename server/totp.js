'use strict';
/* TOTP (Google Authenticator): 6 цифр, SHA-1, 30 секунд.
   Секрет хранится только на сервере; добавь его в Google Authenticator
   (приложение синхронизируется с твоим Google-аккаунтом). */
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const b of buf) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str) {
  const s = String(str).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, value = 0;
  const out = [];
  for (const ch of s) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateSecret(bytes = 20) {
  return base32Encode(crypto.randomBytes(bytes));
}

function hotp(secret, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac('sha1', base32Decode(secret)).update(buf).digest();
  const off = mac[mac.length - 1] & 0x0f;
  const num = ((mac[off] & 0x7f) << 24) |
    ((mac[off + 1] & 0xff) << 16) |
    ((mac[off + 2] & 0xff) << 8) |
    (mac[off + 3] & 0xff);
  return String(num % 1e6).padStart(6, '0');
}

function totp(secret, time = Date.now(), step = 30) {
  return hotp(secret, Math.floor(time / 1000 / step));
}

function verify(secret, token, window = 1, time = Date.now(), step = 30) {
  const t = String(token || '').replace(/\D/g, '').slice(0, 6);
  if (t.length !== 6 || !secret) return false;
  const counter = Math.floor(time / 1000 / step);
  for (let i = -window; i <= window; i++) {
    const expected = hotp(secret, counter + i);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(t))) return true;
  }
  return false;
}

function otpauthURL(email, secret, issuer = 'Internet Genesis') {
  const label = encodeURIComponent(`${issuer}:${email || 'owner'}`);
  const q = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30'
  });
  return `otpauth://totp/${label}?${q.toString()}`;
}

async function qrDataURL(text) {
  try {
    const QRCode = require('qrcode');
    return await QRCode.toDataURL(text, { margin: 1, width: 260, errorCorrectionLevel: 'M' });
  } catch (e) {
    return '';
  }
}

module.exports = { generateSecret, totp, verify, otpauthURL, qrDataURL, base32Encode, base32Decode };
