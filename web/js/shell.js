/* Оболочка приложения: экраны, меню, модальные окна, настройки, уведомления. */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const Toast = {
  show(title, kind = 'info', text = '', icon = '') {
    const box = document.getElementById('toasts');
    if (!box) return;
    while (box.children.length >= 4) box.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = '<span class="toast-icon">' + esc(icon || ({ ok: '✓', bad: '!', event: '✦', ach: '★', buy: '◆', info: 'i' }[kind] || '•')) + '</span><div class="toast-main"><b>' + esc(title) + '</b>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div><button class="toast-x" aria-label="Закрыть">×</button>';
    box.appendChild(el);
    const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 220); };
    el.querySelector('.toast-x').onclick = kill;
    setTimeout(kill, kind === 'bad' ? 6500 : 4800);
  }
};
window.Toast = Toast;

const Shell = {
  booted: false,
  gameActive: false,
  tab: 'account',
  pendingProduct: null,
  shopFocus: null,
  offline: false,
  _modal: null,
  _modalClose: null,
  _confirm: null,
  _eventChoice: null,

  async boot() {
    this.bindGlobal();
    this.applySettings();
    try {
      const data = await API.config();
      applyConfig(data.config);
      ENT.offline = false;
      if (data.user) {
        applyUser(data.user);
        await SaveManager.attach(data.user, 'boot');
      } else {
        applyUser(null);
        SaveManager.setStatus('local', 'локально');
      }
    } catch (e) {
      this.offline = true;
      ENT.offline = true;
      ENT.paymentDemo = true;
      applyUser(null);
      SaveManager.setStatus('error', 'офлайн');
      const ob = document.getElementById('offlineBanner');
      if (ob) ob.hidden = false;
    }
    this.applySettings();
    this.updateEdition();
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.refreshNews();
    this.hideBoot();
    this.showMenu();
    Quests.daily();
    this.booted = true;
    if (window.MenuBg) MenuBg.start();
  },

  hideBoot() {
    const b = document.getElementById('boot');
    const app = document.getElementById('app');
    if (app) app.hidden = false;
    if (b) {
      b.classList.add('gone');
      setTimeout(() => b.remove(), 500);
    }
  },

  bindGlobal() {
    if (this._bound) return;
    this._bound = true;
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-s]');
      if (!el) return;
      if (el.tagName === 'BUTTON' && !el.disabled) { if (window.Sound) Sound.play('click'); }
      this.action(el.dataset.s, el.dataset.v, el);
    });
    document.addEventListener('change', e => {
      if (e.target && e.target.id === 'importSave') {
        const f = e.target.files && e.target.files[0];
        if (f) this.importSaveFile(f);
        e.target.value = '';
        return;
      }
      const el = e.target.closest('[data-s]');
      if (el && el.type === 'checkbox') this.action(el.dataset.s, el.checked, el);
    });
    const play = document.getElementById('btnPlay');
    if (play) play.onclick = () => this.play();
    const ticker = document.getElementById('ticker');
    if (ticker) ticker.onclick = () => openWin('n');
    const sync = document.getElementById('syncBadge');
    if (sync) sync.onclick = () => { if (SaveManager.user) this.action('sync-now'); else this.openSettings('account'); };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (typeof pk !== 'undefined' && pk.el && !pk.el.hidden) return;
        this.escape();
        return;
      }
      if (!this.gameActive || this._modal) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'm') { e.preventDefault(); this.openSettings('account'); }
      if (k === 't') { e.preventDefault(); openWin('t'); }
      if (k === 'n') { e.preventDefault(); openWin('n'); }
      if (k === 'q') { e.preventDefault(); openWin('q'); }
      if (k === 'o' && officeAllowed()) { e.preventDefault(); openWin('o'); }
    });
    addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  },

  play() {
    if (!this.booted && !this.offline) return;
    if (this._modal) this.closeModal();
    if (this.gameActive) return;
    this.gameActive = true;
    const menu = document.getElementById('screen-menu');
    const game = document.getElementById('screen-game');
    if (menu) menu.hidden = true;
    if (game) game.hidden = false;
    document.body.classList.add('playing');
    if (window.MenuBg) MenuBg.stop();
    setTimeout(() => { try { resize(); } catch (_) {} }, 30);
    recalc();
    palette();
    ui();
    this.refreshGameChrome();
    const m = document.getElementById('msg');
    if (m) m.textContent = HINT;
    if (window.Sound) Sound.play('open');
    if ((S.tutorial || 0) < 1) setTimeout(() => this.tutorial(), 450);
    Quests.daily();
  },

  showMenu() {
    if (this._modal) this.closeModal();
    if (typeof pk !== 'undefined' && pk.el) pk.el.hidden = true;
    if (this.gameActive) save();
    this.gameActive = false;
    const menu = document.getElementById('screen-menu');
    const game = document.getElementById('screen-game');
    if (game) game.hidden = true;
    if (menu) menu.hidden = false;
    document.body.classList.remove('playing');
    if (window.MenuBg) MenuBg.start();
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.refreshNews();
    this.updateEdition();
    if (window.Sound) Sound.play('close');
  },

  updateEdition() {
    const label = ENT.edition === 'steam' ? 'Steam' : 'ЮMoney';
    const ed = document.getElementById('editionBadge');
    const fe = document.getElementById('footEdition');
    const fb = document.getElementById('footBuild');
    if (ed) { ed.textContent = label; ed.classList.toggle('steam', ENT.edition === 'steam'); }
    if (fe) fe.textContent = label;
    if (fb) fb.textContent = (window.igDesktop && window.igDesktop.isDesktop) ? 'desktop' : 'web';
  },

  refreshAccountUI() {
    if (!this.booted && !document.getElementById('menuAccount')) return;
    const user = ENT.user;
    const email = user ? user.email : 'Гость';
    const avatar = document.getElementById('menuAvatar');
    const me = document.getElementById('menuEmail');
    const plan = document.getElementById('menuPlan');
    if (avatar) avatar.textContent = user ? (user.email[0] || 'A').toUpperCase() : 'Г';
    if (me) me.textContent = email;
    if (plan) plan.textContent = user ? (user.isOwner ? 'владелец · ' + planLabel() : planLabel()) : (this.offline ? 'офлайн' : 'войди, чтобы сохранять');
    const box = document.getElementById('menuAccount');
    if (!box) return;
    if (user) {
      const chips = IG.PRODUCTS.filter(p => ENT.owned.has(p.id) || (p.id === 'office' && ENT.devAll))
        .map(p => '<span class="plan-chip" style="--pc:' + p.color + '">' + esc(p.name) + '</span>').join('');
      box.innerHTML = '<div class="panel-head"><b>Аккаунт</b><button class="mini-link" data-s="settings">настройки</button></div>' +
        '<div class="account-user"><span class="avatar big">' + esc((user.email[0] || 'A').toUpperCase()) + '</span><div><b>' + esc(user.email) + '</b><small>' + (user.isOwner ? 'владелец проекта' : 'аккаунт') + '</small></div></div>' +
        '<div class="plan-chips">' + (chips || '<span class="plan-chip muted">базовый набор</span>') + '</div>' +
        '<div class="row gap"><button class="btn small" data-s="account">Аккаунт</button><button class="btn small" data-s="shop">Покупки</button><button class="btn small ghost" data-s="logout">Выйти</button></div>' +
        '<div class="sync-line"><span class="sync-dot ' + SaveManager.status + '"></span><span data-sync-text>' + esc(SaveManager.statusText) + '</span></div>';
    } else {
      box.innerHTML = '<div class="panel-head"><b>Аккаунт</b><button class="mini-link" data-s="settings">настройки</button></div>' +
        '<div class="account-guest"><p>' + (this.offline ? 'Сервер недоступен. Играй офлайн — прогресс останется в этом браузере.' : 'Прогресс и покупки привязываются к e-mail. Играть можно и гостем — сохранение останется в этом браузере.') + '</p>' +
        (this.offline ? '' : '<div class="row gap"><button class="btn small primary" data-s="login">Войти</button><button class="btn small" data-s="register">Регистрация</button></div>') + '</div>';
    }
  },

  refreshMenuStats() {
    const max = Math.max(S.users || 0, (S.stats && S.stats.maxUsers) || 0);
    const map = {
      users: f(max),
      era: S.era || 1,
      ach: achCount() + '/' + ACH.length,
      quests: Quests.doneCount() + '/' + QUESTS.length
    };
    for (const [k, v] of Object.entries(map)) {
      document.querySelectorAll('[data-stat="' + k + '"]').forEach(el => { el.textContent = v; });
    }
    const plan = document.getElementById('menuPlan');
    if (plan && ENT.user) plan.textContent = ENT.user.isOwner ? 'владелец · ' + planLabel() : planLabel();
  },

  refreshNews() {
    const box = document.getElementById('menuNews');
    if (box) {
      const items = (S.log || []).slice(0, 3);
      box.innerHTML = items.length ? items.map(n => '<div class="menu-news-item"><span>' + esc(n.icon || '✦') + '</span><div><b>' + esc(n.title) + '</b><small>' + esc((n.text || '').slice(0, 90)) + (n.text && n.text.length > 90 ? '…' : '') + '</small></div></div>').join('') : '<p class="dim">Пока тихо. Начни игру — и интернет оживёт.</p>';
    }
    const tick = document.getElementById('tickerText');
    if (tick) tick.textContent = Events.ticker();
    const ticker = document.getElementById('ticker');
    if (ticker) ticker.title = 'Активных эффектов: ' + Events.activeFx().length + '. Нажми, чтобы открыть события.';
  },

  refreshGameChrome() {
    const tick = document.getElementById('tickerText');
    if (tick) tick.textContent = Events.ticker();
    this.refreshMenuStats();
  },

  afterStateLoad(why) {
    this.applySettings();
    refreshGates();
    if (this.gameActive) { try { resize(); } catch (_) {} recalc(); palette(); ui(); }
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.refreshNews();
    if (why && why !== 'slot' && window.Toast && why === 'cloud') { /* уже показано */ }
  },

  /* ---------- настройки ---------- */
  openSettings(tab) {
    this.tab = tab || 'account';
    const TABS = [
      ['account', 'Аккаунт', '☻'],
      ['shop', 'Покупки', '◆'],
      ['quests', 'Задания', '✓'],
      ['look', 'Вид', '◐'],
      ['saves', 'Сохранения', '⌛'],
      ['dev', 'Разработчик', '⌘'],
      ['about', 'О игре', 'ⓘ']
    ];
    const nav = TABS.map(([id, name, ic]) => '<button class="settings-tab ' + (this.tab === id ? 'on' : '') + '" data-s="settings-tab" data-v="' + id + '"><i>' + ic + '</i><span>' + name + '</span></button>').join('') +
      (this.gameActive ? '<button class="settings-tab menu-tab" data-s="menu"><i>⌂</i><span>В меню</span></button>' : '');
    let body = '';
    if (this.tab === 'account') body = (window.AuthUI ? AuthUI.accountHTML() : '<p>Загрузка…</p>');
    else if (this.tab === 'shop') body = '<div id="shopRoot"><div class="loading-line">Загружаем наборы…</div></div>';
    else if (this.tab === 'quests') body = '<div class="banner"><span>Выполнено ' + Quests.doneCount() + ' из ' + QUESTS.length + '.</span></div><div class="quest-list">' + Quests.renderHTML() + '</div>';
    else if (this.tab === 'look') body = this.lookHTML();
    else if (this.tab === 'saves') body = this.savesHTML();
    else if (this.tab === 'dev') body = '<div id="devRoot"><div class="loading-line">Проверяем доступ…</div></div>';
    else if (this.tab === 'about') body = this.aboutHTML();
    const subtitle = ENT.edition === 'steam' ? 'Steam-версия' : 'Версия с ЮMoney';
    this.modal('<div class="settings"><nav class="settings-nav">' + nav + '</nav><div class="settings-body" id="settingsBody">' + body + '</div></div>', { title: 'Настройки', subtitle, wide: true, className: 'settings-modal' });
    if (this.tab === 'shop' && window.ShopUI) ShopUI.mount(document.getElementById('shopRoot'), this.shopFocus);
    if (this.tab === 'dev' && window.DevUI) DevUI.mount(document.getElementById('devRoot'));
    const focus = this.shopFocus;
    this.shopFocus = null;
    if (focus && this.tab === 'shop') setTimeout(() => ShopUI.focus(focus), 120);
  },

  lookHTML() {
    const st = S.settings || {};
    const th = st.theme || 'dark';
    const seg = (v, n) => '<button class="seg-btn ' + (th === v ? 'on' : '') + '" data-s="theme" data-v="' + v + '">' + n + '</button>';
    return '<div class="setting-row"><div><b>Тема</b><small>Оформление интерфейса и карты.</small></div><div class="seg">' + seg('dark', 'Тёмная') + seg('light', 'Светлая') + seg('auto', 'Авто') + '</div></div>' +
      '<label class="setting-row check"><div><b>Звуки</b><small>Короткие сигналы интерфейса и событий.</small></div><input type="checkbox" data-s="sound"' + (st.sound !== false ? ' checked' : '') + '></label>' +
      '<label class="setting-row check"><div><b>Анимации</b><small>Если выключить, интерфейс станет спокойнее.</small></div><input type="checkbox" data-s="motion"' + (st.motion !== false ? ' checked' : '') + '></label>' +
      '<div class="setting-row"><div><b>Обучение</b><small>Показать подсказки ещё раз.</small></div><button class="btn" data-s="tutorial">Открыть обучение</button></div>' +
      '<div class="setting-row"><div><b>Горячие клавиши</b><small>M — меню, T — технологии, N — новости, Q — задания, Esc — закрыть окно.</small></div></div>';
  },

  savesHTML() {
    const cloud = SaveManager.user
      ? '<div class="cloud-card ok"><div><b>Облако аккаунта</b><small>' + esc(SaveManager.user.email) + ' · ' + esc(SaveManager.statusText) + (SaveManager.lastSync ? ' · ' + new Date(SaveManager.lastSync).toLocaleTimeString('ru-RU') : '') + '</small></div><div class="row gap wrap"><button class="btn small" data-s="sync-now">Синхронизировать</button><button class="btn small" data-s="load-cloud">Загрузить из облака</button><button class="btn small" data-s="save-cloud">Сохранить в облако</button></div></div>'
      : '<div class="cloud-card"><div><b>Облако</b><small>Войди в аккаунт, чтобы сохранять прогресс на сервере.</small></div><button class="btn small primary" data-s="login">Войти</button></div>';
    const slots = [1, 2, 3].map(i => {
      let d = null;
      try { d = JSON.parse(localStorage.getItem('ig2s' + i)); } catch (_) {}
      return '<div class="slot-row"><div><b>Локальный слот ' + i + '</b><small>' + (d ? new Date(d.t).toLocaleString('ru-RU') : 'пусто') + '</small></div><div class="row gap"><button class="btn small" data-s="slot-save" data-v="' + i + '">Сохранить</button><button class="btn small" data-s="slot-load" data-v="' + i + '"' + (d ? '' : ' disabled') + '>Загрузить</button></div></div>';
    }).join('');
    const need = 50000, can = (S.users || 0) >= need;
    const gain = 1 + Math.floor(Math.log10(Math.max(10, S.users || 0)));
    const transfer = '<div class="cloud-card"><div><b>Экспорт и импорт</b><small>Скачай JSON-копию прогресса или загрузи файл. Пригодится для переноса на другой компьютер.</small></div><div class="row gap wrap"><button class="btn small" data-s="export-save">Экспорт</button><button class="btn small" data-s="import-save">Импорт</button><input id="importSave" type="file" accept=".json,application/json" hidden></div></div>';
    return cloud + transfer + '<h4>Локальные слоты</h4>' + slots +
      '<h4>Новая эра</h4><div class="danger-card"><div><b>Эра ' + (S.era || 1) + ' · постоянный бонус +' + Math.round((S.legacy || 0) * 5) + '%</b><small>Начать заново, сохранив достижения, задания и искры. Нужно ' + f(need) + ' пользователей. Сейчас ' + f(S.users) + '.' + (can ? ' Награда: +' + gain + ' к постоянному бонусу.' : '') + '</small></div><button class="btn ' + (can ? 'primary' : '') + '" data-s="prestige"' + (can ? '' : ' disabled') + '>Начать новую эру</button></div>' +
      '<h4>Опасная зона</h4><div class="danger-card"><div><b>Сбросить прогресс</b><small>Удалит сеть, кредиты, технологии и статистику. Аккаунт и покупки останутся.</small></div><button class="btn danger" data-s="reset-game">Сбросить</button></div>';
  },

  aboutHTML() {
    const play = Math.floor(((S.stats && S.stats.playtime) || 0) / 60);
    return '<div class="about-hero"><span class="brand-mark">◎</span><div><b>Internet Genesis</b><small>v2.0.0 · ' + (ENT.edition === 'steam' ? 'Steam' : 'ЮMoney') + '</small></div></div>' +
      '<p>Симулятор рождения интернета: строй узлы, собирай серверы, размещай контент и переживай реальные события истории сети. Игра начинается в 1985 году и идёт до 2026-го.</p>' +
      '<div class="stat-grid about-stats"><div><small>Лучший онлайн</small><b>' + f(Math.max(S.users || 0, S.stats.maxUsers || 0)) + '</b></div><div><small>Событий</small><b>' + (S.stats.events || 0) + '</b></div><div><small>Достижения</small><b>' + achCount() + '/' + ACH.length + '</b></div><div><small>Время в игре</small><b>' + (play ? play + ' мин' : '—') + '</b></div></div>' +
      '<h4>Как играть</h4><p class="dim">Купи сервер и кабель, соедини их с Интернетом, собери процессор, память, охлаждение и диск, затем добавь контент. Пользователи приносят кредиты и очки исследований. Технологии открывают новые модули.</p>' +
      '<h4>Покупки</h4><p class="dim">' + (ENT.edition === 'steam' ? 'В Steam-версии наборы — отдельные DLC. Купленные DLC проверяются через Steam.' : (ENT.paymentDemo ? 'ЮMoney пока в демо-режиме: реальные списания отключены. Владелец может настроить реквизиты в разделе «Разработчик».' : 'Оплата ЮMoney настроена. После оплаты набор открывается автоматически.')) + '</p>' +
      '<div class="row gap wrap"><button class="btn" data-s="tutorial">Обучение</button><button class="btn" data-s="rules">Правила</button><button class="btn" data-s="account">Аккаунт</button></div>' +
      '<p class="dim small">Аккаунт, сохранения и заказы хранятся на локальном сервере приложения. Для публичного сервера настрой OWNER_EMAIL и реквизиты ЮMoney.</p>';
  },

  tutorial() {
    const steps = [
      ['Карта', 'Тащи пустое место, чтобы двигать карту. Колесо мыши — зум. Кнопка ⌂ возвращает к Интернету.'],
      ['Первые узлы', 'Внизу нажми «Добавить узел»: поставь сервер и кабель. Соедини сервер с Интернетом, нажимая на порты по краям карточек.'],
      ['Сборка сервера', 'Открой сервер. Нужны процессор, память, охлаждение и диск. В процессоре и памяти тоже нужны кулеры; отдельный модуль охлаждения снижает общий нагрев.'],
      ['Контент', 'Добавь сайт, программу или игру на сервер. Именно контент приводит пользователей.'],
      ['Развитие', 'Изучай технологии, строй энергетику, покупай наборы модулей и переживай события истории интернета.']
    ];
    const html = '<div class="tutorial">' + steps.map((s, i) => '<div class="tut-step"><span>' + (i + 1) + '</span><div><b>' + s[0] + '</b><p>' + s[1] + '</p></div></div>').join('') +
      '<div class="modal-actions"><button class="btn primary" data-s="tut-close">Понятно</button>' + (this.gameActive ? '' : '<button class="btn" data-s="play">Играть</button>') + '</div></div>';
    this.modal(html, { title: 'Как играть', subtitle: '5 шагов до первого миллиона' });
    S.tutorial = Math.max(S.tutorial || 0, 1);
    save();
  },

  rules() {
    this.modal('<h4>Правила игры</h4><p class="dim">Пользователи появляются только от контента на работающих серверах, подключённых к Интернету. Кредиты капают от пользователей. Очки исследований дают исследовательские узлы и серверы.</p>' +
      '<h4>Модули и наборы</h4><p class="dim">Бесплатная база: Интернет, кабель, сервер, генератор. Остальные модули и технологии открываются наборами «Сеть и облако», «Энергия и защита», «Наука и автоматизация». Офис — отдельный набор.</p>' +
      '<h4>Аккаунт и оплата</h4><p class="dim">Регистрация по e-mail и паролю. Сохранения привязываются к аккаунту. Оплата ЮMoney проходит через защищённый платёжный шлюз; в Steam-версии покупки — это DLC. Режим разработчика защищён кодом Google Authenticator.</p>' +
      '<h4>Честность</h4><p class="dim">Не используй баги и модификацию клиента для получения платных наборов. Владелец может выдать доступ разработчика только через TOTP.</p>', { title: 'Правила', wide: true });
  },

  /* ---------- аккаунт и покупки ---------- */
  async onAuth(data, mode) {
    setDev(false);
    applyConfig(data.config);
    applyUser(data.user);
    await SaveManager.attach(data.user, mode || 'login');
    this.applySettings();
    this.closeModal();
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.updateEdition();
    this.refreshNews();
    if (window.Sound) Sound.play('ok');
    Toast.show(mode === 'register' ? 'Аккаунт создан' : 'Вход выполнен', 'ok', data.user.email, '☻');
    if (this.pendingProduct) {
      const pid = this.pendingProduct;
      this.pendingProduct = null;
      setTimeout(() => this.offerProduct(pid), 250);
    }
  },

  async logout() {
    const ok = await this.confirm('Выйти из аккаунта?', 'Прогресс останется в облаке. Гостевое сохранение в этом браузере не изменится.', 'Выйти');
    if (!ok) return;
    try { await API.logout(); } catch (_) {}
    setDev(false);
    applyUser(null);
    await SaveManager.detach();
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.refreshNews();
    refreshGates();
    if (this.tab === 'account' && this._modal) this.openSettings('account');
    Toast.show('Вы вышли', 'info', 'Можно играть гостем.', '☻');
  },

  offerProduct(pid) {
    const p = IG.PRODUCT_BY_ID[pid];
    if (!p) return;
    if (ENT.devAll || ENT.owned.has(pid)) { Toast.show('Набор уже открыт', 'ok', p.name, '✓'); return; }
    this.pendingProduct = pid;
    if (!ENT.user) {
      if (this.offline) return Toast.show('Сервер недоступен', 'bad', 'Покупки временно недоступны.', '!');
      if (window.AuthUI) AuthUI.open('login', 'Чтобы купить набор, войди в аккаунт.');
      return;
    }
    this.shopFocus = pid;
    this.openSettings('shop');
  },

  purchaseDone(pid) {
    const p = IG.PRODUCT_BY_ID[pid];
    if (p) Toast.show('Набор открыт: ' + p.name, 'buy', 'Модули доступны на карте и в исследованиях.', p.icon);
    if (window.Sound) Sound.play('buy');
    this.celebrate(60);
    refreshGates();
    this.refreshAccountUI();
    this.refreshMenuStats();
    if (this.tab === 'shop') setTimeout(() => this.openSettings('shop'), 450);
  },

  /* ---------- события ---------- */
  showEventChoice(ev) {
    const p = Events.choicePayload(ev.id);
    if (!p) return;
    if (this._modal) this.closeModal();
    this._eventChoice = ev.id;
    const opts = p.options.map(o => '<button class="event-option" data-s="event-choice" data-v="' + ev.id + '|' + o.key + '"><b>' + esc(o.label) + '</b><small>' + esc(o.desc || '') + '</small></button>').join('');
    this.modal('<div class="event-modal"><div class="event-icon">' + esc(p.icon || '✦') + '</div><h3>' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p><div class="event-options">' + opts + '</div></div>', {
      title: 'Событие', subtitle: 'Реши, как поступить', small: true,
      onClose: () => {
        if (this._eventChoice) {
          const id = this._eventChoice;
          this._eventChoice = null;
          Events.resolveChoice(id, false);
        }
      }
    });
    if (window.Sound) Sound.play('event');
  },

  resolveEvent(id, key) {
    this._eventChoice = null;
    Events.resolveChoice(id, key === 'accept');
    this.closeModal();
    this.refreshNews();
    this.refreshAccountUI();
    refreshGates();
  },

  /* ---------- модальные окна ---------- */
  modal(html, opts = {}) {
    if (typeof pk !== 'undefined' && pk.el) pk.el.hidden = true;
    this.closeModal();
    const root = document.getElementById('modalRoot');
    if (!root) return null;
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal ' + (opts.wide ? 'wide ' : '') + (opts.small ? 'small ' : '') + (opts.className || '') + '">' +
      '<div class="modal-head"><div><b>' + esc(opts.title || '') + '</b>' + (opts.subtitle ? '<small>' + esc(opts.subtitle) + '</small>' : '') + '</div><button class="modal-x" data-s="close-modal" aria-label="Закрыть">×</button></div>' +
      '<div class="modal-body">' + html + '</div></div>';
    root.appendChild(back);
    this._modal = back;
    this._modalClose = opts.onClose || null;
    back.addEventListener('mousedown', e => { if (e.target === back) this.closeModal(); });
    requestAnimationFrame(() => back.classList.add('in'));
    return back.querySelector('.modal-body');
  },

  closeModal() {
    const el = this._modal;
    this._modal = null;
    const cb = this._modalClose;
    this._modalClose = null;
    if (el) {
      el.classList.add('out');
      setTimeout(() => el.remove(), 180);
    }
    if (this._confirm) {
      const r = this._confirm;
      this._confirm = null;
      r(false);
    }
    if (cb) cb();
  },

  confirm(title, text, okLabel = 'Подтвердить', danger = false) {
    return new Promise(resolve => {
      this.modal('<p class="confirm-text">' + esc(text) + '</p><div class="modal-actions"><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-s="confirm" data-v="1">' + esc(okLabel) + '</button><button class="btn" data-s="confirm" data-v="0">Отмена</button></div>', { title, small: true });
      this._confirm = resolve;
    });
  },

  escape() {
    if (this._modal) { this.closeModal(); return; }
    const keys = Object.keys(wins);
    if (keys.length) {
      keys.sort((a, b) => (+wins[b].el.style.zIndex || 0) - (+wins[a].el.style.zIndex || 0));
      closeWin(keys[0]);
    }
  },

  /* ---------- настройки/темы ---------- */
  applySettings() {
    const st = S.settings || {};
    this.setTheme(st.theme || 'dark', true);
    const reduce = st.motion === false || matchMedia('(prefers-reduced-motion:reduce)').matches;
    document.body.classList.toggle('reduce-motion', reduce);
    if (window.Sound) Sound.setEnabled(st.sound !== false);
  },

  setTheme(v, silent) {
    if (v === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = v === 'light' ? 'light' : 'dark';
    if (!silent) {
      S.settings.theme = v;
      save();
      if (this._modal) this.openSettings('look');
    }
  },

  setSetting(key, val) {
    S.settings[key] = val;
    this.applySettings();
    save();
    if (this._modal) this.openSettings('look');
  },

  /* ---------- сброс и эра ---------- */
  async resetGame() {
    const ok = await this.confirm('Сбросить прогресс?', 'Сеть, кредиты, технологии и статистика будут удалены. Аккаунт и купленные наборы останутся.', 'Сбросить', true);
    if (!ok) return;
    const st = S.settings, tut = S.tutorial;
    const ns = fresh();
    ns.settings = st;
    ns.tutorial = Math.max(1, tut || 0);
    SaveManager.replaceState(ns, 'reset');
    sel = -1;
    this.refreshAccountUI();
    this.refreshMenuStats();
    this.refreshNews();
    Toast.show('Прогресс сброшен', 'info', 'Новая сеть ждёт.', '↺');
  },

  async prestige() {
    const need = 50000;
    if ((S.users || 0) < need) return Toast.show('Рано', 'info', 'Нужно ' + f(need) + ' пользователей.', '⌛');
    const ok = await this.confirm('Начать новую эру?', 'Сеть обнулится, но достижения, задания, искры и купленные наборы останутся. Постоянный бонус вырастет.', 'Новая эра');
    if (!ok) return;
    const gain = 1 + Math.floor(Math.log10(Math.max(10, S.users || 0)));
    const ns = fresh();
    ns.settings = S.settings;
    ns.tutorial = Math.max(1, S.tutorial || 0);
    ns.ach = S.ach;
    ns.quests = S.quests;
    ns.sp = S.sp;
    ns.daily = S.daily;
    ns.seenEvents = S.seenEvents;
    ns.log = S.log;
    ns.era = (S.era || 1) + 1;
    ns.legacy = (S.legacy || 0) + gain;
    ns.cr = 100 + 50 * (ns.era - 1);
    ns.stats.startedAt = Date.now();
    SaveManager.replaceState(ns, 'prestige');
    sel = -1;
    this.celebrate(90);
    Toast.show('Эра ' + ns.era, 'ach', 'Постоянный бонус +' + Math.round(ns.legacy * 5) + '%', '✦');
    this.refreshAccountUI();
    this.refreshMenuStats();
  },

  /* ---------- действия ---------- */
  action(name, value, el) {
    if (window.AuthUI && AuthUI.action && AuthUI.action(name, value, el)) return;
    if (window.ShopUI && ShopUI.action && ShopUI.action(name, value, el)) return;
    if (window.DevUI && DevUI.action && DevUI.action(name, value, el)) return;
    switch (name) {
      case 'play': this.play(); break;
      case 'menu': this.showMenu(); break;
      case 'shop': this.openSettings('shop'); break;
      case 'account': this.openSettings('account'); break;
      case 'settings': this.openSettings('account'); break;
      case 'settings-tab': this.openSettings(value); break;
      case 'close-modal': this.closeModal(); break;
      case 'login': if (window.AuthUI) AuthUI.open('login'); break;
      case 'register': if (window.AuthUI) AuthUI.open('register'); break;
      case 'logout': this.logout(); break;
      case 'news':
        if (this.gameActive) openWin('n');
        else this.modal(newsHTML(), { title: 'События и новости', subtitle: 'История твоей сети', wide: true });
        break;
      case 'quests':
        if (this.gameActive) openWin('q');
        else this.modal('<div class="banner"><span>Выполнено ' + Quests.doneCount() + ' из ' + QUESTS.length + '.</span></div><div class="quest-list">' + Quests.renderHTML() + '</div>', { title: 'Задания', subtitle: 'Награды выдаются автоматически', wide: true });
        break;
      case 'about': this.openAbout(); break;
      case 'rules': this.rules(); break;
      case 'tutorial': this.tutorial(); break;
      case 'tut-close': S.tutorial = Math.max(S.tutorial || 0, 1); save(); this.closeModal(); break;
      case 'theme': this.setTheme(value); break;
      case 'sound': this.setSetting('sound', !!value); break;
      case 'motion': this.setSetting('motion', !!value); break;
      case 'sync-now': this.syncNow(); break;
      case 'load-cloud': this.loadCloud(); break;
      case 'save-cloud': this.saveCloud(); break;
      case 'slot-save': this.slotSave(+value); break;
      case 'slot-load': this.slotLoad(+value); break;
      case 'export-save': this.exportSave(); break;
      case 'import-save': { const f = document.getElementById('importSave'); if (f) f.click(); break; }
      case 'reset-game': this.resetGame(); break;
      case 'prestige': this.prestige(); break;
      case 'confirm': {
        const r = this._confirm;
        this._confirm = null;
        const yes = value === '1' || value === true;
        this.closeModal();
        if (r) r(yes);
        break;
      }
      case 'event-choice': {
        const [id, key] = String(value).split('|');
        this.resolveEvent(id, key);
        break;
      }
      default: break;
    }
  },

  openAbout() { this.modal(this.aboutHTML(), { title: 'Об игре', subtitle: 'Internet Genesis v2.0.0', wide: true }); },

  async syncNow() {
    if (!SaveManager.user) return this.openSettings('account');
    try { await SaveManager.flush(); Toast.show('Сохранено в облако', 'ok', '', '☁'); this.refreshAccountUI(); }
    catch (e) { Toast.show('Не удалось сохранить', 'bad', apiMessage(e), '!'); }
  },
  async loadCloud() {
    try { await SaveManager.loadCloud(); Toast.show('Загружено из облака', 'ok', '', '☁'); this.afterStateLoad('cloud'); }
    catch (e) { Toast.show('Не удалось загрузить', 'bad', apiMessage(e), '!'); }
  },
  async saveCloud() {
    try { await SaveManager.saveNow(); Toast.show('Сохранено в облако', 'ok', '', '☁'); }
    catch (e) { Toast.show('Не удалось сохранить', 'bad', apiMessage(e), '!'); }
  },
  slotSave(i) {
    try { localStorage.setItem('ig2s' + i, JSON.stringify({ t: Date.now(), s: S })); Toast.show('Слот ' + i + ' сохранён', 'ok'); this.openSettings('saves'); } catch (_) { Toast.show('Не удалось сохранить', 'bad'); }
  },
  async slotLoad(i) {
    let d = null;
    try { d = JSON.parse(localStorage.getItem('ig2s' + i)); } catch (_) {}
    if (!d || !d.s) return;
    const ok = await this.confirm('Загрузить слот ' + i + '?', 'Текущий прогресс будет заменён. Облако обновится после загрузки.', 'Загрузить');
    if (ok) { SaveManager.replaceState(d.s, 'slot'); this.afterStateLoad('slot'); Toast.show('Слот загружен', 'ok'); this.opacityResetUI(); }
  },
  opacityResetUI() { this.refreshAccountUI(); this.refreshMenuStats(); this.refreshNews(); },

  exportSave() {
    try {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'internet-genesis-save-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      Toast.show('Сохранение выгружено', 'ok', 'JSON-файл в загрузках.', '↓');
    } catch (e) {
      Toast.show('Не удалось выгрузить', 'bad', e.message, '!');
    }
  },

  async importSaveFile(file) {
    let raw;
    try { raw = await file.text(); } catch (e) { return Toast.show('Не удалось прочитать файл', 'bad', e.message, '!'); }
    let data;
    try { data = JSON.parse(raw); } catch (e) { return Toast.show('Это не JSON-сохранение', 'bad', e.message, '!'); }
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (_) {} }
    if (data && data.save && data.save.mods) data = data.save;
    if (data && data.s && data.s.mods) data = data.s;
    if (!data || typeof data !== 'object' || !data.mods || !data.mods[0]) {
      return Toast.show('Некорректное сохранение', 'bad', 'Нужен файл Internet Genesis с полем mods.', '!');
    }
    const ok = await this.confirm('Импортировать сохранение?', 'Текущий прогресс будет заменён. Аккаунт и покупки останутся. Перед импортом можно сделать экспорт.', 'Импортировать');
    if (!ok) return;
    SaveManager.replaceState(data, 'import');
    this.afterStateLoad('import');
    Toast.show('Сохранение импортировано', 'ok', 'Проверь сеть на карте.', '↑');
  },

  toast(title, kind, text, icon) { Toast.show(title, kind, text, icon); },
  celebrate(n = 50) {
    if (S.settings && S.settings.motion === false) return;
    const box = document.getElementById('confetti');
    if (!box) return;
    const colors = ['#25e6c3', '#5aa9ff', '#a78bfa', '#fbbf24', '#ff5d6c', '#34d399'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * .5) + 's';
      s.style.animationDuration = (1.3 + Math.random() * 1.2) + 's';
      s.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px');
      s.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      box.appendChild(s);
    }
    setTimeout(() => { box.innerHTML = ''; }, 3000);
  }
};

window.Shell = Shell;
