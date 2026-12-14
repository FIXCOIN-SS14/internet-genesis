/* Задания и ежедневный бонус. */
const _servers = () => Object.values(S.mods).filter(m => m.srv).length;
const _modules = () => Object.values(S.mods).filter(m => m.id !== 0).length;
const _contents = () => Object.values(S.mods).reduce((a, m) => a + (m.srv ? m.srv.cont.length : 0), 0);

const QUESTS = [
  { id: 'q1', title: 'Первый сервер', desc: 'Построй сервер', goal: 1, val: _servers, reward: { cr: 60 } },
  { id: 'q2', title: 'В сети', desc: 'Подключи сервер к Интернету', goal: 1, val: () => [...online].some(i => S.mods[i] && S.mods[i].srv), reward: { cr: 100 } },
  { id: 'q3', title: 'Первый контент', desc: 'Размести сайт, программу или игру', goal: 1, val: _contents, reward: { cr: 80 } },
  { id: 'q4', title: 'Сотня', desc: 'Набери 100 пользователей', goal: 100, val: () => S.users, reward: { sp: 5 } },
  { id: 'q5', title: 'Тысяча', desc: 'Набери 1 000 пользователей', goal: 1000, val: () => S.users, reward: { sp: 10 } },
  { id: 'q6', title: 'Десять тысяч', desc: 'Набери 10 000 пользователей', goal: 10000, val: () => S.users, reward: { sp: 20 }, fmt: f },
  { id: 'q7', title: 'Исследователь', desc: 'Изучи 3 технологии', goal: 3, val: () => Object.keys(S.tech).length, reward: { rp: 150 } },
  { id: 'q8', title: 'Апгрейд', desc: 'Улучши любой узел до 2 уровня', goal: 2, val: () => Math.max(1, ...Object.values(S.mods).map(lvl)), reward: { cr: 120 } },
  { id: 'q9', title: 'Строитель', desc: 'Построй 3 узла', goal: 3, val: _modules, reward: { cr: 180 } },
  { id: 'q10', title: 'Контент-мейкер', desc: 'Создай 3 единицы контента', goal: 3, val: _contents, reward: { cr: 220 } },
  { id: 'q11', title: '2000 год', desc: 'Доживи до 2000 года', goal: 2000, start: 1985, val: () => ~~S.year, reward: { sp: 5 }, fmt: v => ~~v },
  { id: 'q12', title: '2010 год', desc: 'Доживи до 2010 года', goal: 2010, start: 1985, val: () => ~~S.year, reward: { sp: 10 }, fmt: v => ~~v },
  { id: 'q13', title: '2020 год', desc: 'Доживи до 2020 года', goal: 2020, start: 1985, val: () => ~~S.year, reward: { sp: 15 }, fmt: v => ~~v },
  { id: 'q14', title: 'Команда', desc: 'Найми работника в офисе', goal: 1, val: () => (officeAllowed() ? S.work.length : 0), reward: { sp: 10 }, requires: 'office' },
  { id: 'q15', title: 'Свидетель', desc: 'Переживи событие', goal: 1, val: () => S.stats.events || 0, reward: { sp: 5 } },
  { id: 'q16', title: 'Заработал', desc: 'Заработай 1 000 ¤', goal: 1000, val: () => S.stats.earned || 0, reward: { cr: 250 }, fmt: f },
  { id: 'q17', title: 'Дата-центр', desc: 'Построй 5 серверов', goal: 5, val: _servers, reward: { cr: 400, sp: 5 } },
  { id: 'q18', title: 'Продвинутый', desc: 'Изучи 10 технологий', goal: 10, val: () => Object.keys(S.tech).length, reward: { rp: 300, sp: 10 } },
  { id: 'q19', title: 'Новая эра', desc: 'Начни вторую эру', goal: 2, start: 1, val: () => S.era || 1, reward: { sp: 25 }, fmt: v => ~~v },
  { id: 'q20', title: 'Постоянство', desc: 'Заходи 3 дня подряд', goal: 3, val: () => (S.daily && S.daily.streak) || 0, reward: { sp: 15, cr: 150 } }
];

const Quests = {
  _last: 0,

  update() {
    const t = performance.now();
    if (t - this._last < 900) return;
    this._last = t;
    for (const q of QUESTS) {
      if (S.quests[q.id]) continue;
      let val = 0;
      try { val = Number(q.val()) || 0; } catch (_) { val = 0; }
      if (val >= q.goal) {
        S.quests[q.id] = Date.now();
        if (q.reward.cr) S.cr += q.reward.cr;
        if (q.reward.rp) S.rp += q.reward.rp;
        if (q.reward.sp) S.sp += q.reward.sp;
        const r = [];
        if (q.reward.cr) r.push('+' + q.reward.cr + ' ¤');
        if (q.reward.rp) r.push('+' + q.reward.rp + ' ОИ');
        if (q.reward.sp) r.push('+' + q.reward.sp + ' ✦');
        if (window.Toast) Toast.show('Задание: ' + q.title, 'ok', r.join(' · '), '✓');
        if (window.Sound) Sound.play('ok');
        save();
      }
    }
  },

  progress(q) {
    let val = 0;
    try { val = Number(q.val()) || 0; } catch (_) { val = 0; }
    const start = q.start !== undefined ? q.start : 0;
    const pct = Math.max(0, Math.min(100, ((val - start) / Math.max(1, q.goal - start)) * 100));
    return { val, pct, done: !!S.quests[q.id], locked: q.requires === 'office' && !officeAllowed() };
  },

  doneCount() { return QUESTS.filter(q => S.quests[q.id]).length; },

  renderHTML() {
    return QUESTS.map(q => {
      const p = this.progress(q);
      const fmt = q.fmt || f;
      const reward = [
        q.reward.cr ? '+' + q.reward.cr + ' ¤' : '',
        q.reward.rp ? '+' + q.reward.rp + ' ОИ' : '',
        q.reward.sp ? '+' + q.reward.sp + ' ✦' : ''
      ].filter(Boolean).join(' · ');
      return `<div class="quest ${p.done ? 'done' : ''}">
        <div class="quest-top"><b>${q.title}</b><span class="quest-reward">${reward}</span></div>
        <div class="quest-desc">${q.desc}${p.locked ? ' <span class="bad">— нужен набор «Офис»</span>' : ''}</div>
        <div class="quest-bar"><i style="width:${p.done ? 100 : p.pct}%"></i></div>
        <div class="quest-meta"><span>${p.done ? '✔ выполнено' : fmt(p.val) + ' / ' + fmt(q.goal)}</span><span>${p.done ? '' : Math.round(p.pct) + '%'}</span></div>
      </div>`;
    }).join('');
  },

  daily() {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (!S.daily) S.daily = { date: '', streak: 0 };
    if (S.daily.date === today) return false;
    let streak = 1;
    if (S.daily.date) {
      const prev = new Date(S.daily.date + 'T12:00:00');
      const diff = Math.round((new Date(today + 'T12:00:00') - prev) / 86400000);
      if (diff === 1) streak = (S.daily.streak || 0) + 1;
    }
    S.daily = { date: today, streak };
    const sp = 2 + Math.min(streak, 7);
    const cr = 50 + 25 * Math.min(streak, 10);
    S.sp += sp;
    S.cr += cr;
    if (window.Toast) Toast.show('Ежедневный бонус · день ' + streak, 'ok', '+' + sp + ' ✦ · +' + cr + ' ¤', '✦');
    if (window.Sound) Sound.play('ach');
    save();
    return true;
  }
};
