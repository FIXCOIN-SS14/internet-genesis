'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ym = require('../server/yoomoney');

const SECRET = 'test-notification-secret';

function params(over = {}) {
  return Object.assign({
    notification_type: 'p2p-incoming',
    operation_id: '123456789',
    amount: '199.00',
    currency: 'RUB',
    datetime: '2026-12-13T08:00:00Z',
    sender: '410011111111111',
    codepro: 'false',
    label: 'IG-TEST123',
    receiver: '410011234567890'
  }, over);
}

test('notification hash and verification', () => {
  const p = params();
  p.sha1_hash = ym.notificationHash(p, SECRET);
  assert.equal(ym.verifyNotification(p, SECRET).ok, true);
  assert.equal(ym.verifyNotification({ ...p, amount: '1.00' }, SECRET).ok, false);
  assert.equal(ym.verifyNotification({ ...p, sha1_hash: 'bad' }, SECRET).ok, false);
  assert.equal(ym.verifyNotification(p, '').ok, false);
});

test('quickpay URL has expected parameters', () => {
  const url = new URL(ym.quickpayUrl({
    receiver: '410011234567890',
    amount: 199,
    label: 'IG-ABC',
    targets: 'Internet Genesis — Сеть и облако',
    successURL: 'https://example.com/pay/success?order=IG-ABC'
  }));
  assert.equal(url.hostname, 'yoomoney.ru');
  assert.equal(url.searchParams.get('receiver'), '410011234567890');
  assert.equal(url.searchParams.get('sum'), '199.00');
  assert.equal(url.searchParams.get('label'), 'IG-ABC');
  assert.equal(url.searchParams.get('successURL'), 'https://example.com/pay/success?order=IG-ABC');
});

test('money formatting', () => {
  assert.equal(ym.money(199), '199.00');
  assert.equal(ym.money('199.5'), '199.50');
  assert.equal(ym.money(0), '0.00');
});
