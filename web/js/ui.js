/* Интерфейс: палитра, окно выбора узлов, панели, кнопки */
/* ===== ИНТЕРФЕЙС ===== */
const HINT = 'Старт: 100 ¤. Купи сервер и кабель, поставь в сервер процессор, память, охлаждение и диск, затем соедини сервер с Интернетом. В процессор и память тоже нужны кулеры. Базовые модули бесплатны; остальные открываются наборами.';
function setT(id, v) { const e = $(id); if (e && e.textContent !== v) { e.textContent = v; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
let mt;
function say(t) {
  const mm = $('#msg');
  if (!mm) return;
  mm.textContent = t;
  mm.classList.remove('flash');
  void mm.offsetWidth;
  mm.classList.add('flash');
  clearTimeout(mt);
  mt = setTimeout(() => { mm.textContent = HINT; }, 5000);
}
let lastSig = -1;

/* ----- окно «Добавить узел»: категории, поиск, описание ----- */
const CAT = {
  net: ['Сеть', ['cable', 'fiber', 'router', 'hub', 'switch', 'sat']],
  srv: ['Серверы', ['server', 'cdn', 'balancer', 'cloud']],
  buf: ['Усилители', ['scanner', 'verifier', 'enhancer']],
  sec: ['Защита', ['firewall', 'ups']],
  pwr: ['Энергия', ['gen', 'wind', 'solar', 'nuke']],
  res: ['Ресурсы', ['auto', 'cpucell', 'research', 'miner']]
};
const DESC = {
  gen: 'Дизельный генератор: стабильные 12 кВт, но тратит топливо.',
  wind: 'Ветряк: бесплатная энергия, 8 кВт.',
  solar: 'Солнечная панель: бесплатная энергия, 5 кВт.',
  nuke: 'Реактор: огромная выработка, очень дорогая постройка.',
  fiber: 'Дальняя связь: тянется на огромное расстояние.',
  balancer: 'Распределяет нагрузку: сильный бонус серверам рядом.',
  firewall: 'Защищает соседние узлы: поломки у них случаются вдвое реже.',
  ups: 'Резервное питание: соседние узлы ломаются вдвое реже.',
  cloud: 'Облачная платформа: даёт пользователей и бонус серверам рядом.',
  hub: 'Одно подключение на многие: до 8 связей, но скорость делится между ними.',
  cable: 'Дешёвый мост: тянет связь на большое расстояние, пользователей не приносит.',
  router: 'Раздаёт интернет по области (круг на карте): узлы внутри подключаются без кабеля, скорость делится между ними.',
  switch: 'Соединяет далёкие узлы и понемногу приводит пользователей.',
  sat: 'Связь через орбиту: огромная дальность и много пользователей.',
  server: 'Здесь собирают комплектующие и размещают сайты, программы и игры.',
  cdn: 'Ускоряет доставку контента: серверы рядом получают бонус к приросту.',
  scanner: 'Следит за безопасностью: бонус к приросту подключённых серверов.',
  verifier: 'Проверяет сборки контента: бонус к приросту подключённых серверов.',
  enhancer: 'Доводит контент до блеска: сильный бонус серверам рядом.',
  auto: 'Сам привлекает пользователей, пока ты занят другим.',
  cpucell: 'Небольшой вклад в очки исследований.',
  research: 'Лаборатория: стабильно приносит очки исследований.',
  miner: 'Крутит видеокарты ради дополнительных пользователей.'
};

const pk = { q: '', cat: 'all', sel: 'router', el: null };

function openPicker() {
  if (!pk.el) {
    const e = document.createElement('div');
    e.className = 'pk';
    e.innerHTML = '<div class="pt"><b>Добавить узел</b><button data-a="closePk" aria-label="Закрыть">×</button></div><div class="pbd"><div class="pl"><input id="pq" placeholder="Поиск модуля…" autocomplete="off"><div id="ptabs"></div><div id="pg"></div></div><div id="pd"></div></div>';
    document.body.appendChild(e);
    pk.el = e;
    const inp = $('#pq');
    if (inp) inp.oninput = ev => { pk.q = ev.target.value.toLowerCase(); pgrid(); };
  }
  pk.el.hidden = false;
  pgrid();
}

function allowedTabs() {
  return Object.entries(CAT).filter(([k, v]) => v[1].some(m => modAllowed(m)));
}

function pgrid() {
  if (!pk.el) return;
  const tabs = allowedTabs();
  if (pk.cat !== 'all' && !tabs.some(([k]) => k === pk.cat)) pk.cat = 'all';
  const all = Object.keys(B.mods).filter(k => k !== 'internet' && modAllowed(k));
  const list = (pk.cat == 'all' ? all : (CAT[pk.cat] ? CAT[pk.cat][1] : all))
    .filter(k => modAllowed(k) && B.mods[k].n.toLowerCase().includes(pk.q));
  const tabsEl = $('#ptabs');
  if (tabsEl) tabsEl.innerHTML = [['all', 'Все']].concat(tabs.map(([k, v]) => [k, v[0]]))
    .map(([k, n]) => '<button class="' + (pk.cat == k ? 'on' : '') + '" data-a="tab" data-v="' + k + '">' + n + '</button>').join('');
  const pg = $('#pg');
  if (pg) pg.innerHTML = list.map(k => '<button class="nb' + (k == pk.sel ? ' on' : '') + '" data-a="sel" data-v="' + k + '"' + (!avail(B.mods[k]) ? ' style="opacity:.5"' : '') + '><i>' + (GL[k] || '◆') + '</i><span>' + B.mods[k].n + '</span></button>').join('') || '<p class="dim">Ничего не найдено</p>';
  if (!list.includes(pk.sel)) pk.sel = list[0] || null;
  const m = B.mods[pk.sel], lk = m && !avail(m);
  const pd = $('#pd');
  if (pd) pd.innerHTML = m ? '<h3><i>' + (GL[pk.sel] || '◆') + '</i> ' + m.n + '</h3><p class="dim">' + (DESC[pk.sel] || '') + '</p><p>Портов: ' + (m.lim || 2) + '<br>Дальность связи: ' + m.r + (m.g ? '<br>Выработка: +' + m.g + ' кВт' : '') + (m.cov ? '<br>Зона раздачи: ' + m.cov : '') + (m.u ? '<br>Пользователи: +' + m.u + '/с' : '') + (m.b ? '<br>Бонус серверам: +' + m.b * 100 + '%' : '') + (m.rp ? '<br>Очки исследований: +' + m.rp + '/с' : '') + '</p><button class="btn primary" data-a="place" data-v="' + pk.sel + '"' + (lk ? ' disabled' : '') + '>' + (lk ? (m.t && !S.tech[m.t] ? 'Нужно: ' + B.tech[m.t].n : 'Откроется при ' + m.k + ' польз.') : 'Построить за ' + Math.round((m.$ || 0) * priceMul()) + ' ¤') + '</button>' +
    '<div class="picker-shop"><span class="dim">Не видишь нужный модуль?</span> <button data-a="openShop">Открыть наборы</button></div>' : '<p class="dim">Ничего не выбрано</p>';
}

addEventListener('keydown', e => {
  if (e.key == 'Escape') {
    if (pk.el && !pk.el.hidden) { pk.el.hidden = true; return; }
    if (window.Shell && Shell.escape) Shell.escape();
  }
});

function palette() {
  lastSig = sig();
  const pal = $('#pal');
  if (!pal) return;
  pal.innerHTML = '<button class="mb" data-a="openPk"><i>＋</i>Добавить узел</button><button class="mb" data-a="openShop"><i>◆</i>Наборы</button>';
  if (pk.el && !pk.el.hidden) pgrid();
}

function ui() {
  const m = S.mods[sel];
  const selEl = $('#sel');
  if (!selEl) return;
  selEl.hidden = !m;
  if (!m) { sel = -1; linking = false; return; }
  const locked = !modAllowed(m.t);
  const d = B.mods[m.t];
  const info = $('#selinfo');
  if (info) {
    if (locked) {
      const pid = productOfModule(m.t);
      info.textContent = d.n + ' #' + sel + ' заблокирован. Входит в набор «' + productName(pid) + '».';
    } else {
      info.textContent = d.n + ' #' + sel + ': ' + (online.has(sel) ? 'в сети' : 'нет связи') + '. Связей ' + m.l.length + ', дальность ' + ~~mr(m) + (linking ? '. Нажми на модуль, с которым соединить.' : '');
    }
  }
  const bLink = $('#bLink'), bUp = $('#bUp'), bOpen = $('#bOpen'), bUnlock = $('#bUnlock'), bDel = $('#bDel');
  if (bLink) { bLink.hidden = locked; bLink.textContent = linking ? 'Выбери модуль…' : 'Соединить с…'; }
  if (bOpen) bOpen.hidden = locked || !m.srv;
  if (bUnlock) {
    bUnlock.hidden = !locked;
    const pid = productOfModule(m.t);
    const p = pid && IG.PRODUCT_BY_ID[pid];
    bUnlock.textContent = p ? (ENT.edition === 'steam' ? 'Открыть DLC в Steam' : 'Открыть набор · ' + p.priceRub + ' ₽') : 'Открыть набор';
    bUnlock.onclick = () => { if (pid && window.Shell) Shell.offerProduct(pid); };
  }
  if (bUp) {
    const uc = upCost(m);
    bUp.hidden = locked;
    bUp.textContent = lvl(m) >= 5 ? 'Макс. уровень' : 'Улучшить (' + uc + ' ¤)';
    bUp.disabled = locked || lvl(m) >= 5 || S.cr < uc;
  }
  if (bDel) bDel.disabled = false;
}

function changed() {
  recalc();
  renderWins();
  ui();
  save();
  if (window.Shell && Shell.refreshGameChrome) Shell.refreshGameChrome();
}

/* Кнопки */
const $bLink = $('#bLink');
if ($bLink) $bLink.onclick = () => { if (modAllowed(S.mods[sel] ? S.mods[sel].t : '')) { linking = !linking; ui(); } };
const $bOpen = $('#bOpen');
if ($bOpen) $bOpen.onclick = () => { if (modAllowed(S.mods[sel] ? S.mods[sel].t : '')) openWin('s' + sel); };
const $bDel = $('#bDel');
if ($bDel) $bDel.onclick = () => {
  const m = S.mods[sel];
  if (!m) return;
  for (const o of m.l) { const q = S.mods[o]; if (q) q.l = q.l.filter(x => x != sel); }
  delete S.mods[sel];
  sel = -1;
  linking = false;
  changed();
};
const $bTech = $('#bTech'); if ($bTech) $bTech.onclick = () => openWin('t');
const $bMenu = $('#bMenu'); if ($bMenu) $bMenu.onclick = () => { if (window.Shell) Shell.openSettings('account'); };
const $bOff = $('#bOff'); if ($bOff) $bOff.onclick = () => openWin('o');
const $bNews = $('#bNews'); if ($bNews) $bNews.onclick = () => openWin('n');
const $bQuest = $('#bQuest'); if ($bQuest) $bQuest.onclick = () => openWin('q');
const $bUp = $('#bUp');
if ($bUp) $bUp.onclick = () => {
  const m = S.mods[sel];
  if (!m) return;
  const c = upCost(m);
  if (modAllowed(m.t) && lvl(m) < 5 && S.cr >= c) {
    S.cr -= c;
    m.lv = lvl(m) + 1;
    const p = ctr(m);
    fl.push({ x: p.x, y: p.y - 30, t: performance.now(), s: '▲ ур.' + m.lv });
    changed();
  }
};
const $bHome = $('#bHome');
if ($bHome) $bHome.onclick = () => { panT = { x: -S.mods[0].x, y: -S.mods[0].y }; Zt = 1; };
function zoomBy(f) { Zt = Math.min(2, Math.max(.2, Zt * f)); }
const $bZi = $('#bZi'); if ($bZi) $bZi.onclick = () => zoomBy(1.25);
const $bZo = $('#bZo'); if ($bZo) $bZo.onclick = () => zoomBy(.8);
if (typeof cv !== 'undefined') cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });

let rs = 0;
const $bReset = $('#bReset');
if ($bReset) $bReset.onclick = e => {
  const b = e.target;
  if (!rs) {
    rs = 1;
    b.classList.add('on');
    say('Нажми «Сброс» ещё раз, чтобы стереть прогресс.');
    setTimeout(() => { rs = 0; b.classList.remove('on'); }, 3000);
  } else {
    rs = 0;
    b.classList.remove('on');
    if (window.Shell) Shell.resetGame();
    else { S = fresh(); sel = -1; for (const k of Object.keys(wins)) closeWin(k); palette(); changed(); }
  }
};
