/* События из реальной истории интернета и случайные ситуации.
   Эффекты хранятся в S.fx и переживают перезагрузку. */

const HISTORICAL = [
  { id: 'dns', year: 1985, title: 'Символические адреса', text: 'Система доменных имён делает сеть понятнее: теперь у узлов есть имена, а не только номера.', rp: 40, icon: '⌁' },
  { id: 'cisco', year: 1986, title: 'Cisco выходит на рынок', text: 'Маршрутизаторы становятся массовыми. Сеть учится передавать пакеты между разными сетями.', fx: { kind: 'users', mul: 1.15, dur: 60, label: '+15% пользователей' }, icon: '⇄' },
  { id: 'www', year: 1989, title: 'Тим Бернерс-Ли предлагает WWW', text: 'В CERN появляется идея гипертекста. Исследования ускоряются.', rp: 80, icon: '⚛' },
  { id: 'www2', year: 1991, title: 'World Wide Web открыт', text: 'Первый публичный сайт. Интернет перестаёт быть только для учёных.', fx: { kind: 'users', mul: 1.3, dur: 90, label: '+30% пользователей' }, icon: '◎' },
  { id: 'mosaic', year: 1993, title: 'Браузер Mosaic', text: 'Картинки в браузере. В сеть приходят обычные люди.', fx: { kind: 'users', mul: 1.35, dur: 60, label: '+35% пользователей' }, icon: '▣' },
  { id: 'amazon', year: 1995, title: 'Amazon и eBay', text: 'Электронная коммерция становится реальностью. Реклама приносит деньги.', cr: 350, icon: '¤' },
  { id: 'google', year: 1998, title: 'Google', text: 'Поиск становится быстрым и точным. Трафик растёт.', fx: { kind: 'users', mul: 1.5, dur: 90, label: '+50% пользователей' }, icon: '⌕' },
  { id: 'dotcom', year: 2000, title: 'Пузырь доткомов лопается', text: 'Инвесторы разочарованы, но инфраструктура осталась. Переживи спад.', fx: { kind: 'users', mul: 0.72, dur: 60, label: '−28% пользователей' }, icon: '▼' },
  { id: 'wiki', year: 2001, title: 'Wikipedia', text: 'Знания становятся свободными. Очки исследований растут.', rp: 120, icon: '✎' },
  { id: 'facebook', year: 2004, title: 'Facebook', text: 'Социальные сети взрывают вовлечённость.', fx: { kind: 'users', mul: 1.45, dur: 90, label: '+45% пользователей' }, icon: '☻' },
  { id: 'youtube', year: 2005, title: 'YouTube', text: 'Видео становится массовым. Пользователи смотрят, кликают и возвращаются.', fx: { kind: 'users', mul: 1.5, dur: 90, label: '+50% пользователей' }, icon: '▶' },
  { id: 'iphone', year: 2007, title: 'iPhone', text: 'Интернет уходит в карман. Мобильный трафик растёт.', fx: { kind: 'users', mul: 1.35, dur: 120, label: '+35% пользователей' }, icon: '▯' },
  { id: 'bitcoin', year: 2009, title: 'Bitcoin', text: 'Криптовалюта и майнинг. Искры за смелость.', sp: 10, icon: '⛏' },
  { id: 'instagram', year: 2010, title: 'Instagram', text: 'Фото, лайки и бесконечная лента.', fx: { kind: 'users', mul: 1.3, dur: 90, label: '+30% пользователей' }, icon: '◉' },
  { id: 'cloud', year: 2012, title: 'Облачные платформы', text: 'Серверы больше не нужно держать в подвале. Масштабирование ускоряется.', fx: { kind: 'users', mul: 1.35, dur: 120, label: '+35% пользователей' }, icon: '☁' },
  { id: 'mobile', year: 2014, title: 'Мобильный интернет', text: 'Смартфоны дешевеют, аудитория растёт.', fx: { kind: 'users', mul: 1.25, dur: 120, label: '+25% пользователей' }, icon: '▯' },
  { id: 'covid', year: 2020, title: 'Всё уходит онлайн', text: 'Удалённая работа и стримы. Нагрузка на сеть рекордная.', fx: { kind: 'users', mul: 1.8, dur: 120, label: '+80% пользователей' }, icon: '⌂' },
  { id: 'ai', year: 2022, title: 'ИИ-бум', text: 'Генеративные модели требуют вычислений. Исследования ускоряются.', fx: { kind: 'rp', mul: 2, dur: 120, label: '×2 ОИ' }, icon: '⚛' },
  { id: 'llm', year: 2023, title: 'Языковые модели везде', text: 'Каждый продукт получает ассистента. Аудитория растёт.', fx: { kind: 'users', mul: 1.45, dur: 120, label: '+45% пользователей' }, icon: '✦' },
  { id: 'agents', year: 2026, title: 'Эра агентов', text: 'Сеть начинает работать сама. Твой опыт пригодится.', fx: { kind: 'users', mul: 1.5, dur: 180, label: '+50% пользователей' }, icon: '⟳' }
];

