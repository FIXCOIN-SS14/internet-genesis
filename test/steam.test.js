'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server/index');
const totp = require('../server/totp');

let app, dir, base;

async function call(pathname, { method = 'GET', body, cookie } = {}) {
  const h = {};
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  const res = await fetch(base + pathname, {
    method, headers: h,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const ct = res.headers.get('content-type') || '';
  return {
    status: res.status,
    data: ct.includes('json') ? await res.json() : await res.text(),
    setCookie: res.headers.get('set-cookie')
  };
}
const cookieOf = r => String(r.setCookie || '').split(';')[0];

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-steam-test-'));
  app = createApp({ dataDir: dir, edition: 'steam' });
  const r = await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${r.port}`;
});

after(async () => {
  if (app) await app.close();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
});

test('Steam edition shop and demo DLC grant', async () => {
  const reg = await call('/api/auth/register', { method: 'POST', body: { email: 'steam@example.com', password: 'password123' } });
  assert.equal(reg.status, 200);
  const cookie = cookieOf(reg);

  let r = await call('/api/shop', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.edition, 'steam');
  assert.ok(r.data.products.every(p => p.steam && p.steam.demo === true));

  r = await call('/api/shop/buy', { method: 'POST', body: { productId: 'network' }, cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.provider, 'steam');
  assert.equal(r.data.demo, true);

  r = await call('/api/owner/bind', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  const code = totp.totp(app.config.totpSecret);
  r = await call('/api/dev/verify', { method: 'POST', body: { code }, cookie });
  assert.equal(r.status, 200);

  r = await call('/api/steam/demo-grant', { method: 'POST', body: { productId: 'network', owned: true }, cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.products.includes('network'));

  r = await call('/api/me', { cookie });
  assert.ok(r.data.user.products.includes('network'));
  assert.ok(r.data.user.steamProducts.includes('network'));

  r = await call('/api/steam/status', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.edition, 'steam');
  assert.ok(r.data.products.find(p => p.id === 'network').owned);

  r = await call('/api/steam/refresh', { method: 'POST', cookie });
  assert.equal(r.status, 200);
  assert.ok(r.data.products.includes('network'));

  r = await call('/api/steam/demo-grant', { method: 'POST', body: { productId: 'network', owned: false }, cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.products.includes('network'), false);
});
