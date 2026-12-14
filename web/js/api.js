/* Клиент API: аккаунты, сохранения, магазин, оплата, режим разработчика. */
class APIError extends Error {
  constructor(status, code, message, data) {
    super(message || 'Ошибка запроса');
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const API = {
  online: true,
  lastError: null,

  async request(path, opts = {}) {
    const method = opts.method || 'GET';
    const headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
    let body;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(path, {
        method,
        headers,
        body,
        credentials: 'same-origin',
        signal: AbortSignal.timeout(opts.timeout || 15000)
      });
    } catch (e) {
      API.online = false;
      const err = new APIError(0, 'network', 'Нет связи с сервером. Проверь, что приложение запущено.');
      API.lastError = err;
      throw err;
    }
    API.online = true;
    const ct = String(res.headers.get('content-type') || '');
    let data = null;
    try {
      data = ct.includes('application/json') ? await res.json() : await res.text();
    } catch (_) { data = null; }
    if (!res.ok) {
      const msg = (data && data.message) || 'Ошибка ' + res.status;
      const err = new APIError(res.status, (data && data.error) || 'http_' + res.status, msg, data);
      API.lastError = err;
      throw err;
    }
    return data;
  },

  get(p, o) { return this.request(p, Object.assign({ method: 'GET' }, o)); },
  post(p, body, o) { return this.request(p, Object.assign({ method: 'POST', body }, o)); },
  put(p, body, o) { return this.request(p, Object.assign({ method: 'PUT', body }, o)); },

  config() { return this.get('/api/config'); },
  me() { return this.get('/api/me'); },
  register(email, password) { return this.post('/api/auth/register', { email, password }); },
  login(email, password) { return this.post('/api/auth/login', { email, password }); },
  logout() { return this.post('/api/auth/logout'); },

  getSave() { return this.get('/api/save'); },
  putSave(saveData) { return this.put('/api/save', { save: saveData }); },

  shop() { return this.get('/api/shop'); },
  buy(productId) { return this.post('/api/shop/buy', { productId }); },
  order(id) { return this.get('/api/orders/' + encodeURIComponent(id)); },
  orders() { return this.get('/api/orders'); },
  mockPay(orderId) { return this.post('/api/payments/mock/' + encodeURIComponent(orderId) + '/pay'); },

  devState() { return this.get('/api/dev/state'); },
  devVerify(code) { return this.post('/api/dev/verify', { code }); },
  devGrantAll() { return this.post('/api/dev/grant-all'); },
  devRevokeAll() { return this.post('/api/dev/revoke-all'); },

  ownerBind() { return this.post('/api/owner/bind'); },
  ownerQr() { return this.get('/api/owner/qr'); },
  paymentSettings() { return this.get('/api/owner/payment-settings'); },
  savePaymentSettings(patch) { return this.put('/api/owner/payment-settings', patch); },
  checkYoomoney(token) { return this.post('/api/owner/yoomoney/check', { token: token || '' }); },

  steamStatus() { return this.get('/api/steam/status'); },
  steamDemoGrant(productId, owned) { return this.post('/api/steam/demo-grant', { productId, owned }); },
  steamRefresh() { return this.post('/api/steam/refresh'); }
};

function apiMessage(err) {
  if (!err) return 'Неизвестная ошибка';
  if (err.code === 'network') return 'Нет связи с сервером.';
  return err.message || 'Ошибка';
}