const RANDOM = [
  { id: 'viral', title: 'Вирусный контент', text: 'Один твой сайт попал в рекомендации. Пользователи валят толпой.', weight: 3, icon: '✦', fx: { kind: 'users', mul: 1.9, dur: 45, label: '×1.9 пользователей' } },
  { id: 'ddos', title: 'DDoS-атака', text: 'Ботнет долбит твои серверы. Брандмауэр рядом заметно снижает ущерб.', weight: 2, icon: '⛨', fx: { kind: 'users', mul: 0.62, dur: 35, label: '−38% пользователей' }, mitigate: { module: 'firewall', mul: 0.92, text: 'Брандмауэр сдержал атаку: потери минимальны.' } },
  { id: 'heat', title: 'Жара в серверной', text: 'Кондиционер не справляется, питание уходит на охлаждение.', weight: 2, icon: '☀', fx: { kind: 'power', mul: 0.7, dur: 45, label: '−30% выработки' }, mitigate: { module: 'ups', mul: 0.9, text: 'ИБП сгладил просадку.' } },
  { id: 'sale', title: 'Распродажа железа', text: 'Магазины снижают цены на комплектующие и узлы.', weight: 2, icon: '¤', fx: { kind: 'price', mul: 0.75, dur: 90, label: '−25% цены' } },
  { id: 'boom', title: 'Рекламный бум', text: 'Рекламодатели платят щедро. Доход временно удваивается.', weight: 2, icon: '¤', fx: { kind: 'credits', mul: 2, dur: 60, label: '×2 кредитов' } },
  { id: 'crypto', title: 'Криптолихорадка', text: 'Майнеры и трейдеры ищут новые площадки.', weight: 1, icon: '⛏', fx: { kind: 'users', mul: 1.3, dur: 60, label: '+30% пользователей' } },
  { id: 'aihype', title: 'ИИ-хайп', text: 'Все обсуждают нейросети. Лаборатории получают гранты.', weight: 1, icon: '⚛', fx: { kind: 'rp', mul: 2, dur: 60, label: '×2 ОИ' } },
  { id: 'grant', title: 'Грант на исследования', text: 'Фонд выделил деньги на эксперименты.', weight: 1, icon: '⚛', rp: 160 },
  { id: 'sponsor', title: 'Спонсор', text: 'Крупный бренд просит место на главной. Платят вперёд.', weight: 1, icon: '◇', cr: 280 },
  { id: 'outage', title: 'Авария у провайдера', text: 'Магистраль легла. Часть пользователей недоступна.', weight: 2, icon: '⚡', fx: { kind: 'users', mul: 0.6, dur: 30, label: '−40% пользователей' } },
  { id: 'talent', title: 'Талантливый админ', text: 'В комментариях нашёлся человек, который знает, что делать.', weight: 1, icon: '✦', sp: 5 },
  { id: 'investor', title: 'Инвестор', text: 'Фонд предлагает 800 ¤ за долю в будущих доходах. Быстрые деньги или свобода?', weight: 1, icon: '◇', choice: true },
  { id: 'hacker', title: 'Хакерская атака', text: 'На почту пришло письмо с требованием выкупа. Заплатить за аудит или рискнуть?', weight: 1, icon: '⛨', choice: true }
];

