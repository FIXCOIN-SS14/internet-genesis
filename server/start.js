'use strict';
/* Запуск веб-версии: node server/start.js [--open] */
const path = require('path');
const { spawn } = require('child_process');
const { createApp } = require('./index');

const dataDir = process.env.IG_DATA_DIR || path.join(__dirname, 'data');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const open = process.argv.includes('--open');

const app = createApp({ dataDir, edition: process.env.IG_EDITION });

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (_) {}
}

(async () => {
  try {
    const r = await app.listen(port, host);
    const url = `http://${host}:${r.port}`;
    console.log('');
    console.log('  Internet Genesis — сервер запущен');
    console.log('  ' + url);
    console.log('  Данные: ' + dataDir);
    console.log('  Издание: ' + app.config.edition);
    console.log('  Оплата: ' + (app.config.paymentConfigured() ? 'ЮMoney настроен' : 'демо-режим (реквизиты не заданы)'));
    if (!app.config.ownerEmail) {
      console.log('  Владелец: не привязан. Зарегистрируйся и открой Настройки → Разработчик.');
    }
    console.log('  Остановить: Ctrl+C');
    console.log('');
    if (open) openBrowser(url);
  } catch (e) {
    console.error('Не удалось запустить сервер:', e.message);
    process.exit(1);
  }
})();

process.on('SIGINT', () => { app.close().then(() => process.exit(0)); });
process.on('SIGTERM', () => { app.close().then(() => process.exit(0)); });
