/* Вход, регистрация и вкладка аккаунта. */
const AuthUI = {
  mode: 'login',
  hint: '',
  busy: false,

  open(mode = 'login', hint = '') {
    if (Shell.offline) {
      Toast.show('Сервер недоступен', 'bad', 'Аккаунты и покупки временно недоступны. Играй офлайн.', '!');
      return;
    }
    this.mode = mode;
    this.hint = hint;
    Shell.modal(this.formHTML(), { title: mode === 'register' ? 'Регистрация' : 'Вход', subtitle: 'Данные привязываются к аккаунту', small: true });
    this.bindForm();
  },

  formHTML() {
    const reg = this.mode === 'register';
    return '<div class="auth">' +
      '<div class="auth-tabs"><button class="' + (!reg ? 'on' : '') + '" data-s="auth-tab" data-v="login">Вход</button><button class="' + (reg ? 'on' : '') + '" data-s="auth-tab" data-v="register">Регистрация</button></div>' +
      (this.hint ? '<p class="auth-hint">' + esc(this.hint) + '</p>' : '') +
      '<form id="authForm" autocomplete="on">' +
      '<label>E-mail<input id="authEmail" name="email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" required></label>' +
      '<label>Пароль<input id="authPass" name="password" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" placeholder="минимум 8 символов" minlength="8" required></label>' +
      (reg ? '<label>Повтори пароль<input id="authPass2" name="password2" type="password" autocomplete="new-password" placeholder="ещё раз" minlength="8" required></label>' : '') +
      '<div class="auth-error" id="authError"></div>' +
      '<button class="btn primary wide" type="submit" id="authSubmit">' + (reg ? 'Создать аккаунт' : 'Войти') + '</button>' +
      '</form>' +
      '<p class="auth-note">' + (reg ? 'Аккаунт хранит прогресс, покупки и настройки. Пароль хэшируется, e-mail не передаётся третьим лицам.' : 'Нет аккаунта? Переключись на «Регистрация». Гостевой прогресс можно перенести.') + '</p>' +
      '<p class="auth-note dim">Продолжая, ты соглашаешься с правилами игры. Пароль нельзя восстановить автоматически: сохрани его.</p>' +
      '</div>';
  },

  bindForm() {
    const form = document.getElementById('authForm');
    if (!form) return;
    form.onsubmit = async e => {
      e.preventDefault();
      if (this.busy) return;
      const email = (document.getElementById('authEmail').value || '').trim().toLowerCase();
      const pass = document.getElementById('authPass').value || '';
      const pass2 = document.getElementById('authPass2');
      const err = document.getElementById('authError');
      const submit = document.getElementById('authSubmit');
      const showErr = msg => { if (err) err.textContent = msg; if (window.Sound) Sound.play('err'); };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showErr('Введи корректный e-mail.');
      if (pass.length < 8) return showErr('Пароль должен быть от 8 символов.');
      if (this.mode === 'register' && pass2 && pass !== pass2.value) return showErr('Пароли не совпадают.');
      this.busy = true;
      if (submit) { submit.disabled = true; submit.textContent = 'Проверяем…'; }
      if (err) err.textContent = '';
      try {
        const data = this.mode === 'register'
          ? await API.register(email, pass)
          : await API.login(email, pass);
        await Shell.onAuth(data, this.mode);
      } catch (e) {
        showErr(apiMessage(e));
        if (submit) { submit.disabled = false; submit.textContent = this.mode === 'register' ? 'Создать аккаунт' : 'Войти'; }
        if (e.status === 409 && this.mode === 'register') {
          setTimeout(() => this.open('login', 'Этот e-mail уже зарегистрирован. Войди в аккаунт.'), 900);
        }
      } finally {
        this.busy = false;
      }
    };
    const email = document.getElementById('authEmail');
    if (email) setTimeout(() => email.focus(), 80);
  },

  accountHTML() {
    if (Shell.offline) {
      return '<div class="account-card"><span class="avatar big">!</span><div><h3>Нет связи с сервером</h3><p class="dim">Аккаунты и покупки недоступны. Играй офлайн: прогресс сохранится в этом браузере.</p></div></div>';
    }
    if (!ENT.user) {
      return '<div class="account-card guest"><span class="avatar big">☻</span><div><h3>Гостевой режим</h3><p class="dim">Прогресс хранится в этом браузере. Войди или создай аккаунт, чтобы сохранять его в облаке и покупать наборы.</p><div class="row gap wrap"><button class="btn primary" data-s="login">Войти</button><button class="btn" data-s="register">Создать аккаунт</button></div></div></div>' +
        '<div class="info-grid"><div><b>Зачем аккаунт?</b><small>Облачные сохранения, покупки, статус владельца и доступ к наборам на разных устройствах.</small></div><div><b>Безопасность</b><small>Пароль хранится только в виде scrypt-хэша. Сессия — HttpOnly cookie.</small></div></div>' +
        '<div class="account-actions"><button class="btn" data-s="shop">Открыть магазин</button><button class="btn" data-s="menu">На главное меню</button></div>';
    }
    const u = ENT.user;
    const chips = IG.PRODUCTS.map(p => {
      const own = ENT.owned.has(p.id) || (p.id === 'office' && ENT.devAll);
      return '<span class="plan-chip ' + (own ? '' : 'muted') + '" style="--pc:' + p.color + '">' + (own ? '✓ ' : '○ ') + esc(p.name) + '</span>';
    }).join('');
    const since = u.createdAt ? new Date(u.createdAt).toLocaleDateString('ru-RU') : '—';
    return '<div class="account-card"><span class="avatar big">' + esc((u.email[0] || 'A').toUpperCase()) + '</span><div><h3>' + esc(u.email) + '</h3><p class="dim">' + (u.isOwner ? '<span class="ok">владелец проекта</span> · ' : '') + 'с ' + since + (u.devAll ? ' · <span class="warn">режим разработчика</span>' : '') + '</p><div class="plan-chips">' + chips + '</div><div class="row gap wrap"><button class="btn" data-s="shop">Покупки</button><button class="btn" data-s="logout">Выйти</button><button class="btn" data-s="settings-tab" data-v="dev">Разработчик</button></div></div></div>' +
      '<div class="cloud-card ok"><div><b>Облачное сохранение</b><small>' + esc(SaveManager.statusText) + (SaveManager.lastSync ? ' · ' + new Date(SaveManager.lastSync).toLocaleTimeString('ru-RU') : '') + '</small></div><div class="row gap wrap"><button class="btn small" data-s="sync-now">Синхронизировать</button><button class="btn small" data-s="load-cloud">Загрузить</button><button class="btn small" data-s="save-cloud">Сохранить</button></div></div>' +
      '<div class="info-grid"><div><b>Аккаунт</b><small>ID: ' + esc(u.id.slice(0, 8)) + '…</small></div><div><b>Наборы</b><small>' + ownedCount() + ' из ' + IG.PRODUCTS.length + ' открыто</small></div></div>' +
      '<div class="account-actions"><button class="btn" data-s="menu">На главное меню</button><button class="btn" data-s="tutorial">Обучение</button></div>';
  },

  action(name, value, el) {
    if (name === 'auth-tab') {
      this.mode = value === 'register' ? 'register' : 'login';
      this.open(this.mode, this.hint);
      return true;
    }
    return false;
  }
};

window.AuthUI = AuthUI;