const Events = {
  _histAt: 0,
  _lastTick: 0,

  hasModule(t) {
    if (!modAllowed(t)) return false;
    return Object.values(S.mods).some(m => m && m.t === t);
  },

  fxMul(kind) {
    const now = Date.now();
    let m = 1;
    for (const [id, fx] of Object.entries(S.fx || {})) {
      if (!fx || fx.until < now) { delete S.fx[id]; continue; }
      if (fx.kind === kind) m *= Number(fx.mul) || 1;
    }
    return m;
  },

  priceMul() {
    return this.fxMul('price');
  },

  primeMul() {
    const d = new Date();
    const h = d.getHours();
    const wd = d.getDay();
    let m = 1;
    if (h >= 19 && h < 23) m *= 1.15;
    if (wd === 0 || wd === 6) m *= 1.08;
    return m;
  },

  primeLabel() {
    const d = new Date();
    const h = d.getHours();
    const wd = d.getDay();
    const parts = [];
    if (h >= 19 && h < 23) parts.push('прайм-тайм +15%');
    if (wd === 0 || wd === 6) parts.push('выходные +8%');
    return parts.join(' · ');
  },

  activeFx() {
    const now = Date.now();
    return Object.entries(S.fx || {})
      .filter(([, f]) => f && f.until > now)
      .map(([id, f]) => ({ id, ...f, left: Math.ceil((f.until - now) / 1000) }))
      .sort((a, b) => a.left - b.left);
  },

  setFx(id, spec) {
    if (!spec) return;
    S.fx[id] = {
      kind: spec.kind,
      mul: spec.mul,
      label: spec.label || '',
      icon: spec.icon || '✦',
      until: Date.now() + (spec.dur || 60) * 1000
    };
  },

  addLog(title, text, icon, kind) {
    S.log.unshift({
      id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6),
      title, text, icon: icon || '✦', kind: kind || 'event',
      year: ~~S.year, at: Date.now()
    });
    if (S.log.length > 40) S.log.length = 40;
  },

  notify(title, text, icon, kind) {
    if (window.Toast) window.Toast.show(title, kind === 'bad' ? 'bad' : 'event', text, icon);
    if (window.Sound) Sound.play(kind === 'bad' ? 'err' : 'event');
    if (window.Shell && Shell.refreshNews) Shell.refreshNews();
  },

  update(dt) {
    const now = performance.now();
    if (now - this._lastTick < 250) return;
    this._lastTick = now;

    /* Историческая веха: не больше одной за 2.5 секунды. */
    if (now - this._histAt > 2500) {
      const next = HISTORICAL.find(h => !S.seenEvents[h.id] && S.year >= h.year);
      if (next) {
        this._histAt = now;
        this.triggerHistorical(next);
        return;
      }
    }

    /* Случайное событие. */
    if (typeof S.evtT !== 'number') S.evtT = 120;
    S.evtT -= dt;
    if (S.evtT <= 0) {
      S.evtT = 100 + Math.random() * 100;
      if (S.year >= 1986 && S.users >= 1) this.triggerRandom();
    }
  },

  triggerHistorical(h) {
    S.seenEvents[h.id] = Date.now();
    S.stats.events = (S.stats.events || 0) + 1;
    if (h.fx) this.setFx('hist_' + h.id, h.fx);
    if (h.cr) { S.cr += h.cr; S.stats.earned = (S.stats.earned || 0) + h.cr; }
    if (h.rp) S.rp += h.rp;
    if (h.sp) S.sp += h.sp;
    this.addLog(h.title, h.text, h.icon, 'history');
    this.notify(h.year + ' · ' + h.title, h.text, h.icon, 'history');
    save();
  },

  triggerRandom() {
    const pool = RANDOM.filter(e => !e.requires || this.hasModule(e.requires));
    if (!pool.length) return;
    let total = pool.reduce((a, e) => a + (e.weight || 1), 0);
    let r = Math.random() * total;
    let ev = pool[0];
    for (const e of pool) {
      r -= (e.weight || 1);
      if (r <= 0) { ev = e; break; }
    }
    S.stats.events = (S.stats.events || 0) + 1;
    if (ev.choice) {
      S.pendingChoice = { id: ev.id, at: Date.now() };
      this.addLog(ev.title, ev.text, ev.icon, 'choice');
      if (window.Shell && Shell.showEventChoice) Shell.showEventChoice(ev);
      else this.resolveChoice(ev.id, false);
      save();
      return;
    }
    let text = ev.text;
    let fx = ev.fx;
    if (ev.mitigate && this.hasModule(ev.mitigate.module) && ev.mitigate.mul) {
      fx = Object.assign({}, ev.fx, { mul: ev.mitigate.mul });
      text = ev.text + ' ' + (ev.mitigate.text || '');
    }
    if (fx) this.setFx('rnd_' + ev.id + '_' + Date.now(), Object.assign({}, fx, { icon: ev.icon }));
    if (ev.cr) { S.cr += ev.cr; S.stats.earned = (S.stats.earned || 0) + ev.cr; }
    if (ev.rp) S.rp += ev.rp;
    if (ev.sp) S.sp += ev.sp;
    this.addLog(ev.title, text, ev.icon, 'event');
    this.notify(ev.title, text, ev.icon, ev.fx && ev.fx.mul < 1 ? 'bad' : 'event');
    save();
  },

  choicePayload(id) {
    const ev = RANDOM.find(e => e.id === id);
    if (!ev) return null;
    const firewall = this.hasModule('firewall');
    if (id === 'investor') {
      return {
        ...ev,
        options: [
          { key: 'accept', label: 'Взять 800 ¤', desc: 'Но пользователи уйдут на 15% на 2 минуты.' },
          { key: 'decline', label: 'Отказаться', desc: 'Свобода дороже. +5 ✦' }
        ]
      };
    }
    if (id === 'hacker') {
      return {
        ...ev,
        options: [
          { key: 'accept', label: 'Заплатить 300 ¤ за аудит', desc: firewall ? 'Брандмауэр уже стоит — риск минимален.' : 'Спокойнее, но дорого.' },
          { key: 'decline', label: 'Рискнуть', desc: firewall ? 'Брандмауэр защитит.' : 'Можно потерять 400 ¤ и часть пользователей.' }
        ]
      };
    }
    return { ...ev, options: [{ key: 'decline', label: 'Хорошо', desc: '' }] };
  },

  resolveChoice(id, accept) {
    S.pendingChoice = null;
    const firewall = this.hasModule('firewall');
    if (id === 'investor') {
      if (accept) {
        S.cr += 800;
        S.stats.earned = (S.stats.earned || 0) + 800;
        this.setFx('investor', { kind: 'users', mul: 0.85, dur: 120, label: '−15% пользователей', icon: '◇' });
        this.addLog('Сделка с инвестором', 'Ты взял 800 ¤ и обещал долю. Пользователи насторожились.', '◇', 'choice');
        this.notify('Инвестор', '+800 ¤. Но сеть потеряла часть доверия.', '◇');
      } else {
        S.sp += 5;
        this.addLog('Отказ инвестору', 'Ты сохранил независимость. +5 ✦', '✦', 'choice');
        this.notify('Независимость', '+5 ✦ за верность идее.', '✦');
      }
    } else if (id === 'hacker') {
      if (accept) {
        if (S.cr >= 300) {
          S.cr -= 300;
          this.addLog('Аудит безопасности', 'Ты заплатил 300 ¤ и закрыл дыры.', '⛨', 'choice');
          this.notify('Аудит', '−300 ¤, зато сеть в безопасности.', '⛨');
        } else {
          this.addLog('Аудит не по карману', 'Денег не хватило. Пришлось рискнуть.', '⛨', 'choice');
          this.notify('Не хватает кредитов', 'Нужно 300 ¤.', '⛨', 'bad');
        }
      } else {
        if (firewall || Math.random() < 0.5) {
          S.sp += 4;
          this.addLog('Атака отбита', firewall ? 'Брандмауэр остановил хакера. +4 ✦' : 'Повезло: атака захлебнулась. +4 ✦', '⛨', 'choice');
          this.notify('Атака отбита', '+4 ✦', '⛨');
        } else {
          S.cr = Math.max(0, S.cr - 400);
          this.setFx('hacked', { kind: 'users', mul: 0.7, dur: 45, label: '−30% пользователей', icon: '⛨' });
          this.addLog('Взлом', 'Хакер украл 400 ¤ и обрушил часть трафика.', '⛨', 'bad');
          this.notify('Взлом', '−400 ¤ и −30% пользователей на 45 секунд.', '⛨', 'bad');
        }
      }
    }
    save();
    if (window.Shell && Shell.refreshNews) Shell.refreshNews();
  },

  ticker() {
    const fx = this.activeFx();
    if (fx.length) {
      const f0 = fx[0];
      return `${f0.icon || '✦'} ${f0.label || 'эффект'} · ещё ${f0.left} с` + (fx.length > 1 ? ` · и ещё ${fx.length - 1}` : '');
    }
    if (S.log && S.log.length) return `${S.log[0].icon || '✦'} ${S.log[0].title} — ${S.log[0].text.slice(0, 90)}`;
    return 'Интернет 1985 года ждёт первого сервера…';
  }
};

function fxMul(kind) { return Events.fxMul(kind); }
function priceMul() { return Events.priceMul(); }
function primeMul() { return Events.primeMul(); }
