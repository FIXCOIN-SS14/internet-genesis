/* Режим разработчика: TOTP Google Authenticator, выдача наборов, оплата. */
const DevUI = {
  state: null,
  qr: null,
  pay: null,
  steam: null,

  async mount(root) {
    if (!root) return;
    if (Shell.offline) {
      root.innerHTML = '<p class="bad">Сервер недоступен.</p><p class="dim">Режим разработчика требует локальный сервер приложения.</p>';
      return;
    }
    if (!ENT.user) {
      root.innerHTML = '<p class="dim">Войди в аккаунт. Режим разработчика доступен только владельцу проекта.</p><div class="row gap"><button class="btn primary" data-s="login">Войти</button><button class="btn" data-s="register">Регистрация</button></div>';
      return;
    }
    root.innerHTML = '<div class="loading-line">Проверяем доступ…</div>';
    let st;
    try { st = await API.devState(); } catch (e) {
      if (root.isConnected) root.innerHTML = '<p class="bad">' + esc(apiMessage(e)) + '</p>';
      return;
    }
    if (!root.isConnected) return;
    this.state = st;
    if (!st.isOwner) {
      root.innerHTML = this.notOwnerHTML(st);
      setDev(false);
      return;
    }
    if (!st.devActive) setDev(false);
    else setDev(true, st.devUntil);
    if (!st.totpEnrolled || st.devActive) {
      try { this.qr = await API.ownerQr(); } catch (_) { this.qr = null; }
    } else {
      this.qr = null;
    }
    if (st.devActive) {
      try { this.pay = await API.paymentSettings(); } catch (_) { this.pay = null; }
      if (ENT.edition === 'steam') {
        try { this.steam = await API.steamStatus(); } catch (_) { this.steam = null; }
      }
    }
    if (!root.isConnected) return;
    root.innerHTML = this.ownerHTML(st);
    if (!root.isConnected) return;
    const code = document.getElementById('devCode');
    if (code) setTimeout(() => code.focus(), 80);
  },

  notOwnerHTML(st) {
    if (!st.ownerBound) {
      return '<div class="dev-hero"><span class="dev-badge">⌘</span><div><h3>Режим разработчика</h3><p class="dim">Владелец ещё не привязан. Это можно сделать один раз на компьютере, где запущено приложение.</p></div></div>' +
        (st.local
          ? '<div class="dev-card"><b>Привязать владельца</b><p class="dim">Текущий аккаунт станет владельцем. После привязки появится QR для Google Authenticator. Код из приложения будет требоваться каждый раз.</p><button class="btn primary" data-s="owner-bind">Привязать мой аккаунт как владельца</button></div>'
          : '<div class="dev-card"><b>Владелец не привязан</b><p class="dim">Привязка возможна только с localhost. Для сервера задай OWNER_EMAIL и OWNER_TOTP_SECRET.</p></div>') +
        '<p class="dim small">TOTP-секрет хранится только на сервере. Google Authenticator синхронизирует его с твоим Google-аккаунтом.</p>';
    }
    return '<div class="dev-hero"><span class="dev-badge">⌘</span><div><h3>Только для владельца</h3><p class="dim">Сервер привязан к аккаунту владельца. Войди под ним, чтобы открыть режим разработчика.</p></div></div>';
  },

  ownerHTML(st) {
    const active = st.devActive;
    const until = st.devUntil ? new Date(st.devUntil).toLocaleTimeString('ru-RU') : '';
    const qr = this.qr;
    const setup = '<div class="dev-card"><div class="dev-card-head"><b>Google Authenticator</b><span class="' + (st.totpConfigured ? 'ok' : 'warn') + '">' + (st.totpConfigured ? 'TOTP настроен' : 'нет секрета') + '</span></div>' +
      '<p class="dim">Добавь ключ в Google Authenticator (Ввести ключ вручную) или отсканируй QR. Приложение привязывается к твоему Google-аккаунту.</p>' +
      (qr && qr.qr ? '<div class="qr-wrap"><img src="' + qr.qr + '" alt="QR для Google Authenticator" width="220" height="220"></div>' : '') +
      (qr && qr.secret ? '<div class="secret-row"><code>' + esc(qr.secret.replace(/(.{4})/g, '$1 ').trim()) + '</code><button class="btn small" data-s="copy" data-v="' + esc(qr.secret) + '">Копировать</button></div>' : '') +
      (qr && qr.otpauth ? '<details><summary>otpauth-ссылка</summary><code class="otpauth">' + esc(qr.otpauth) + '</code></details>' : '') +
      (!qr && st.totpEnrolled && !st.devActive ? '<p class="dim small">QR скрыт: сначала подтверди код из приложения. Для повторного показа QR нужен активный режим разработчика.</p>' : '') +
      '</div>';
    const verify = active
      ? '<div class="dev-card ok-card"><div class="dev-card-head"><b>Режим активен</b><span class="ok">до ' + esc(until) + '</span></div><p class="dim">Доступ к выдаче наборов и настройкам оплаты открыт на 30 минут.</p><div class="row gap wrap"><button class="btn" data-s="dev-exit">Выйти из режима</button></div></div>'
      : '<div class="dev-card"><b>Подтверди код</b><p class="dim">Введи 6 цифр из Google Authenticator. Код меняется каждые 30 секунд.</p><div class="row gap"><input id="devCode" class="code-input" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code"><button class="btn primary" data-s="dev-verify">Подтвердить</button></div><p class="dim small">Ошибки ограничены: 12 попыток за 10 минут.</p></div>';
    let grant = '';
    if (active) {
      grant = '<div class="dev-card"><div class="dev-card-head"><b>Наборы и модули</b>' + (st.devAll ? '<span class="ok">все открыты</span>' : '<span class="dim">по покупкам</span>') + '</div>' +
        '<p class="dim">Выдача всех наборов бесплатно действует на этот аккаунт. Покупки не затрагиваются.</p>' +
        '<div class="row gap wrap"><button class="btn primary" data-s="dev-grant">Открыть все модули бесплатно</button><button class="btn" data-s="dev-revoke"' + (st.devAll ? '' : ' disabled') + '>Закрыть выданные</button></div>' +
        '<h4>Читы</h4><div class="row gap wrap">' +
        [['cr', '+1000 ¤'], ['users', '+1000 польз.'], ['rp', '+500 ОИ'], ['sp', '+50 ✦'], ['tech', 'Изучить всё'], ['yr', '+10 лет'], ['speed', 'Ускорение ×2 на 10 мин'], ['fixall', 'Починить всё'], ['brk', 'Сломать узел'], ['event', 'Случайное событие'], ['clearfx', 'Сбросить эффекты'], ['save', 'Сохранить сейчас']]
          .map(([v, n]) => '<button class="btn small" data-s="dev-cheat" data-v="' + v + '">' + n + '</button>').join('') +
        '</div></div>';
      grant += this.paymentHTML();
      if (ENT.edition === 'steam') grant += this.steamHTML();
    }
    return '<div class="dev-hero"><span class="dev-badge">⌘</span><div><h3>Режим разработчика</h3><p class="dim">Владелец: <b>' + esc(ENT.user.email) + '</b>' + (st.devAll ? ' · все наборы выданы' : '') + '</p></div></div>' + setup + verify + grant +
      '<p class="dim small">Код TOTP проверяется на сервере. Секрет и платёжные токены не попадают в сохранение игры.</p>';
  },

  paymentHTML() {
    const p = this.pay;
    if (!p) return '<div class="dev-card"><b>Оплата</b><p class="bad">Не удалось загрузить настройки оплаты.</p></div>';
    if (ENT.edition === 'steam') return '';
    const lock = p.envLocked || {};
    const field = (id, label, val, ph, disabled, type = 'text') => '<label class="pay-field">' + label + '<input id="' + id + '" type="' + type + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"' + (disabled ? ' disabled' : '') + ' autocomplete="off"></label>';
    return '<div class="dev-card"><div class="dev-card-head"><b>ЮMoney</b><span class="' + (p.paymentConfigured ? 'ok' : 'warn') + '">' + (p.paymentConfigured ? 'оплата настроена' : 'демо-режим') + '</span></div>' +
      '<p class="dim">Кошелёк принимает платежи через quickpay. Подтверждение — OAuth-токен с правом operation-history или публичный webhook с секретом уведомлений.</p>' +
      field('payReceiver', 'Кошелёк (receiver)', p.receiver, '4100…', lock.receiver) +
      field('payBase', 'Публичный адрес сервера (baseUrl)', p.baseUrl, 'https://game.example.com', lock.baseUrl) +
      field('paySecret', 'Секрет уведомлений', '', p.hasNotificationSecret ? 'уже задан · оставь пустым' : 'notification secret', lock.notificationSecret, 'password') +
      field('payToken', 'OAuth-токен ЮMoney', '', p.hasOAuthToken ? 'уже задан · оставь пустым' : 'operation-history', lock.oauthToken, 'password') +
      (p.webhookUrl ? '<div class="secret-row"><code>' + esc(p.webhookUrl) + '</code><button class="btn small" data-s="copy" data-v="' + esc(p.webhookUrl) + '">Копировать</button></div>' : '<p class="dim small">Укажи baseUrl, чтобы получить адрес webhook.</p>') +
      '<div class="row gap wrap"><button class="btn primary" data-s="pay-save">Сохранить</button><button class="btn" data-s="ym-check">Проверить OAuth-токен</button></div>' +
      '<p class="dim small">Демо-режим включается автоматически, пока не заданы кошелёк и способ подтверждения. Реальные деньги в демо не списываются.</p></div>';
  },

  steamHTML() {
    const st = this.steam;
    if (!st) return '<div class="dev-card"><b>Steam</b><p class="bad">Не удалось загрузить статус Steam.</p></div>';
    const owned = new Set((st.products || []).filter(p => p.owned).map(p => p.id));
    return '<div class="dev-card"><div class="dev-card-head"><b>Steam DLC</b><span class="' + (st.demo ? 'warn' : 'ok') + '">' + (st.demo ? 'демо' : 'Steamworks') + '</span></div>' +
      '<p class="dim">В Steam-версии наборы продаются как DLC. Для реальной проверки нужны STEAM_APPID, IG_DLC_* и steamworks.js в Electron-сборке.</p>' +
      IG.PRODUCTS.map(p => '<label class="setting-row check compact"><div><b>' + esc(p.name) + '</b><small>DLC ' + esc((st.products || []).find(x => x.id === p.id) ? ((st.products.find(x => x.id === p.id).dlcId) || 'не настроен') : '') + '</small></div><input type="checkbox" data-s="steam-demo-toggle" data-v="' + p.id + '"' + (owned.has(p.id) ? ' checked' : '') + '></label>').join('') +
      '<p class="dim small">Демо-переключатели действуют только при IG_STEAM_DEMO=1 (по умолчанию).</p></div>';
  },

  action(name, value, el) {
    if (name === 'owner-bind') { this.bind(); return true; }
    if (name === 'dev-verify') { this.verify(); return true; }
    if (name === 'dev-grant') { this.grant(true); return true; }
    if (name === 'dev-revoke') { this.grant(false); return true; }
    if (name === 'dev-cheat') { if (devOn) { A.dev(value); this.remount(); } return true; }
    if (name === 'dev-exit') { setDev(false); Toast.show('Режим разработчика скрыт', 'info', 'Код снова потребуется.', '⌘'); this.remount(); return true; }
    if (name === 'pay-save') { this.savePay(); return true; }
    if (name === 'ym-check') { this.checkToken(); return true; }
    if (name === 'steam-demo-toggle') { this.steamToggle(value, el && el.checked); return true; }
    if (name === 'copy') { this.copy(value); return true; }
    return false;
  },

  remount() {
    const root = document.getElementById('devRoot');
    if (root) this.mount(root);
  },

  async bind() {
    try {
      const r = await API.ownerBind();
      Toast.show('Владелец привязан', 'ok', r.email, '⌘');
      this.qr = r;
      const data = await API.me();
      applyConfig(data.config);
      applyUser(data.user);
      this.remount();
    } catch (e) {
      Toast.show('Не удалось привязать', 'bad', apiMessage(e), '!');
    }
  },

  async verify() {
    const input = document.getElementById('devCode');
    const code = input ? input.value.replace(/\D/g, '') : '';
    if (code.length !== 6) return Toast.show('Нужно 6 цифр', 'bad', '', '!');
    try {
      const r = await API.devVerify(code);
      setDev(true, r.devUntil);
      Toast.show('Режим разработчика включён', 'ok', 'Доступ на 30 минут.', '⌘');
      if (window.Sound) Sound.play('ok');
      this.remount();
    } catch (e) {
      Toast.show('Код не подошёл', 'bad', apiMessage(e), '!');
      if (input) { input.value = ''; input.focus(); }
    }
  },

  async grant(on) {
    try {
      const r = on ? await API.devGrantAll() : await API.devRevokeAll();
      if (ENT.user) { ENT.user.products = r.products.slice(); ENT.user.devAll = on; }
      ENT.owned = new Set(r.products || []);
      ENT.devAll = on;
      techMemo = {};
      refreshGates();
      Shell.refreshAccountUI();
      Toast.show(on ? 'Все модули открыты' : 'Выданные модули закрыты', on ? 'ok' : 'info', 'Для этого аккаунта.', '⌘');
      if (on) Shell.celebrate(50);
      this.remount();
    } catch (e) {
      Toast.show('Не удалось изменить доступ', 'bad', apiMessage(e), '!');
    }
  },

  async savePay() {
    const get = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    const patch = {};
    if (!(this.pay && this.pay.envLocked && this.pay.envLocked.receiver)) patch.receiver = get('payReceiver');
    if (!(this.pay && this.pay.envLocked && this.pay.envLocked.baseUrl)) patch.baseUrl = get('payBase');
    const sec = get('paySecret');
    const tok = get('payToken');
    if (sec) patch.notificationSecret = sec;
    if (tok) patch.oauthToken = tok;
    try {
      this.pay = await API.savePaymentSettings(patch);
      Toast.show('Настройки оплаты сохранены', 'ok', this.pay.paymentConfigured ? 'Режим оплаты включён.' : 'Пока демо-режим.', '¤');
      this.remount();
    } catch (e) {
      Toast.show('Не удалось сохранить', 'bad', apiMessage(e), '!');
    }
  },

  async checkToken() {
    const inp = document.getElementById('payToken');
    const token = inp ? inp.value.trim() : '';
    try {
      const r = await API.checkYoomoney(token);
      if (r.ok) Toast.show('Токен работает', 'ok', 'Операций в истории: ' + (r.count || 0), '¤');
      else Toast.show('Токен не принят', 'bad', r.error || 'Проверь права operation-history.', '!');
    } catch (e) {
      Toast.show('Проверка не удалась', 'bad', apiMessage(e), '!');
    }
  },

  async steamToggle(pid, on) {
    try {
      const r = await API.steamDemoGrant(pid, on);
      if (ENT.user) ENT.user.products = r.products.slice();
      ENT.owned = new Set(r.products || []);
      techMemo = {};
      refreshGates();
      Toast.show(on ? 'DLC выдан (демо)' : 'DLC убран (демо)', on ? 'ok' : 'info', IG.PRODUCT_BY_ID[pid] ? IG.PRODUCT_BY_ID[pid].name : pid, '◆');
    } catch (e) {
      Toast.show('Не удалось изменить DLC', 'bad', apiMessage(e), '!');
      this.remount();
    }
  },

  copy(text) {
    try {
      navigator.clipboard.writeText(text);
      Toast.show('Скопировано', 'ok', '', '⧉');
    } catch (_) {
      Toast.show('Не удалось скопировать', 'bad', 'Выдели текст вручную.', '!');
    }
  }
};

window.DevUI = DevUI;
