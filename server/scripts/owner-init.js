'use strict';
/* Привязка владельца и генерация TOTP-секрета для Google Authenticator.
   Пример:
     npm run owner:init -- --email you@gmail.com
   Секрет попадёт в data/config.json (или в IG_DATA_DIR/config.json).
   Затем добавь его в Google Authenticator по QR/ключу. */
const path = require('path');
const { Config } = require('../config');
const totp = require('../totp');

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : '';
}

(async () => {
  const dataDir = arg('--data-dir') || process.env.IG_DATA_DIR || path.join(__dirname, '..', 'data');
  const email = (arg('--email') || process.env.OWNER_EMAIL || '').trim().toLowerCase();
  const cfg = new Config(dataDir);
  let changed = false;
  if (email && email !== cfg.ownerEmail) {
    cfg.data.ownerEmail = email;
    changed = true;
  }
  if (!cfg.data.totpSecret) {
    cfg.data.totpSecret = totp.generateSecret();
    cfg.data.totpEnrolled = false;
    changed = true;
  }
  if (changed) cfg.save();

  console.log('');
  console.log('  Internet Genesis — режим разработчика');
  console.log('  Данные: ' + dataDir);
  console.log('  Владелец: ' + (cfg.ownerEmail || 'не задан (привяжи через интерфейс)'));
  console.log('  Секрет:  ' + cfg.data.totpSecret);
  const uri = totp.otpauthURL(cfg.ownerEmail || 'owner', cfg.data.totpSecret);
  console.log('  otpauth: ' + uri);
  console.log('');
  console.log('  Добавь ключ в Google Authenticator (Ввести ключ вручную)');
  console.log('  или открой QR в приложении: Настройки → Разработчик.');
  console.log('  Код действует 30 секунд, окно ±1 шаг.');
  console.log('');
  try {
    const QRCode = require('qrcode');
    const qr = await QRCode.toString(uri, { type: 'terminal', small: true });
    console.log(qr);
  } catch (_) {}
})();
