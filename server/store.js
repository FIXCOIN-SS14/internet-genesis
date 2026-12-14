'use strict';
/* Небольшое хранилище на JSON-файле: аккаунты, сессии, заказы.
   Запись атомарная (tmp + rename), чтобы данные не терялись при падении. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 дней

function now() { return Date.now(); }

class Store {
  constructor(dataDir) {
    this.dir = dataDir;
    fs.mkdirSync(this.dir, { recursive: true });
    this.file = path.join(this.dir, 'db.json');
    this.db = this._load();
    this._prune();
  }

  _defaults() {
    return { version: 1, users: [], sessions: {}, orders: {}, meta: { createdAt: now() } };
  }

  _load() {
    if (!fs.existsSync(this.file)) return this._defaults();
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const db = JSON.parse(raw);
      if (!db || typeof db !== 'object') throw new Error('bad db');
      db.users = Array.isArray(db.users) ? db.users : [];
      db.sessions = db.sessions && typeof db.sessions === 'object' ? db.sessions : {};
      db.orders = db.orders && typeof db.orders === 'object' ? db.orders : {};
      db.meta = db.meta || {};
      return db;
    } catch (e) {
      try {
        const bad = this.file + '.broken-' + Date.now();
        fs.copyFileSync(this.file, bad);
        console.error('[store] повреждён db.json, копия:', bad);
      } catch (_) {}
      return this._defaults();
    }
  }

  save() {
    const tmp = this.file + '.tmp';
    const data = JSON.stringify(this.db);
    fs.writeFileSync(tmp, data, 'utf8');
    fs.renameSync(tmp, this.file);
  }

  _prune() {
    const t = now();
    let changed = false;
    for (const [token, s] of Object.entries(this.db.sessions)) {
      if (!s || s.expiresAt < t) { delete this.db.sessions[token]; changed = true; }
    }
    if (changed) this.save();
  }

  /* ---------- пользователи ---------- */
  findUserByEmail(email) {
    return this.db.users.find(u => u.email === email) || null;
  }
  findUserById(id) {
    return this.db.users.find(u => u.id === id) || null;
  }
  createUser(email, salt, hash) {
    if (this.findUserByEmail(email)) return null;
    const user = {
      id: crypto.randomUUID(),
      email,
      passSalt: salt,
      passHash: hash,
      createdAt: now(),
      products: [],
      steamProducts: [],
      devAll: false,
      save: null,
      saveAt: 0
    };
    this.db.users.push(user);
    this.save();
    return user;
  }
  touchUser() { this.save(); }

  /* ---------- сессии ---------- */
  createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    this.db.sessions[token] = {
      userId,
      createdAt: now(),
      expiresAt: now() + SESSION_MS,
      devUntil: 0
    };
    this.save();
    return token;
  }
  getSession(token) {
    if (!token) return null;
    const s = this.db.sessions[token];
    if (!s || s.expiresAt < now()) return null;
    return s;
  }
  deleteSession(token) {
    if (token && this.db.sessions[token]) {
      delete this.db.sessions[token];
      this.save();
    }
  }
  setSession(token, patch) {
    const s = this.db.sessions[token];
    if (!s) return null;
    Object.assign(s, patch);
    this.save();
    return s;
  }

  /* ---------- заказы ---------- */
  createOrder(userId, productId, amount, provider) {
    const id = 'IG-' + crypto.randomBytes(8).toString('hex').toUpperCase();
    const order = {
      id, userId, productId, amount,
      currency: 'RUB',
      provider: provider || 'yoomoney',
      status: 'pending',
      createdAt: now(),
      paidAt: 0,
      checkedAt: 0,
      externalId: '',
      demo: false
    };
    this.db.orders[id] = order;
    this.save();
    return order;
  }
  getOrder(id) {
    return this.db.orders[id] || null;
  }
  updateOrder(id, patch) {
    const o = this.db.orders[id];
    if (!o) return null;
    Object.assign(o, patch);
    this.save();
    return o;
  }
  userOrders(userId) {
    return Object.values(this.db.orders).filter(o => o.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
  }

  grantProduct(user, productId) {
    if (!user) return false;
    user.products = Array.isArray(user.products) ? user.products : [];
    if (user.products.includes(productId)) return false;
    user.products.push(productId);
    this.save();
    return true;
  }
}

module.exports = { Store, SESSION_MS };
