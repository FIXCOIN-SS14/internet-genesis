'use strict';
/* ЮMoney: быстрая оплата (quickpay) + подтверждение оплаты.
   Поддерживаются два независимых способа подтверждения:
   1) HTTP-уведомление (webhook) с проверкой sha1_hash;
   2) опрос истории операций по OAuth-токену (работает даже на локальном сервере). */
const crypto = require('crypto');

const QUICKPAY = 'https://yoomoney.ru/quickpay/confirm.xml';
const HISTORY = 'https://yoomoney.ru/api/operation-history';

function money(n) {
  return (Math.round(Number(n) * 100) / 100).toFixed(2);
}

function quickpayUrl({ receiver, amount, label, targets, successURL }) {
  const q = new URLSearchParams({
    receiver,
    'quickpay-form': 'button',
    targets: targets || 'Internet Genesis',
    sum: money(amount),
    label: label || ''
  });
  if (successURL) q.set('successURL', successURL);
  return QUICKPAY + '?' + q.toString();
}

function notificationString(p, secret) {
  return [
    p.notification_type || '',
    p.operation_id || '',
    p.amount || '',
    p.currency || '',
    p.datetime || '',
    p.sender || '',
    p.codepro || '',
    secret,
    p.label || ''
  ].join('&');
}

function notificationHash(p, secret) {
  return crypto.createHash('sha1').update(notificationString(p, secret), 'utf8').digest('hex');
}

function verifyNotification(p, secret) {
  if (!secret) return { ok: false, why: 'no_secret' };
  for (const k of ['notification_type', 'operation_id', 'amount', 'currency', 'datetime', 'sender', 'codepro', 'label', 'sha1_hash']) {
    if (p[k] === undefined || p[k] === '') {
      if (k === 'label') continue;
      return { ok: false, why: 'missing_' + k };
    }
  }
  const expected = notificationHash(p, secret);
  const got = String(p.sha1_hash || '').toLowerCase();
  if (expected.length !== got.length) return { ok: false, why: 'bad_hash' };
  const ok = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(got));
  return { ok, why: ok ? '' : 'bad_hash' };
}

async function fetchHistory(token, label) {
  const body = new URLSearchParams({
    type: 'deposition',
    label: label,
    records: '20'
  });
  const res = await fetch(HISTORY, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString(),
    signal: AbortSignal.timeout(9000)
  });
  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch (_) {}
    throw new Error('YooMoney HTTP ' + res.status + ' ' + text.slice(0, 200));
  }
  return res.json();
}

function findSuccessful(history, order) {
  const ops = Array.isArray(history && history.operations) ? history.operations : [];
  const want = money(order.amount);
  for (const op of ops) {
    if (String(op.label || '') !== order.id) continue;
    if (String(op.status) !== 'success') continue;
    if (money(op.amount) !== want) continue;
    if (op.currency && op.currency !== 'RUB') continue;
    return op;
  }
  return null;
}

/* Проверка заказа через историю операций. Возвращает операцию или null.
   Бросает исключение только при сетевой/API-ошибке. */
async function checkOrder(token, order) {
  if (!token) return null;
  const history = await fetchHistory(token, order.id);
  return findSuccessful(history, order);
}

async function checkToken(token) {
  const body = new URLSearchParams({ records: '1' });
  const res = await fetch(HISTORY, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString(),
    signal: AbortSignal.timeout(9000)
  });
  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch (_) {}
    return { ok: false, error: 'HTTP ' + res.status + ' ' + text.slice(0, 200) };
  }
  const data = await res.json();
  return { ok: true, count: (data.operations || []).length };
}

module.exports = {
  quickpayUrl, notificationHash, verifyNotification,
  checkOrder, checkToken, fetchHistory, money
};
