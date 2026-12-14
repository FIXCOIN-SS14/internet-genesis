/* Магазин наборов, оплата ЮMoney и Steam DLC. */
const ShopUI = {
  data: null,
  loading: false,
  error: null,
  current: null,
  poll: null,
  focusPid: null,

  async load(force) {
    if (this.data && !force) return this.data;
    this.loading = true;
    try {
      this.data = await API.shop();
      this.error = null;
    } catch (e) {
      this.error = apiMessage(e);
      this.data = {
        edition: ENT.edition,
        paymentDemo: true,
        products: IG.PRODUCTS.map(p => Object.assign({}, p, { owned: ENT.owned.has(p.id) }))
      };
    } finally {
      this.loading = false;
    }
    return this.data;
  },

  async mount(root, focusPid) {
    if (!root) return;
    this.focusPid = focusPid || null;
    root.innerHTML = '<div class="loading-line">Загружаем наборы…</div>';
    const data = await this.load(true);
    if (!root.isConnected) return;
    root.innerHTML = this.renderHTML(data);
    this.loadOrders();
    if (this.focusPid) {
      const pid = this.focusPid;
      this.focusPid = null;
      setTimeout(() => this.focus(pid), 100);
    }
  },

  renderHTML(data) {
    const steam = data.edition === 'steam';
    const demo = steam ? false : data.paymentDemo;
    const header = '<div class="shop-head"><div><h3>Наборы модулей</h3><p class="dim">Бесплатная база: Интернет, кабель, сервер и генератор. Наборы открывают остальные модули и технологии. Офис — отдельный набор.</p></div>' +
      '<span class="edition-pill ' + (steam ? 'steam' : '') + '">' + (steam ? 'Steam DLC' : (demo ? 'ЮMoney · демо' : 'ЮMoney')) + '</span></div>';
    const notice = steam
      ? '<div class="shop-notice">Steam-версия: каждый набор — отдельный DLC. Купленные DLC проверяются через Steam. После покупки нажми «Проверить».' + (data.steam && data.steam.demo ? ' Сейчас включён демо-режим Steam.' : '') + '</div>'
      : (demo
        ? '<div class="shop-notice demo">Демо-режим оплаты: реальные деньги не списываются. Владелец может настроить кошелёк и OAuth-токен ЮMoney в разделе «Разработчик».</div>'
        : '<div class="shop-notice ok">Оплата ЮMoney подключена. После подтверждения платёж обрабатывается автоматически.</div>');
    const cards = (data.products || []).map(p => this.cardHTML(p, data)).join('');
    return header + notice + '<div class="shop-grid">' + cards + '</div>' +
      '<div class="shop-how"><h4>Как это работает</h4><div class="how-grid"><div><b>1</b><span>Войди в аккаунт</span></div><div><b>2</b><span>' + (steam ? 'Купи DLC в Steam' : 'Оплати через ЮMoney') + '</span></div><div><b>3</b><span>Набор появится в игре</span></div></div></div>' +
      '<div id="shopOrders"></div>';
  },

  cardHTML(p, data) {
    const steam = data.edition === 'steam';
    const owned = !!p.owned || ENT.owned.has(p.id) || (p.id === 'office' && ENT.devAll);
    const groups = IG.GROUPS.filter(g => g.product === p.id).map(g => g.name).join(' + ');
    const mods = (p.modules || []).map(m => {
      const md = B.mods[m];
      return md ? '<span class="mod-chip" title="' + esc(md.n) + '">' + (GL[m] || '◆') + ' ' + esc(md.n) + '</span>' : '';
    }).join('');
    const feats = (p.features || []).map(f => '<li>' + esc(f) + '</li>').join('');
    const price = '<div class="price-row"><span class="price-old">' + (p.oldPriceRub ? p.oldPriceRub + ' ₽' : '') + '</span><span class="price">' + (steam ? (p.steam && p.steam.dlcId ? 'DLC' : 'DLC не настроен') : p.priceRub + ' ₽') + '</span></div>';
    let btn = '';
    if (owned) btn = '<button class="btn buy owned" disabled>✓ Уже открыто</button>';
    else if (steam) {
      if (p.steam && p.steam.demo) btn = '<button class="btn buy" data-s="steam-demo" data-v="' + p.id + '">Выдать DLC (демо)</button>';
      else if (p.steam && p.steam.storeUrl) btn = '<button class="btn primary buy" data-s="buy" data-v="' + p.id + '">Открыть в Steam</button>';
      else btn = '<button class="btn buy" disabled>DLC не настроен</button>';
    } else {
      btn = '<button class="btn primary buy" data-s="buy" data-v="' + p.id + '">' + (data.paymentDemo ? 'Купить · демо' : 'Купить за ' + p.priceRub + ' ₽') + '</button>';
    }
    return '<article class="shop-card" data-pid="' + p.id + '" style="--c1:' + p.color + ';--c2:' + p.color2 + '">' +
      '<div class="shop-card-top"><span class="shop-icon">' + (p.icon || '◆') + '</span>' + (p.badge ? '<span class="shop-badge">' + esc(p.badge) + '</span>' : '') + (owned ? '<span class="shop-owned">✓</span>' : '') + '</div>' +
      '<div class="shop-card-body"><small class="shop-group">' + esc(groups) + '</small><h4>' + esc(p.name) + '</h4><p class="shop-tagline">' + esc(p.tagline) + '</p>' +
      '<div class="mod-chips">' + (mods || '<span class="mod-chip">▤ офис и команда</span>') + '</div>' +
      '<ul class="feature-list">' + feats + '</ul>' + price + btn + '</div></article>';
  },

  async loadOrders() {
    const box = document.getElementById('shopOrders');
    if (!box) return;
    if (!ENT.user) { box.innerHTML = '<p class="dim">История заказов доступна после входа в аккаунт.</p>'; return; }
    box.innerHTML = '<h4>История заказов</h4><div class="loading-line">Загружаем…</div>';
    try {
      const r = await API.orders();
      if (!box.isConnected) return;
      if (!r.orders || !r.orders.length) { box.innerHTML = '<h4>История заказов</h4><p class="dim">Покупок пока нет.</p>'; return; }
      box.innerHTML = '<h4>История заказов</h4>' + r.orders.map(o => {
        const p = IG.PRODUCT_BY_ID[o.productId];
        const st = o.status === 'paid' ? '<span class="ok">оплачен</span>' : '<span class="warn">ожидает</span>';
        return '<div class="order-row"><div><b>' + esc(p ? p.name : o.productId) + '</b><small>' + new Date(o.createdAt).toLocaleString('ru-RU') + (o.demo ? ' · демо' : '') + '</small></div><div>' + st + ' <b>' + o.amount + ' ₽</b></div></div>';
      }).join('');
    } catch (e) {
      if (box.isConnected) box.innerHTML = '<h4>История заказов</h4><p class="dim">' + esc(apiMessage(e)) + '</p>';
    }
  },

  focus(pid) {
    const el = document.querySelector('.shop-card[data-pid="' + pid + '"]');
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('focus');
    setTimeout(() => el.classList.remove('focus'), 2200);
  },

  async buy(pid) {
    const p = IG.PRODUCT_BY_ID[pid];
    if (!p) return;
    if (ENT.devAll || ENT.owned.has(pid)) return Toast.show('Набор уже открыт', 'ok', p.name, '✓');
    if (!ENT.user) { Shell.pendingProduct = pid; if (window.AuthUI) AuthUI.open('login', 'Чтобы купить «' + p.name + '», войди в аккаунт.'); return; }
    if (Shell.offline) return Toast.show('Нет связи', 'bad', 'Покупки временно недоступны.', '!');
    let r;
    try {
      r = await API.buy(pid);
    } catch (e) {
      if (e.status === 401) { Shell.pendingProduct = pid; AuthUI.open('login', 'Сессия истекла. Войди снова.'); return; }
      if (e.status === 409) { Toast.show('Набор уже открыт', 'ok', '', '✓'); if (Shell.tab === 'shop') this.mount(document.getElementById('shopRoot')); return; }
      return Toast.show('Не удалось начать покупку', 'bad', apiMessage(e), '!');
    }
    if (r.provider === 'steam') {
      if (r.demo) return this.showSteamDemo(p);
      return this.showSteam(p, r);
    }
    if (r.demo) return this.showDemo(p, r.orderId);
    return this.showPayment(p, r);
  },

  showSteamDemo(p) {
    if (!p) return;
    const owner = ENT.user && ENT.user.isOwner;
    const html = '<div class="pay"><div class="pay-icon">◆</div><h3>' + esc(p.name) + '</h3><p class="dim">Steam-демо: реальная покупка DLC не выполняется. ' + (owner ? 'Владелец может выдать DLC для проверки (нужен режим разработчика).' : 'Выдача доступна только владельцу в демо-режиме.') + '</p>' +
      (owner ? '<button class="btn primary" data-s="steam-demo-grant" data-v="' + p.id + '">Выдать DLC (демо)</button>' : '<button class="btn" data-s="settings-tab" data-v="dev">Открыть режим разработчика</button>') +
      '</div>';
    Shell.modal(html, { title: 'Steam DLC', subtitle: p.name, small: true });
  },

  showSteam(p, r) {
    this.current = { pid: p.id, url: r.url };
    const html = '<div class="pay"><div class="pay-icon">◆</div><h3>' + esc(p.name) + '</h3><p class="dim">Страница DLC откроется в Steam. После покупки вернись и нажми «Проверить покупку».</p>' +
      '<div class="pay-actions"><button class="btn primary" data-s="open-payment">Открыть в Steam</button><button class="btn" data-s="steam-refresh">Проверить покупку</button></div>' +
      '<p class="dim small">DLC: ' + esc(r.dlcId || '—') + '</p></div>';
    Shell.modal(html, { title: 'Steam DLC', subtitle: p.name, small: true });
    if (r.url) this.openExternal(r.url);
  },

  showDemo(p, orderId) {
    this.current = { pid: p.id, orderId, demo: true };
    const html = '<div class="pay"><div class="pay-icon">◇</div><h3>' + esc(p.name) + '</h3><div class="demo-banner">Демо-оплата · реальные деньги не списываются</div>' +
      '<p class="dim">Набор будет открыт сразу после подтверждения. Для реальной оплаты владелец настраивает ЮMoney в разделе «Разработчик».</p>' +
      '<div class="pay-actions"><button class="btn primary" data-s="mock-pay" data-v="' + orderId + '">Подтвердить демо-оплату</button><button class="btn" data-s="close-modal">Отмена</button></div>' +
      '<p class="dim small">Заказ ' + esc(orderId) + '</p></div>';
    Shell.modal(html, { title: 'Оплата', subtitle: p.name, small: true });
  },

  showPayment(p, r) {
    this.current = { pid: p.id, orderId: r.orderId, url: r.url, demo: false };
    const html = '<div class="pay"><div class="pay-icon">¤</div><h3>' + esc(p.name) + '</h3><div class="pay-sum">' + p.priceRub + ' ₽</div>' +
      '<p class="dim">Оплата на защищённой странице ЮMoney. После подтверждения набор откроется автоматически.</p>' +
      '<div class="pay-status" id="payStatus"><span class="spinner"></span> Ожидаем оплату…</div>' +
      '<div class="pay-actions"><button class="btn primary" data-s="open-payment">Открыть оплату</button><button class="btn" data-s="check-order" data-v="' + r.orderId + '">Проверить</button></div>' +
      '<p class="dim small">Заказ ' + esc(r.orderId) + '</p></div>';
    Shell.modal(html, { title: 'Оплата ЮMoney', subtitle: p.name, small: true, onClose: () => this.stopPoll() });
    if (r.url) this.openExternal(r.url);
    this.startPoll(r.orderId, p.id);
  },

  openExternal(url) {
    if (!url) return;
    try {
      if (window.igDesktop && window.igDesktop.openExternal) { window.igDesktop.openExternal(url); return; }
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (_) {}
  },

  startPoll(orderId, pid) {
    this.stopPoll();
    let tries = 0;
    const run = async () => {
      tries++;
      try {
        const r = await API.order(orderId);
        this.updatePayStatus(r.order.status);
        if (r.order.status === 'paid') { this.onPaid(r, pid); return; }
      } catch (e) {
        this.updatePayStatus('error', apiMessage(e));
      }
      if (tries < 200) this.poll = setTimeout(run, 3000);
    };
    this.poll = setTimeout(run, 1800);
  },

  stopPoll() {
    if (this.poll) { clearTimeout(this.poll); this.poll = null; }
  },

  updatePayStatus(status, text) {
    const el = document.getElementById('payStatus');
    if (!el) return;
    if (status === 'paid') { el.className = 'pay-status ok'; el.innerHTML = '✓ Оплачено'; return; }
    if (status === 'error') { el.className = 'pay-status bad'; el.innerHTML = '! ' + esc(text || 'Ошибка'); return; }
    if (status === 'pending') { el.innerHTML = '<span class="spinner"></span> Ожидаем оплату…'; return; }
  },

  async checkOrder(orderId) {
    try {
      const r = await API.order(orderId);
      this.updatePayStatus(r.order.status);
      if (r.order.status === 'paid') return this.onPaid(r, this.current && this.current.pid);
      Toast.show('Оплата ещё не пришла', 'info', 'Если ты только что заплатил, подожди 10–20 секунд.', '⌛');
    } catch (e) {
      Toast.show('Не удалось проверить', 'bad', apiMessage(e), '!');
    }
  },

  onPaid(r, pid) {
    this.stopPoll();
    this.applyProducts(r.products);
    Shell.closeModal();
    Shell.purchaseDone(pid || (this.current && this.current.pid));
    this.current = null;
  },

  async mockPay(orderId) {
    try {
      const r = await API.mockPay(orderId);
      this.applyProducts(r.products);
      this.stopPoll();
      Shell.closeModal();
      Shell.purchaseDone(this.current && this.current.pid);
      this.current = null;
      if (Shell.tab === 'shop' && Shell._modal) this.mount(document.getElementById('shopRoot'));
    } catch (e) {
      Toast.show('Демо-оплата не прошла', 'bad', apiMessage(e), '!');
    }
  },

  async steamDemoGrant(pid) {
    try {
      const r = await API.steamDemoGrant(pid, true);
      this.applyProducts(r.products);
      Shell.closeModal();
      Shell.purchaseDone(pid);
      if (Shell.tab === 'shop' && Shell._modal) this.mount(document.getElementById('shopRoot'));
    } catch (e) {
      Toast.show('Не удалось выдать DLC', 'bad', apiMessage(e), '!');
    }
  },

  async steamRefresh() {
    if (!this.current) return Toast.show('Нет активной покупки', 'info', 'Открой карточку DLC заново.', '◆');
    try {
      if (window.igDesktop && window.igDesktop.refreshSteam) {
        try { await window.igDesktop.refreshSteam(); } catch (_) {}
      }
      const r = await API.steamRefresh();
      this.applyProducts(r.products);
      const owned = (r.products || []).includes(this.current && this.current.pid);
      if (owned) { Shell.closeModal(); Shell.purchaseDone(this.current.pid); }
      else Toast.show('DLC пока не куплен', 'info', 'Заверши покупку в Steam и попробуй снова.', '◆');
    } catch (e) {
      Toast.show('Не удалось проверить DLC', 'bad', apiMessage(e), '!');
    }
  },

  applyProducts(products) {
    if (!ENT.user || !Array.isArray(products)) return;
    ENT.user.products = products.slice();
    ENT.owned = new Set(products);
    techMemo = {};
    refreshGates();
    Shell.refreshAccountUI();
  },

  action(name, value) {
    if (name === 'buy') { this.buy(value); return true; }
    if (name === 'mock-pay') { this.mockPay(value); return true; }
    if (name === 'check-order') { this.checkOrder(value); return true; }
    if (name === 'open-payment') {
      const u = this.current && this.current.url;
      if (u) this.openExternal(u);
      else Toast.show('Ссылка недоступна', 'bad', 'Создай покупку заново.', '!');
      return true;
    }
    if (name === 'steam-demo') { this.showSteamDemo(IG.PRODUCT_BY_ID[value]); return true; }
    if (name === 'steam-demo-grant') { this.steamDemoGrant(value); return true; }
    if (name === 'steam-refresh') { this.steamRefresh(); return true; }
    return false;
  }
};

window.ShopUI = ShopUI;
