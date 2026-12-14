/* Сохранения: локальный кэш + облако аккаунта. */
const SaveManager = {
  user: null,
  timer: null,
  busy: false,
  lastSync: 0,
  status: 'local',
  statusText: 'локально',
  guestKey: 'ig3',

  accountKey(id) { return 'ig4_u_' + id; },
  atKey(id) { return 'ig4_u_' + id + '_at'; },

  meaningful(s) {
    if (!s) return false;
    return (s.users || 0) >= 1 ||
      Object.keys(s.mods || {}).length > 1 ||
      (s.cr || 0) !== 100 ||
      Object.keys(s.ach || {}).length > 0 ||
      (s.year || 1985) > 1986;
  },

  setStatus(status, text) {
    this.status = status;
    this.statusText = text;
    const el = document.getElementById('syncBadge');
    const tx = document.getElementById('syncText');
    if (el) {
      el.className = 'sync-badge ' + status;
      el.title = text;
    }
    if (tx) tx.textContent = text;
    document.querySelectorAll('[data-sync-text]').forEach(n => { n.textContent = text; });
  },

  noteLocal() {
    if (!this.user) return;
    try { localStorage.setItem(this.atKey(this.user.id), String(Date.now())); } catch (_) {}
  },

  schedule() {
    if (!this.user) return;
    this.noteLocal();
    this.setStatus('sync', 'сохранение…');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 6000);
  },

  async flush() {
    if (!this.user) return;
    if (this.busy) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 2500);
      return;
    }
    this.busy = true;
    clearTimeout(this.timer);
    try {
      const r = await API.putSave(S);
      this.lastSync = r.updatedAt || Date.now();
      this.setStatus('ok', 'сохранено в облако');
    } catch (e) {
      this.setStatus('error', e.code === 'network' ? 'офлайн — сохранено локально' : 'ошибка сохранения');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 20000);
    } finally {
      this.busy = false;
    }
  },

  async saveNow() {
    if (!this.user) return false;
    await this.flush();
    return true;
  },

  replaceState(next, why) {
    S = next;
    fix();
    if (typeof sel !== 'undefined') sel = -1;
    if (typeof wins !== 'undefined') for (const k of Object.keys(wins)) closeWin(k);
    if (typeof recalc === 'function') recalc();
    if (typeof palette === 'function') palette();
    if (typeof ui === 'function') ui();
    if (typeof renderWins === 'function') renderWins();
    if (typeof Shell !== 'undefined' && Shell.afterStateLoad) Shell.afterStateLoad(why);
    save();
  },

  async attach(user, mode = 'login') {
    if (!user) return;
    this.user = user;
    const key = this.accountKey(user.id);
    let cached = null;
    let localAt = 0;
    try { cached = JSON.parse(localStorage.getItem(key)); } catch (_) {}
    try { localAt = Number(localStorage.getItem(this.atKey(user.id)) || 0); } catch (_) {}

    this.setStatus('sync', 'проверяем облако…');
    let cloud = null;
    try {
      cloud = await API.getSave();
    } catch (e) {
      this.setStatus('error', 'офлайн — локальное сохранение');
      SAVE_KEY = key;
      if (cached) this.replaceState(cached, 'cache');
      return;
    }

    SAVE_KEY = key;

    if (cloud && cloud.save) {
      const cloudAt = cloud.updatedAt || 0;
      if (cached && this.meaningful(cached) && localAt > cloudAt + 2000) {
        this.replaceState(cached, 'local-newer');
        this.setStatus('sync', 'отправляем новее…');
        await this.flush();
        if (typeof Toast !== 'undefined') Toast.show('Локальная версия новее — отправлена в облако.', 'info');
      } else {
        this.replaceState(cloud.save, 'cloud');
        this.setStatus('ok', 'облако загружено');
        if (typeof Toast !== 'undefined') Toast.show('Облачное сохранение загружено.', 'ok');
      }
      try { localStorage.setItem(this.atKey(user.id), String(cloudAt || Date.now())); } catch (_) {}
      return;
    }

    /* В облаке пусто: переносим текущий прогресс (в т.ч. гостевой) в аккаунт. */
    if (cached && this.meaningful(cached) && (!this.meaningful(S) || localAt > (cloud.updatedAt || 0))) {
      this.replaceState(cached, 'cache');
    }
    this.setStatus('sync', 'переносим прогресс…');
    await this.flush();
    if (typeof Toast !== 'undefined') Toast.show('Прогресс привязан к аккаунту.', 'ok');
  },

  async detach() {
    if (this.user) {
      try { await this.flush(); } catch (_) {}
    }
    const uid = this.user && this.user.id;
    if (uid) {
      try { localStorage.setItem(this.accountKey(uid), JSON.stringify(S)); } catch (_) {}
    }
    this.user = null;
    this.busy = false;
    clearTimeout(this.timer);
    SAVE_KEY = this.guestKey;
    let guest = null;
    try { guest = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (_) {}
    if (guest && guest.mods) {
      this.replaceState(guest, 'guest');
    } else {
      const ns = fresh();
      ns.settings = S.settings;
      ns.tutorial = Math.max(1, S.tutorial || 0);
      this.replaceState(ns, 'guest');
    }
    this.setStatus('local', 'локально');
  },

  async loadCloud() {
    if (!this.user) throw new Error('Войди в аккаунт.');
    const cloud = await API.getSave();
    if (!cloud || !cloud.save) throw new Error('В облаке пока нет сохранения.');
    this.replaceState(cloud.save, 'cloud');
    this.setStatus('ok', 'облако загружено');
    return true;
  },

  async backupLocal() {
    const name = 'ig_backup_' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    try { localStorage.setItem(name, JSON.stringify(S)); } catch (_) {}
    return name;
  }
};

function scheduleCloudSave() { SaveManager.schedule(); }

addEventListener('pagehide', () => {
  if (SaveManager.user) {
    try {
      fetch('/api/save', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ save: S }),
        credentials: 'same-origin',
        keepalive: true
      });
    } catch (_) {}
  }
});
