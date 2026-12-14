'use strict';
/* Конфигурация сервера. Секреты можно задать в data/config.json
   или переменными окружения (переменные имеют приоритет). */
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  version: 1,
  createdAt: 0,
  edition: 'yoomoney',
  ownerEmail: '',
  totpSecret: '',
  totpEnrolled: false,
  payments: {
    receiver: '',
    notificationSecret: '',
    oauthToken: '',
    baseUrl: ''
  },
  steam: {
    appId: '',
    dlc: { network: '', power: '', automation: '', office: '' },
    demo: true,
    owned: []
  }
};

function deepMerge(base, patch) {
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = deepMerge(base[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

class Config {
  constructor(dataDir) {
    this.dir = dataDir;
    fs.mkdirSync(this.dir, { recursive: true });
    this.file = path.join(this.dir, 'config.json');
    this.data = this._load();
  }

  _load() {
    let cfg = JSON.parse(JSON.stringify(DEFAULTS));
    cfg.createdAt = Date.now();
    if (fs.existsSync(this.file)) {
      try {
        cfg = deepMerge(cfg, JSON.parse(fs.readFileSync(this.file, 'utf8')));
      } catch (e) {
        console.error('[config] не удалось прочитать config.json:', e.message);
      }
    }
    this.data = cfg;
    this._applyEnv();
    return this.data;
  }

  _applyEnv() {
    const d = this.data;
    const e = process.env;
    if (e.IG_EDITION) d.edition = e.IG_EDITION === 'steam' ? 'steam' : 'yoomoney';
    if (e.OWNER_EMAIL) d.ownerEmail = String(e.OWNER_EMAIL).trim().toLowerCase();
    if (e.OWNER_TOTP_SECRET) d.totpSecret = String(e.OWNER_TOTP_SECRET).trim().toUpperCase();
    if (e.YOOMONEY_RECEIVER) d.payments.receiver = String(e.YOOMONEY_RECEIVER).trim();
    if (e.YOOMONEY_NOTIFICATION_SECRET) d.payments.notificationSecret = String(e.YOOMONEY_NOTIFICATION_SECRET).trim();
    if (e.YOOMONEY_TOKEN) d.payments.oauthToken = String(e.YOOMONEY_TOKEN).trim();
    if (e.IG_BASE_URL) d.payments.baseUrl = String(e.IG_BASE_URL).trim().replace(/\/+$/, '');
    if (e.STEAM_APPID) d.steam.appId = String(e.STEAM_APPID).trim();
    for (const id of ['network', 'power', 'automation', 'office']) {
      const key = 'IG_DLC_' + id.toUpperCase();
      if (e[key]) d.steam.dlc[id] = String(e[key]).trim();
    }
    if (e.IG_STEAM_OWNED) {
      d.steam.owned = String(e.IG_STEAM_OWNED).split(',').map(s => s.trim()).filter(Boolean);
    }
    if (e.IG_STEAM_DEMO) d.steam.demo = e.IG_STEAM_DEMO !== '0';
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  update(patch) {
    this.data = deepMerge(this.data, patch);
    this._applyEnv();
    this.save();
    return this.data;
  }

  get edition() { return this.data.edition === 'steam' ? 'steam' : 'yoomoney'; }
  get ownerEmail() { return String(this.data.ownerEmail || '').toLowerCase(); }
  get totpSecret() { return this.data.totpSecret || ''; }
  get payments() { return this.data.payments; }
  get steam() { return this.data.steam; }

  isOwner(user) {
    return !!(user && this.ownerEmail && user.email === this.ownerEmail);
  }

  /* Демо-режим: реальное списание невозможно, пока не настроены реквизиты
     и способ подтверждения (OAuth-токен или публичный webhook). */
  paymentDemo() {
    if (this.edition !== 'yoomoney') return false;
    const p = this.payments;
    const canConfirm = !!p.oauthToken || (!!p.notificationSecret && !!p.baseUrl);
    return !p.receiver || !canConfirm;
  }

  paymentConfigured() {
    const p = this.payments;
    return !!p.receiver && (!!p.oauthToken || (!!p.notificationSecret && !!p.baseUrl));
  }

  webhookUrl() {
    const p = this.payments;
    return p.baseUrl ? p.baseUrl.replace(/\/+$/, '') + '/api/yoomoney/notify' : '';
  }

  publicInfo() {
    return {
      edition: this.edition,
      ownerBound: !!this.ownerEmail,
      ownerEmail: this.ownerEmail,
      totpConfigured: !!this.totpSecret,
      totpEnrolled: !!this.data.totpEnrolled,
      paymentDemo: this.paymentDemo(),
      paymentConfigured: this.paymentConfigured(),
      webhookUrl: this.webhookUrl(),
      steam: {
        appId: this.steam.appId || '',
        demo: !!this.steam.demo,
        dlc: this.steam.dlc || {},
        owned: Array.isArray(this.steam.owned) ? this.steam.owned : []
      }
    };
  }
}

module.exports = { Config, DEFAULTS, deepMerge };
