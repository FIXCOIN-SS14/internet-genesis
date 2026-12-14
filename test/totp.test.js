'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const totp = require('../server/totp');

test('base32 roundtrip', () => {
  const secret = totp.generateSecret();
  assert.match(secret, /^[A-Z2-7]+$/);
  const raw = totp.base32Decode(secret);
  assert.equal(totp.base32Encode(raw), secret);
});

test('TOTP code verifies in window and rejects bad', () => {
  const secret = totp.generateSecret();
  const now = Date.now();
  const code = totp.totp(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(totp.verify(secret, code, 1, now), true);
  assert.equal(totp.verify(secret, code, 1, now + 24 * 60 * 60 * 1000), false);
  assert.equal(totp.verify(secret, '000000', 0, now), code === '000000');
  const prev = totp.totp(secret, now - 30000);
  assert.equal(totp.verify(secret, prev, 1, now), true);
  const old = totp.totp(secret, now - 180000);
  assert.equal(totp.verify(secret, old, 1, now), false);
});

test('otpauth URL contains issuer and secret', () => {
  const secret = totp.generateSecret();
  const url = totp.otpauthURL('owner@example.com', secret);
  assert.match(url, /^otpauth:\/\/totp\//);
  assert.match(url, /secret=/);
  assert.match(url, /issuer=Internet\+Genesis/);
  assert.match(url, /digits=6/);
});
