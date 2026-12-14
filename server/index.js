'use strict';
/* HTTP-сервер Internet Genesis: статика, аккаунты, облачные сохранения,
   магазин наборов, ЮMoney и Steam. Без внешних веб-фреймворков. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { Store } = require('./store');
const { Config } = require('./config');
const auth = require('./auth');
const totp = require('./totp');
const ym = require('./yoomoney');
const steam = require('./steam');
const { PRODUCTS, PRODUCT_BY_ID } = require('../web/js/products');
const pkg = require('../package.json');

const WEB_ROOT = path.join(__dirname, '..', 'web');
const MAX_BODY = 2 * 1024 * 1024;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

function createApp(options = {}) {
  const dataDir = options.dataDir || process.env.IG_DATA_DIR || path.join(__dirname, 'data');
  const config = new Config(dataDir);
  if (options.edition) {
    config.data.edition = options.edition === 'steam' ? 'steam' : 'yoomoney';
    config.save();
  }
  const store = new Store(dataDir);
  const loginLimiter = new auth.RateLimiter(20, 10 * 60 * 1000);
  const registerLimiter = new auth.RateLimiter(8, 60 * 60 * 1000);
  const verifyLimiter = new auth.RateLimiter(12, 10 * 60 * 1000);
  const buyLimiter = new auth.RateLimiter(20, 10 * 60 * 1000);

  function sendJSON(res, status, obj, extra = {}) {
    const body = JSON.stringify(obj);
    res.writeHead(status, Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }, extra));
    res.end(body);
  }
  function sendText(res, status, text, type = 'text/plain; charset=utf-8') {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(text);
  }
  function fail(res, status, code, message) {
    sendJSON(res, status, { error: code, message });
  }

  function readBody(req, limit = MAX_BODY) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', c => {
        size += c.length;
        if (size > limit) {
          const e = new Error('body_too_large');
          e.status = 413;
          reject(e);
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  async function parseBody(req, limit = MAX_BODY) {
    const raw = await readBody(req, limit);
    if (!raw.length) return {};
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    const text = raw.toString('utf8');
    if (ct.includes('application/json')) return JSON.parse(text);
    if (ct.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(text));
    return {};
  }

  function current(req) {
    if (req._ig) return req._ig;
    const cookies = auth.parseCookies(req.headers.cookie);
    const token = cookies.ig_session || '';
    const session = store.getSession(token);
    const user = session ? store.findUserById(session.userId) : null;
    req._ig = { token, session, user };
    return req._ig;
  }

  function isLocal(req) {
    if (process.env.IG_BEHIND_PROXY === '1') {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      return xff === '127.0.0.1' || xff === '::1' || xff === '::ffff:127.0.0.1';
    }
    const ip = String(req.socket.remoteAddress || '');
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  }

  function devActive(session) {
    return !!(session && session.devUntil && session.devUntil > Date.now());
  }

  function effectiveProducts(user) {
    const set = new Set((user && user.products) || []);
    if (config.edition === 'steam' && user) {
      for (const id of steam.ownedProducts(config, user, dataDir)) set.add(id);
    }
    if (user && user.devAll) for (const p of PRODUCTS) set.add(p.id);
    return [...set];
  }

  function userView(user) {
    return {
      id: user.id,
      email: user.email,
      products: effectiveProducts(user),
      devAll: !!user.devAll,
      isOwner: config.isOwner(user),
      steamProducts: Array.isArray(user.steamProducts) ? user.steamProducts.slice() : [],
      saveAt: user.saveAt || 0,
      hasSave: !!user.save,
      createdAt: user.createdAt
    };
  }

  function publicOrder(o) {
    return {
      id: o.id, status: o.status, productId: o.productId,
      amount: o.amount, currency: o.currency, demo: !!o.demo,
      createdAt: o.createdAt, paidAt: o.paidAt
    };
  }

  function publicConfig() {
    return {
      version: pkg.version,
      edition: config.edition,
      paymentDemo: config.paymentDemo(),
      paymentConfigured: config.paymentConfigured(),
      ownerBound: !!config.ownerEmail,
      webhookUrl: config.webhookUrl(),
      steam: {
        appId: config.steam.appId || '',
        demo: !!config.steam.demo,
        dlc: config.steam.dlc || {}
      }
    };
  }

  function requireUser(req, res) {
    const a = current(req);
    if (!a.user) {
      fail(res, 401, 'auth_required', 'Войдите в аккаунт.');
      return null;
    }
    return a;
  }

  function requireOwner(req, res) {
    const a = requireUser(req, res);
    if (!a) return null;
    if (!config.isOwner(a.user)) {
      fail(res, 403, 'not_owner', 'Это действие доступно только владельцу.');
      return null;
    }
    return a;
  }

  function requireDev(req, res) {
    const a = requireOwner(req, res);
    if (!a) return null;
    if (!devActive(a.session)) {
      fail(res, 403, 'dev_locked', 'Сначала подтверди код из Google Authenticator.');
      return null;
    }
    return a;
  }

  function fulfill(order, externalId) {
    if (!order || order.status === 'paid') return order;
    const user = store.findUserById(order.userId);
    if (user && PRODUCT_BY_ID[order.productId]) store.grantProduct(user, order.productId);
    order.status = 'paid';
    order.paidAt = Date.now();
    order.externalId = String(externalId || '');
    store.save();
    return order;
  }

  async function reconcilePending() {
    if (config.edition !== 'yoomoney' || !config.payments.oauthToken) return;
    const now = Date.now();
    for (const order of Object.values(store.db.orders)) {
      if (!order || order.status !== 'pending' || order.provider !== 'yoomoney') continue;
      if (now - order.createdAt > 24 * 60 * 60 * 1000) continue;
      await checkPending(order);
    }
  }

  const reconcileTimer = setInterval(() => { reconcilePending().catch(() => {}); }, 60 * 1000);
  if (reconcileTimer.unref) reconcileTimer.unref();

  async function checkPending(order) {
    if (!order || order.status !== 'pending') return order;
    const token = config.payments.oauthToken;
    if (!token) return order;
    if (Date.now() - (order.checkedAt || 0) < 4000) return order;
    order.checkedAt = Date.now();
    store.save();
    try {
      const op = await ym.checkOrder(token, order);
      if (op) fulfill(order, op.operation_id);
    } catch (e) {
      console.warn('[yoomoney] проверка заказа не удалась:', e.message);
    }
    return order;
  }

  async function handleApi(req, res, u) {
    const p = u.pathname;

    if (p === '/api/health' && req.method === 'GET') {
      return sendJSON(res, 200, { ok: true, edition: config.edition, version: pkg.version });
    }

    if (p === '/api/config' && req.method === 'GET') {
      const a = current(req);
      return sendJSON(res, 200, {
        config: publicConfig(),
        user: a.user ? userView(a.user) : null
      });
    }

    /* ---------- аккаунты ---------- */
    if (p === '/api/auth/register' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const ip = String(req.socket.remoteAddress || '');
      if (!registerLimiter.check(ip)) return fail(res, 429, 'rate_limited', 'Слишком много попыток. Попробуйте позже.');
      let body;
      try { body = await parseBody(req, 100 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      const email = auth.normalizeEmail(body.email);
      const password = body.password;
      if (!auth.validEmail(email)) return fail(res, 400, 'bad_email', 'Введите корректный e-mail.');
      if (!auth.validPassword(password)) return fail(res, 400, 'weak_password', 'Пароль должен быть от 8 до 200 символов.');
      if (store.findUserByEmail(email)) return fail(res, 409, 'email_taken', 'Этот e-mail уже зарегистрирован.');
      const { salt, hash } = auth.hashPassword(password);
      const user = store.createUser(email, salt, hash);
      if (!user) return fail(res, 409, 'email_taken', 'Этот e-mail уже зарегистрирован.');
      const token = store.createSession(user.id);
      auth.setSessionCookie(req, res, token, 30 * 24 * 3600);
      return sendJSON(res, 200, { user: userView(user), config: publicConfig() });
    }

    if (p === '/api/auth/login' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const ip = String(req.socket.remoteAddress || '');
      let body;
      try { body = await parseBody(req, 100 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      const email = auth.normalizeEmail(body.email);
      const password = body.password;
      if (!loginLimiter.check(ip + ':' + email) || !loginLimiter.check(ip)) {
        return fail(res, 429, 'rate_limited', 'Слишком много попыток. Попробуйте позже.');
      }
      const user = store.findUserByEmail(email);
      if (!user || !auth.verifyPassword(password, user.passSalt, user.passHash)) {
        return fail(res, 401, 'bad_credentials', 'Неверный e-mail или пароль.');
      }
      const token = store.createSession(user.id);
      auth.setSessionCookie(req, res, token, 30 * 24 * 3600);
      return sendJSON(res, 200, { user: userView(user), config: publicConfig() });
    }

    if (p === '/api/auth/logout' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = current(req);
      if (a.token) store.deleteSession(a.token);
      auth.clearSessionCookie(req, res);
      return sendJSON(res, 200, { ok: true });
    }

    if (p === '/api/me' && req.method === 'GET') {
      const a = current(req);
      return sendJSON(res, 200, { user: a.user ? userView(a.user) : null, config: publicConfig() });
    }

    /* ---------- облачные сохранения ---------- */
    if (p === '/api/save' && req.method === 'GET') {
      const a = requireUser(req, res);
      if (!a) return;
      return sendJSON(res, 200, { save: a.user.save || null, updatedAt: a.user.saveAt || 0 });
    }

    if (p === '/api/save' && req.method === 'PUT') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireUser(req, res);
      if (!a) return;
      let body;
      try { body = await parseBody(req, MAX_BODY); } catch (e) {
        return fail(res, e.status === 413 ? 413 : 400, 'bad_body', 'Сохранение слишком большое или повреждено.');
      }
      if (!body || typeof body.save !== 'object' || Array.isArray(body.save)) {
        return fail(res, 400, 'bad_save', 'Некорректное сохранение.');
      }
      let json;
      try { json = JSON.stringify(body.save); } catch (_) { return fail(res, 400, 'bad_save', 'Некорректное сохранение.'); }
      if (json.length > 1500 * 1024) return fail(res, 413, 'save_too_large', 'Сохранение слишком большое.');
      a.user.save = body.save;
      a.user.saveAt = Date.now();
      store.save();
      return sendJSON(res, 200, { ok: true, updatedAt: a.user.saveAt });
    }

    /* ---------- магазин ---------- */
    if (p === '/api/shop' && req.method === 'GET') {
      const a = current(req);
      const owned = new Set(a.user ? effectiveProducts(a.user) : []);
      const list = PRODUCTS.map(prod => {
        const item = {
          id: prod.id,
          name: prod.name,
          short: prod.short,
          tagline: prod.tagline,
          priceRub: prod.priceRub,
          oldPriceRub: prod.oldPriceRub,
          color: prod.color,
          color2: prod.color2,
          icon: prod.icon,
          badge: prod.badge,
          features: prod.features,
          modules: prod.modules,
          techs: prod.techs,
          owned: owned.has(prod.id)
        };
        if (config.edition === 'steam') {
          item.steam = {
            dlcId: steam.dlcId(config, prod.id),
            storeUrl: steam.storeUrl(config, prod.id),
            demo: !!config.steam.demo
          };
        }
        return item;
      });
      return sendJSON(res, 200, {
        edition: config.edition,
        paymentDemo: config.paymentDemo(),
        paymentConfigured: config.paymentConfigured(),
        products: list
      });
    }

    if (p === '/api/shop/buy' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireUser(req, res);
      if (!a) return;
      let body;
      try { body = await parseBody(req, 64 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      const prod = PRODUCT_BY_ID[body.productId];
      if (!prod) return fail(res, 400, 'unknown_product', 'Такого набора нет.');
      if (!buyLimiter.check(a.user.id)) return fail(res, 429, 'rate_limited', 'Слишком много попыток покупки. Подожди 10 минут.');
      if (effectiveProducts(a.user).includes(prod.id)) {
        return fail(res, 409, 'already_owned', 'Этот набор уже открыт.');
      }

      if (config.edition === 'steam') {
        const dlcId = steam.dlcId(config, prod.id);
        const url = steam.storeUrl(config, prod.id);
        if (!dlcId && !config.steam.demo) {
          return fail(res, 409, 'steam_not_configured', 'DLC для этого набора ещё не настроен.');
        }
        return sendJSON(res, 200, {
          provider: 'steam',
          demo: !!config.steam.demo,
          productId: prod.id,
          dlcId,
          url,
          message: config.steam.demo
            ? 'Steam-демо: владелец может включить DLC в настройках разработчика.'
            : 'Открой страницу DLC в Steam и заверши покупку.'
        });
      }

      const demo = config.paymentDemo();
      /* Повторный клик не должен создавать второй заказ и второе списание. */
      let order = store.userOrders(a.user.id).find(o =>
        o.productId === prod.id && o.status === 'pending' && o.provider === 'yoomoney' &&
        Boolean(o.demo) === demo && Date.now() - o.createdAt < 15 * 60 * 1000);
      if (!order) {
        order = store.createOrder(a.user.id, prod.id, prod.priceRub, 'yoomoney');
        order.demo = demo;
        store.save();
      }
      if (demo) {
        return sendJSON(res, 200, { provider: 'yoomoney', demo: true, orderId: order.id });
      }
      const base = config.payments.baseUrl;
      const successURL = base ? base.replace(/\/+$/, '') + '/pay/success?order=' + encodeURIComponent(order.id) : '';
      const url = ym.quickpayUrl({
        receiver: config.payments.receiver,
        amount: order.amount,
        label: order.id,
        targets: 'Internet Genesis — ' + prod.name,
        successURL
      });
      return sendJSON(res, 200, { provider: 'yoomoney', demo: false, orderId: order.id, url });
    }

    const orderMatch = p.match(/^\/api\/orders\/([^/]+)$/);
    if (orderMatch && req.method === 'GET') {
      const a = requireUser(req, res);
      if (!a) return;
      const order = store.getOrder(decodeURIComponent(orderMatch[1]));
      if (!order || order.userId !== a.user.id) return fail(res, 404, 'not_found', 'Заказ не найден.');
      await checkPending(order);
      return sendJSON(res, 200, {
        order: publicOrder(order),
        products: effectiveProducts(a.user)
      });
    }

    if (p === '/api/orders' && req.method === 'GET') {
      const a = requireUser(req, res);
      if (!a) return;
      return sendJSON(res, 200, { orders: store.userOrders(a.user.id).slice(0, 20).map(publicOrder) });
    }

    const mockMatch = p.match(/^\/api\/payments\/mock\/([^/]+)\/pay$/);
    if (mockMatch && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      if (!config.paymentDemo()) return fail(res, 403, 'not_demo', 'Демо-оплата отключена.');
      const a = requireUser(req, res);
      if (!a) return;
      const order = store.getOrder(decodeURIComponent(mockMatch[1]));
      if (!order || order.userId !== a.user.id) return fail(res, 404, 'not_found', 'Заказ не найден.');
      fulfill(order, 'demo-' + Date.now());
      return sendJSON(res, 200, { ok: true, order: publicOrder(order), products: effectiveProducts(a.user) });
    }

    /* ---------- уведомление ЮMoney ---------- */
    if (p === '/api/yoomoney/notify' && req.method === 'POST') {
      if (config.edition !== 'yoomoney') return sendText(res, 404, 'not found');
      let body;
      try { body = await parseBody(req, 64 * 1024); } catch (_) { return sendText(res, 400, 'bad body'); }
      const check = ym.verifyNotification(body, config.payments.notificationSecret);
      if (!check.ok) {
        console.warn('[yoomoney] отклонено уведомление:', check.why);
        return sendText(res, 403, 'forbidden');
      }
      if (body.test_notification === 'true' || body.notification_type === 'test') return sendText(res, 200, 'OK');
      if (config.payments.receiver && body.receiver && String(body.receiver) !== String(config.payments.receiver)) {
        return sendText(res, 403, 'receiver mismatch');
      }
      const order = store.getOrder(String(body.label || ''));
      if (!order) return sendText(res, 200, 'unknown order');
      if (ym.money(order.amount) !== ym.money(body.amount) || (body.currency && body.currency !== 'RUB')) {
        return sendText(res, 400, 'amount mismatch');
      }
      fulfill(order, body.operation_id);
      return sendText(res, 200, 'OK');
    }

    /* ---------- режим разработчика / владелец ---------- */
    if (p === '/api/dev/state' && req.method === 'GET') {
      const a = current(req);
      return sendJSON(res, 200, {
        loggedIn: !!a.user,
        isOwner: !!(a.user && config.isOwner(a.user)),
        ownerBound: !!config.ownerEmail,
        totpConfigured: !!config.totpSecret,
        totpEnrolled: !!config.data.totpEnrolled,
        devActive: devActive(a.session),
        devUntil: a.session ? a.session.devUntil || 0 : 0,
        devAll: !!(a.user && a.user.devAll),
        local: isLocal(req),
        edition: config.edition,
        steamDemo: !!config.steam.demo
      });
    }

    if (p === '/api/dev/verify' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireOwner(req, res);
      if (!a) return;
      if (!config.totpSecret) return fail(res, 409, 'no_totp', 'Сначала привяжи Google Authenticator.');
      const ip = String(req.socket.remoteAddress || '');
      if (!verifyLimiter.check(ip)) return fail(res, 429, 'rate_limited', 'Слишком много попыток. Подожди 10 минут.');
      let body;
      try { body = await parseBody(req, 8 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      if (!totp.verify(config.totpSecret, body.code)) {
        return fail(res, 401, 'bad_code', 'Неверный код. Проверь время на устройстве.');
      }
      const until = Date.now() + 30 * 60 * 1000;
      store.setSession(a.token, { devUntil: until });
      if (!config.data.totpEnrolled) { config.data.totpEnrolled = true; config.save(); }
      return sendJSON(res, 200, { ok: true, devUntil: until });
    }

    if (p === '/api/dev/grant-all' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireDev(req, res);
      if (!a) return;
      a.user.devAll = true;
      store.save();
      return sendJSON(res, 200, { ok: true, products: effectiveProducts(a.user) });
    }

    if (p === '/api/dev/revoke-all' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireDev(req, res);
      if (!a) return;
      a.user.devAll = false;
      store.save();
      return sendJSON(res, 200, { ok: true, products: effectiveProducts(a.user) });
    }

    if (p === '/api/owner/bind' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireUser(req, res);
      if (!a) return;
      if (process.env.OWNER_EMAIL && config.ownerEmail) {
        return fail(res, 409, 'owner_env', 'Владелец уже задан через OWNER_EMAIL.');
      }
      if (config.ownerEmail) {
        return fail(res, 409, 'owner_bound', 'Владелец уже привязан: ' + config.ownerEmail);
      }
      if (!isLocal(req)) {
        return fail(res, 403, 'not_local', 'Первую привязку можно сделать только на этом компьютере. Для сервера задай OWNER_EMAIL.');
      }
      config.data.ownerEmail = a.user.email;
      if (!config.data.totpSecret) config.data.totpSecret = totp.generateSecret();
      config.save();
      const otpauth = totp.otpauthURL(a.user.email, config.data.totpSecret);
      const qr = await totp.qrDataURL(otpauth);
      return sendJSON(res, 200, {
        ok: true,
        email: a.user.email,
        otpauth,
        qr,
        secret: config.data.totpSecret
      });
    }

    if (p === '/api/owner/qr' && req.method === 'GET') {
      const a = requireOwner(req, res);
      if (!a) return;
      if (config.data.totpEnrolled && !devActive(a.session)) {
        return fail(res, 403, 'dev_locked', 'Подтверди код из Google Authenticator, чтобы снова показать QR.');
      }
      if (!config.totpSecret) {
        config.data.totpSecret = totp.generateSecret();
        config.save();
      }
      const otpauth = totp.otpauthURL(a.user.email, config.totpSecret);
      const qr = await totp.qrDataURL(otpauth);
      return sendJSON(res, 200, { email: a.user.email, otpauth, qr, secret: config.totpSecret });
    }

    if (p === '/api/owner/payment-settings' && req.method === 'GET') {
      const a = requireOwner(req, res);
      if (!a) return;
      return sendJSON(res, 200, paymentSettingsView());
    }

    if (p === '/api/owner/payment-settings' && req.method === 'PUT') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireDev(req, res);
      if (!a) return;
      let body;
      try { body = await parseBody(req, 32 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      const patch = {};
      if ('receiver' in body) {
        const r = String(body.receiver || '').trim();
        if (r && !/^\d{6,20}$/.test(r)) return fail(res, 400, 'bad_receiver', 'Кошелёк ЮMoney — только цифры (6–20).');
        patch.receiver = r;
      }
      if ('baseUrl' in body) {
        const b = String(body.baseUrl || '').trim().replace(/\/+$/, '');
        if (b && !/^https?:\/\/[^\s]+$/i.test(b)) return fail(res, 400, 'bad_url', 'Адрес должен начинаться с http:// или https://');
        patch.baseUrl = b;
      }
      if ('notificationSecret' in body) patch.notificationSecret = String(body.notificationSecret || '').trim();
      if ('oauthToken' in body) patch.oauthToken = String(body.oauthToken || '').trim();
      config.update({ payments: patch });
      return sendJSON(res, 200, paymentSettingsView());
    }

    if (p === '/api/owner/yoomoney/check' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      const a = requireDev(req, res);
      if (!a) return;
      let body;
      try { body = await parseBody(req, 8 * 1024); } catch (_) { body = {}; }
      const token = String(body.token || config.payments.oauthToken || '').trim();
      if (!token) return fail(res, 400, 'no_token', 'Нет OAuth-токена ЮMoney.');
      try {
        const r = await ym.checkToken(token);
        return sendJSON(res, 200, r);
      } catch (e) {
        return sendJSON(res, 200, { ok: false, error: e.message });
      }
    }

    if (p === '/api/steam/status' && req.method === 'GET') {
      const a = current(req);
      return sendJSON(res, 200, {
        edition: config.edition,
        appId: config.steam.appId || '',
        demo: !!config.steam.demo,
        products: steam.productInfo(config, a.user, dataDir)
      });
    }

    if (p === '/api/steam/demo-grant' && req.method === 'POST') {
      if (!auth.sameOrigin(req)) return fail(res, 403, 'bad_origin', 'Неверный источник запроса.');
      if (config.edition !== 'steam') return fail(res, 409, 'not_steam', 'Это не Steam-версия.');
      if (!config.steam.demo) return fail(res, 403, 'not_demo', 'Демо-выдача DLC отключена.');
      const a = requireDev(req, res);
      if (!a) return;
      let body;
      try { body = await parseBody(req, 8 * 1024); } catch (_) { return fail(res, 400, 'bad_body', 'Некорректный запрос.'); }
      const r = steam.grantDemo(store, a.user, String(body.productId || ''), body.owned !== false);
      if (!r.ok) return fail(res, 400, 'bad_product', 'Неизвестный набор.');
      return sendJSON(res, 200, {
        ok: true,
        steamProducts: r.owned,
        products: effectiveProducts(a.user)
      });
    }

    if (p === '/api/steam/refresh' && req.method === 'POST') {
      const a = requireUser(req, res);
      if (!a) return;
      return sendJSON(res, 200, {
        products: effectiveProducts(a.user),
        owned: steam.ownedProducts(config, a.user, dataDir)
      });
    }

    return fail(res, 404, 'not_found', 'Неизвестный метод API.');
  }

  function paymentSettingsView() {
    const p = config.payments;
    return {
      receiver: p.receiver || '',
      baseUrl: p.baseUrl || '',
      hasNotificationSecret: !!p.notificationSecret,
      hasOAuthToken: !!p.oauthToken,
      webhookUrl: config.webhookUrl(),
      paymentConfigured: config.paymentConfigured(),
      paymentDemo: config.paymentDemo(),
      envLocked: {
        receiver: !!process.env.YOOMONEY_RECEIVER,
        baseUrl: !!process.env.IG_BASE_URL,
        notificationSecret: !!process.env.YOOMONEY_NOTIFICATION_SECRET,
        oauthToken: !!process.env.YOOMONEY_TOKEN
      }
    };
  }

  async function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(res, 405, 'Method Not Allowed');
    }
    let rel;
    try { rel = decodeURIComponent(pathname); } catch (_) { return sendText(res, 400, 'Bad Request'); }
    rel = rel.replace(/^\/+/, '');
    if (rel === 'pay/success' || rel === 'pay/success/') rel = 'pay-success.html';
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const root = path.resolve(WEB_ROOT);
    let file = path.resolve(root, rel);
    if (file !== root && !file.startsWith(root + path.sep)) return sendText(res, 403, 'Forbidden');
    try {
      const st = await fs.promises.stat(file);
      if (st.isDirectory()) file = path.join(file, 'index.html');
    } catch (_) {
      if (!path.extname(rel)) file = path.join(root, 'index.html');
      else return sendText(res, 404, 'Not Found');
    }
    let data;
    try { data = await fs.promises.readFile(file); } catch (_) { return sendText(res, 404, 'Not Found'); }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const headers = {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': ext === '.html' ? 'no-store' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    res.end(data);
  }

  const CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' data:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://yoomoney.ru"
  ].join('; ');

  const server = http.createServer(async (req, res) => {
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      res.setHeader('Content-Security-Policy', CSP);

      const u = new URL(req.url || '/', 'http://' + (req.headers.host || '127.0.0.1'));
      if (u.pathname.startsWith('/api/')) {
        await handleApi(req, res, u);
        return;
      }
      await serveStatic(req, res, u.pathname);
    } catch (e) {
      console.error('[server]', e && e.stack ? e.stack : e);
      if (!res.headersSent) {
        sendJSON(res, e && e.status ? e.status : 500, {
          error: 'server_error',
          message: 'Внутренняя ошибка сервера.'
        });
      } else {
        try { res.end(); } catch (_) {}
      }
    }
  });

  function listen(port = 0, host = '127.0.0.1') {
    return new Promise((resolve, reject) => {
      const onError = err => { server.removeListener('listening', onListening); reject(err); };
      const onListening = () => {
        server.removeListener('error', onError);
        resolve({ port: server.address().port, host, server });
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, host);
    });
  }

  function close() {
    clearInterval(reconcileTimer);
    return new Promise(resolve => {
      try { server.close(() => resolve()); } catch (_) { resolve(); }
    });
  }

  return { server, config, store, dataDir, listen, close, publicConfig };
}

module.exports = { createApp };
