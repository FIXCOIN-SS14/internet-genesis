'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server/index');
const totp = require('../server/totp');
const ym = require('../server/yoomoney');

let app, dir, base;

async function call(pathname, { method = 'GET', body, cookie, headers = {} } = {}) {
  const h = Object.assign({}, headers);
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  const res = await fetch(base + pathname, {
    method,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data, setCookie: res.headers.get('set-cookie') };
}
const cookieOf = r => String(r.setCookie || '').split(';')[0];

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-test-'));
  app = createApp({ dataDir: dir, edition: 'yoomoney' });
  const r = await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${r.port}`;
});

after(async () => {
  if (app) await app.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
});

test('registration, login, validation and sessions', async () => {
  let r = await call('/api/auth/register', { method: 'POST', body: { email: 'bad', password: '123' } });
  assert.equal(r.status, 400);

  r = await call('/api/auth/register', { method: 'POST', body: { email: 'owner@example.com', password: 'password123' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.email, 'owner@example.com');
  const cookie = cookieOf(r);
  assert.match(cookie, /^ig_session=/);

  r = await call('/api/auth/register', { method: 'POST', body: { email: 'owner@example.com', password: 'password123' } });
  assert.equal(r.status, 409);

  r = await call('/api/auth/login', { method: 'POST', body: { email: 'owner@example.com', password: 'wrongpass' } });
  assert.equal(r.status, 401);

  r = await call('/api/auth/login', { method: 'POST', body: { email: 'owner@example.com', password: 'password123' } });
  assert.equal(r.status, 200);
  const cookie2 = cookieOf(r);

  r = await call('/api/me', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.email, 'owner@example.com');
  assert.equal(r.data.user.isOwner, false);

  r = await call('/api/auth/logout', { method: 'POST', cookie: cookie2 });
  assert.equal(r.status, 200);
  r = await call('/api/me', { cookie: cookie2 });
  assert.equal(r.data.user, null);
});

test('cloud save and demo purchase', async () => {
  const reg = await call('/api/auth/register', { method: 'POST', body: { email: 'buyer@example.com', password: 'password123' } });
  assert.equal(reg.status, 200);
  const cookie = cookieOf(reg);

  const save = { users: 1234, cr: 500, mods: { 0: { id: 0, t: 'internet', x: 0, y: 0, l: [] } } };
  let r = await call('/api/save', { method: 'PUT', body: { save }, cookie });
  assert.equal(r.status, 200);
  r = await call('/api/save', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.save.users, 1234);

  r = await call('/api/shop', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.products.length, 4);
  assert.equal(r.data.paymentDemo, true);

  r = await call('/api/shop/buy', { method: 'POST', body: { productId: 'network' }, cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.demo, true);
  const orderId = r.data.orderId;

  r = await call('/api/payments/mock/' + orderId + '/pay', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.products.includes('network'));

  r = await call('/api/me', { cookie });
  assert.ok(r.data.user.products.includes('network'));
  assert.equal(r.data.user.hasSave, true);

  r = await call('/api/shop/buy', { method: 'POST', body: { productId: 'network' }, cookie });
  assert.equal(r.status, 409);
});

test('owner TOTP, dev access and gated QR', async () => {
  const reg = await call('/api/auth/register', { method: 'POST', body: { email: 'root@example.com', password: 'password123' } });
  assert.equal(reg.status, 200);
  const cookie = cookieOf(reg);

  let r = await call('/api/owner/bind', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.secret);
  assert.match(r.data.otpauth, /^otpauth:\/\//);

  r = await call('/api/dev/state', { cookie });
  assert.equal(r.data.isOwner, true);
  assert.equal(r.data.totpConfigured, true);
  assert.equal(r.data.totpEnrolled, false);
  assert.equal(r.data.devActive, false);

  r = await call('/api/dev/verify', { method: 'POST', body: { code: '000000' }, cookie });
  assert.ok(r.status === 401 || r.status === 429);

  const code = totp.totp(app.config.totpSecret);
  r = await call('/api/dev/verify', { method: 'POST', body: { code }, cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.devUntil > Date.now());

  r = await call('/api/dev/state', { cookie });
  assert.equal(r.data.devActive, true);
  assert.equal(r.data.totpEnrolled, true);

  r = await call('/api/dev/grant-all', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.products.length, 4);
  r = await call('/api/me', { cookie });
  assert.equal(r.data.user.devAll, true);
  assert.equal(r.data.user.products.length, 4);

  r = await call('/api/dev/revoke-all', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.products.length, 0);

  /* QR скрыт после первого подтверждения, если нет активной dev-сессии */
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'root@example.com', password: 'password123' } });
  const fresh = cookieOf(login);
  r = await call('/api/owner/qr', { cookie: fresh });
  assert.equal(r.status, 403);
  r = await call('/api/owner/qr', { cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.qr.startsWith('data:image'));
});

test('YooMoney settings and webhook fulfillment', async () => {
  const login = await call('/api/auth/login', { method: 'POST', body: { email: 'root@example.com', password: 'password123' } });
  assert.equal(login.status, 200);
  const cookie = cookieOf(login);

  let r = await call('/api/dev/state', { cookie });
  assert.equal(r.data.isOwner, true);
  const code = totp.totp(app.config.totpSecret);
  r = await call('/api/dev/verify', { method: 'POST', body: { code }, cookie });
  assert.equal(r.status, 200);

  r = await call('/api/owner/payment-settings', {
    method: 'PUT',
    cookie,
    body: { receiver: '410011234567890', baseUrl: 'https://example.com', notificationSecret: 'notif-secret' }
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.paymentConfigured, true);
  assert.equal(r.data.paymentDemo, false);

  r = await call('/api/shop/buy', { method: 'POST', body: { productId: 'power' }, cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.demo, false);
  assert.match(r.data.url, /yoomoney\.ru/);
  const orderId = r.data.orderId;

  const p = {
    notification_type: 'p2p-incoming',
    operation_id: 'op-test-1',
    amount: '249.00',
    currency: 'RUB',
    datetime: '2026-12-13T08:00:00Z',
    sender: '410011111111111',
    codepro: 'false',
    label: orderId,
    receiver: '410011234567890'
  };
  const bad = Object.assign({}, p, { sha1_hash: '0'.repeat(40) });
  const badRes = await fetch(base + '/api/yoomoney/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(bad).toString()
  });
  assert.equal(badRes.status, 403);

  const good = Object.assign({}, p, { sha1_hash: ym.notificationHash(p, 'notif-secret') });
  const goodRes = await fetch(base + '/api/yoomoney/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(good).toString()
  });
  assert.equal(goodRes.status, 200);

  r = await call('/api/orders/' + orderId, { cookie });
  assert.equal(r.data.order.status, 'paid');
  r = await call('/api/me', { cookie });
  assert.ok(r.data.user.products.includes('power'));
});
