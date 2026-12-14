/* Окна: сервер, комплектующее, дерево технологий, офис, новости, задания, поломки, контент */
/* ===== УРОВНИ 2 И 3: ОКНА (сервер -> комплектующее) ===== */
const wins = {};
let z = 5;

const WIN_TITLES = { t: 'Исследования', n: 'События и новости', q: 'Задания', o: 'Офис и найм' };

function openWin(k) {
  if (k === 'o' && !officeAllowed()) {
    if (window.Shell) Shell.offerProduct('office');
    return;
  }
  if (wins[k]) { wins[k].el.style.zIndex = ++z; return; }
  const el = document.createElement('div');
  const n = Object.keys(wins).length;
  const id = k.slice(1).split('_')[0];
  const title = WIN_TITLES[k] || (k[0] === 'g' ? 'Сбой, узел #' + id
    : k[0] === 'k' ? 'Контент, сервер #' + id
    : k[0] === 's' ? 'Сервер #' + id
    : 'Комплектующее, сервер #' + id);
  el.className = 'win' + (k === 't' ? ' wide' : '');
  el.style.zIndex = ++z;
  el.style.left = (16 + n * 28) + 'px';
  el.style.top = (44 + n * 28) + 'px';
  el.innerHTML = '<div class="wt"><b>' + title + '</b><button data-a="close" data-v="' + k + '" aria-label="Закрыть">×</button></div><div class="wb"></div>';
  $('#wins').appendChild(el);
  wins[k] = { el, body: el.lastChild, html: '' };
  const t = el.firstChild;
  let d = null;
  t.onpointerdown = e => { if (e.target.closest('button')) return; t.setPointerCapture(e.pointerId); el.style.zIndex = ++z; d = [e.clientX, e.clientY]; };
  t.onpointermove = e => { if (!d) return; el.style.left = el.offsetLeft + e.clientX - d[0] + 'px'; el.style.top = el.offsetTop + e.clientY - d[1] + 'px'; d = [e.clientX, e.clientY]; };
  t.onpointerup = () => d = null;
  renderWins();
  if (window.Sound) Sound.play('open');
}

function closeWin(k) {
  const w = wins[k];
  if (w) {
    delete wins[k];
    w.el.classList.add('out');
    setTimeout(() => w.el.remove(), 160);
  }
}

function renderWins() {
  for (const k of Object.keys(wins)) {
    const h = winHTML(k);
    if (h === null) { closeWin(k); continue; }
    const w = wins[k];
    if (h !== w.html) { w.html = h; w.body.innerHTML = h; }
  }
}

function winHTML(k) {
  if (k === 't') return techHTML();
  if (k === 'n') return newsHTML();
  if (k === 'q') return questsHTML();
  if (k === 'o') return officeHTML();
  const [id, sl] = k.slice(1).split('_').map(Number);
  const m = S.mods[id];
  if (!m) return null;
  if (k[0] === 'k') return contentHTML(m.srv && m.srv.cont[sl]);
  if (k[0] === 'g') return m.broken ? gameHTML(k, m) : null;
  if (k[0] === 's') return m.srv ? serverHTML(id, m) : null;
  if (k[0] === 'c') return compHTML(id, sl, m);
  return null;
}

/* ===== СЕРВЕР ===== */
function serverHTML(id, m) {
  const q = srvCheck(m.srv);
  const w = wins['s' + id];
  const tab = (w && w.tab) || 'build';
  const tabs = `<div class="tabs">
    <button class="${tab === 'build' ? 'on' : ''}" data-a="stab" data-v="${id}|build">Сборка</button>
    <button class="${tab === 'content' ? 'on' : ''}" data-a="stab" data-v="${id}|content">Контент</button>
    <button class="${tab === 'diag' ? 'on' : ''}" data-a="stab" data-v="${id}|diag">Диагностика</button>
  </div>`;
  const status = `<div class="srv-status ${q.ok ? 'ok' : 'bad'}">
    <b>${q.ok ? 'Сервер работает' : 'Сервер не работает'}</b>
    <span>${q.ok ? 'Мощность ' + q.p + ' · занято ' + q.load.toFixed(1) : q.why}</span>
    <small>${online.has(id) ? 'В сети' : 'Нет связи с Интернетом'} · питание −${watt(m).toFixed(1)} кВт</small>
  </div>`;

  if (tab === 'content') {
    const add = Object.entries(B.cont).map(([t, v]) => {
      const why = cannot(m.srv, q, t);
      return `<button data-a="addK" data-v="${id}_${t}"${why ? ' disabled' : ''}>+ ${v.n}${why ? ' (' + why + ')' : ''}</button>`;
    }).join(' ');
    const items = m.srv.cont.map((it, i) => {
      if (!it) return '';
      const K = 'data-v="' + id + '_' + i;
      return `<div class="content-row">
        <div><b>${it.nm || B.cont[it.t].n}</b> <small class="dim">${B.cont[it.t].n.toLowerCase()} · «${itK(it).n}» · ур. ${it.lv}</small>
        <small class="dim">нагрузка ${itL(it).toFixed(1)} · +${itU(it).toFixed(1)}/с</small></div>
        <div class="row gap wrap">
          <button data-a="kk" ${K}>Тип ▸</button>
          <button data-a="kl" ${K}_-1>−</button>
          <button data-a="kl" ${K}_1>+</button>
          <button data-a="hue" ${K}>Цвет</button>
          <button data-a="openK" ${K}>Открыть</button>
          <button data-a="rmK" ${K}>Удалить</button>
        </div>
      </div>`;
    }).join('');
    return status + tabs + '<h4>Добавить контент</h4><div class="row gap wrap">' + add + '</div>' +
      '<h4>Размещено (' + m.srv.cont.length + ')</h4>' + (items || '<p class="dim">Пока пусто. Добавь сайт, программу или игру.</p>');
  }

  if (tab === 'diag') {
    const cost = upCost(m);
    return status + tabs +
      `<div class="diag-grid">
        <div><small>Мощность</small><b>${q.ok ? q.p : '—'}</b></div>
        <div><small>Нагрузка</small><b>${q.load.toFixed(1)}</b></div>
        <div><small>Диски</small><b>${srvSto(m.srv)} / ${q.sto || 0} ГБ</b></div>
        <div><small>Скорость</small><b>×${(q.spd || 1).toFixed(2)}</b></div>
        <div><small>Контент</small><b>${m.srv.cont.length}</b></div>
        <div><small>Питание</small><b>−${watt(m).toFixed(1)} кВт</b></div>
      </div>
      <h4>Улучшение узла</h4>
      <p class="dim">Уровень ${lvl(m)} из 5. Каждый уровень увеличивает мощность и скорость контента.</p>
      <button data-a="up" data-v="${id}"${lvl(m) >= 5 || S.cr < cost ? ' disabled' : ''}>${lvl(m) >= 5 ? 'Максимальный уровень' : 'Улучшить за ' + cost + ' ¤'}</button>
      <h4>Подсказка</h4>
      <p class="dim">Комплектующие собираются во вкладке «Сборка». Контент приносит пользователей только при работающем сервере и связи с Интернетом.</p>`;
  }

  const free = m.srv.slots.includes(null);
  const slots = m.srv.slots.map((c, i) => c
    ? `<div class="cell"><button data-a="${B.comps[c.t].simple ? 'noop' : 'openC'}" data-v="${id}_${i}">${B.comps[c.t].n}<br>${compCheck(c).ok ? '<span class="ok">' + (B.comps[c.t].simple ? B.comps[c.t].cap + ' ГБ' : 'работает') + '</span>' : '<span class="bad">не работает</span>'}</button><button data-a="rmC" data-v="${id}_${i}">убрать</button></div>`
    : '<div class="cell dim">пусто</div>').join('');
  const inst = Object.entries(B.comps).map(([t, v]) => {
    const cost = Math.round(v.$ * priceMul());
    return `<button data-a="addC" data-v="${id}_${t}"${(!avail(v) || S.cr < cost || !free) ? ' disabled' : ''}>+ ${v.n} ${cost} ¤${!avail(v) ? ' (нужно: ' + (v.t && !S.tech[v.t] ? B.tech[v.t].n : v.k) + ')' : ''}</button>`;
  }).join(' ');
  return status + tabs +
    '<h4>Комплектующие (нажми, чтобы заглянуть внутрь)</h4><div class="grid">' + slots + '</div>' +
    '<h4>Установить комплектующее</h4><div class="row gap wrap">' + inst + '</div>' +
    '<p class="dim">Процессор — мощность, память — мощность, охлаждение — отвод тепла, диск — место, видеокарта — игры.</p>';
}

function compHTML(id, sl, m) {
  const c = m.srv.slots[sl];
  if (!c) return null;
  const I = B.comps[c.t], q = compCheck(c), w = wins['c' + id + '_' + sl];
  if (!w.sel || !I.parts.includes(w.sel) || !avail(B.parts[w.sel])) w.sel = I.parts.find(p => avail(B.parts[p]));
  const pal = I.parts.map(p => {
    const v = B.parts[p];
    return `<button class="${p == w.sel ? 'on' : ''}" data-a="pick" data-v="c${id}_${sl}|${p}"${avail(v) ? '' : ' disabled'}>${v.n} (${v.p ? '+' + v.p + ' мощн. ' : ''}${v.h ? '+' + v.h + ' тепла' : ''}${v.c ? '−' + v.c + ' тепла' : ''})${avail(v) ? '' : ' (нужно: ' + (v.t && !S.tech[v.t] ? B.tech[v.t].n : v.k + ' польз.') + ')'}</button>`;
  }).join(' ');
  const cells = c.cells.map((x, i) => `<button class="cc" data-a="cell" data-v="${id}_${sl}_${i}">${x ? B.parts[x].n : '<span class="dim">пусто</span>'}</button>`).join('');
  return `<p class="${q.ok ? 'ok' : 'bad'}">${I.n}: ${q.ok ? 'работает' : 'не работает, ' + q.why}<br><small class="dim">мощность ${q.p}, тепло ${q.h}, охлаждение ${q.k}</small></p>
    <p class="dim small">Кулеры внутри комплектующего отводят его тепло. Отдельный модуль «Охлаждение» снижает общий нагрев сервера.</p>
    <h4>Деталь для установки</h4><div class="row gap wrap">${pal}</div>
    <h4>Клетки: пустая — поставить деталь, занятая — убрать</h4>
    <div class="grid" style="grid-template-columns:repeat(${B.COLS},1fr)">${cells}</div>`;
}

/* ===== ИССЛЕДОВАНИЯ ===== */
function techHTML() {
  const T = B.tech;
  const W = 190, Hh = 66;
  const X = n => 14 + (n.p[0] + (n.p[1] > 10 ? 3.2 : 0)) * W;
  const Y = n => 14 + (n.p[1] > 10 ? n.p[1] - 11 : n.p[1]) * Hh;
  const vis = new Set(Object.keys(T).filter(techVisibleInTree));
  let e = '', nd = '';
  for (const [i, v] of Object.entries(T)) {
    if (!vis.has(i)) continue;
    if (v.r && vis.has(v.r)) {
      const a = T[v.r], x1 = X(a) + 176, y1 = Y(a) + 27, x2 = X(v), y2 = Y(v) + 27, mx = (x1 + x2) / 2;
      e += '<path d="M' + x1 + ' ' + y1 + 'C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" class="' + (S.tech[v.r] ? 'el on' : 'el') + '"/>';
    }
    const done = S.tech[i], pre = !v.r || S.tech[v.r], yr = S.year >= v.y, can = pre && yr && !done && S.rp >= v.c;
    const why = done ? '' : !yr ? 'доступно с ' + v.y + ' г.' : !pre ? 'нужно: ' + T[v.r].n : '';
    nd += '<button class="tn ' + (done ? 'td' : can ? 'ta' : 'tl') + '" style="left:' + X(v) + 'px;top:' + Y(v) + 'px" data-a="learn" data-v="' + i + '"' + (can ? '' : ' disabled') + ' title="' + v.d + '"><b>' + v.n + '</b><small>' + v.y + ' · ' + (done ? 'изучено' : v.c + ' ОИ') + '</small><small>' + (why || 'откроет: ' + v.d) + '</small></button>';
  }
  const locked = lockedTechCount();
  const banner = `<div class="banner"><span>Открыто ${vis.size} из ${Object.keys(T).length} технологий.</span>${locked ? `<button data-a="openShop">Ещё ${locked} — в наборах · в магазин</button>` : ''}</div>`;
  return banner + '<p class="dim">Ветки технологий. Год в игре идёт сам: технологию можно изучать, когда наступил её год и есть очки исследований (ОИ).</p><div class="tree"><svg width="1300" height="760">' + e + '</svg>' + nd + '</div>';
}

/* ===== ПОЛОМКИ, ОФИС, НАЙМ И МИНИ-ИГРА ===== */
function wear() {
  if (S.pt < 120) return;
  for (const id of online) {
    const m = S.mods[id];
    if (!m || id == 0 || m.broken || !modAllowed(m.t)) continue;
    let p = .0012 / mu(m);
    for (const o of m.l) {
      const n = S.mods[o];
      if (n && online.has(o) && B.mods[n.t].prot) p *= 1 - B.mods[n.t].prot;
    }
    if (Math.random() < p) { breakMod(m); break; }
  }
}

function breakMod(m) {
  m.broken = true;
  const auto = officeAllowed() && S.work.length && S.pcs;
  say('Сбой: ' + B.mods[m.t].n + ' #' + m.id + (auto ? '. Работники займутся.' : '. Почини в мини-игре или заплати за ремонт.'));
  if (!auto) openWin('g' + m.id);
}

function officeStep(dt) {
  if (!officeAllowed()) return;
  S.payT += dt;
  if (S.payT >= 30) {
    S.payT = 0;
    const pay = S.work.reduce((a, w) => a + w.s / 2, 0);
    if (pay > 0) {
      if (S.cr >= pay) S.cr -= pay;
      else {
        S.work.sort((a, b) => b.s - a.s);
        const w = S.work.shift();
        say(w.nm + ' уволился: нечем платить зарплату.');
        renderWins();
      }
    }
  }
  const act = S.work.slice(0, S.pcs);
  const claimed = new Set(act.map(w => w.job).filter(j => j != null));
  for (const w of act) {
    if (w.job != null && !(S.mods[w.job] && S.mods[w.job].broken)) w.job = null;
    if (w.job == null) {
      const b = Object.values(S.mods).find(m => m.broken && !claimed.has(m.id) && modAllowed(m.t));
      if (b) { w.job = b.id; w.left = 14 / w.sk; claimed.add(b.id); }
    }
    if (w.job != null) {
      w.left -= dt;
      if (w.left <= 0) {
        const m = S.mods[w.job];
        if (m) {
          m.broken = false;
          say(w.nm + ' починил: ' + B.mods[m.t].n + ' #' + m.id);
        }
        w.job = null;
        renderWins();
      }
    }
  }
}

const OF = { tab: 'off' };
const WN = ['Алексей', 'Мария', 'Игорь', 'Анна', 'Дмитрий', 'Ольга', 'Сергей', 'Елена', 'Павел', 'Ирина', 'Михаил', 'Ксения'];
const wage = sk => [0, 4, 8, 14, 22, 32][sk];

function newCands() {
  S.cands = [0, 1, 2].map(() => {
    const sk = 1 + (Math.random() * 5 | 0);
    return { nm: WN[Math.random() * WN.length | 0], sk, s: wage(sk) };
  });
}

function officeHTML() {
  if (!officeAllowed()) {
    return '<p class="bad">Офис не открыт.</p><p class="dim">Набор «Офис и команда» добавляет найм, ПК и автопочинку узлов.</p><button data-a="openShop">Открыть набор</button>';
  }
  const tabs = '<div class="tabs"><button class="' + (OF.tab == 'off' ? 'on' : '') + '" data-a="otab" data-v="off">Офис</button><button class="' + (OF.tab == 'hire' ? 'on' : '') + '" data-a="otab" data-v="hire">Найм</button></div>';
  if (OF.tab == 'hire') {
    if (!S.cands.length) newCands();
    return tabs + '<p class="dim">Работники сами чинят сломанные узлы, но им нужна зарплата и свободный ПК в офисе.</p>' +
      S.cands.map((c, i) => '<div class="hire-row"><div><b>' + c.nm + '</b> ' + '★'.repeat(c.sk) + ' <small class="dim">зарплата ' + c.s + ' ¤/мин, найм ' + c.s * 3 + ' ¤</small></div><button data-a="hire" data-v="' + i + '"' + (S.cr >= c.s * 3 ? '' : ' disabled') + '>Нанять</button></div>').join('') +
      '<button data-a="cands">Другие кандидаты</button>';
  }
  const pay = S.work.reduce((a, w) => a + w.s, 0);
  return tabs + '<p>ПК в офисе: <b>' + S.pcs + '</b> из ' + S.desks + ' мест. Работников: ' + S.work.length + '. Зарплаты: ' + pay + ' ¤/мин.</p>' +
    '<div class="row gap wrap"><button data-a="pc"' + (S.pcs < S.desks && S.cr >= 40 ? '' : ' disabled') + '>Собрать ПК (40 ¤)</button><button data-a="desk"' + (S.cr >= 250 ? '' : ' disabled') + '>Расширить офис: +4 места (250 ¤)</button></div>' +
    '<h4>Работники</h4>' +
    (S.work.length ? S.work.map((w, i) => '<div class="hire-row"><div><b>' + w.nm + '</b> ' + '★'.repeat(w.sk) + ' <small class="dim">' + (i >= S.pcs ? 'нет свободного ПК' : w.job != null ? 'чинит узел #' + w.job : 'свободен') + '</small></div><button data-a="fire" data-v="' + i + '">Уволить</button></div>').join('') : '<p class="dim">Пока никого. Загляни во вкладку «Найм».</p>');
}

function gameHTML(k, m) {
  const w = wins[k];
  if (!w.mg) w.mg = { nx: 1, ord: [1, 2, 3, 4, 5, 6].sort(() => Math.random() - .5) };
  const g = w.mg;
  const canPay = S.cr >= 200;
  return '<p class="bad">Сбой: ' + B.mods[m.t].n + ' #' + m.id + '</p><p class="dim">Перезагрузка: нажимай числа по порядку от 1 до 6. Ошибка сбрасывает попытку.</p>' +
    '<div class="grid">' + g.ord.map(n => '<button class="cc" data-a="gm" data-v="' + k + '|' + n + '"' + (n < g.nx ? ' disabled' : '') + '>' + n + '</button>').join('') + '</div>' +
    '<p class="dim">Готово: ' + (g.nx - 1) + ' из 6. ' + (officeAllowed() && S.work.length && S.pcs ? 'Работники тоже могут починить.' : 'Найми работников в офисе, чтобы они чинили сами.') + '</p>' +
    '<button data-a="fixpay" data-v="' + m.id + '"' + (canPay ? '' : ' disabled') + '>Починить за 200 ¤</button>';
}

/* ===== НОВОСТИ ===== */
function newsHTML() {
  const fx = Events.activeFx();
  const fxHTML = fx.length
    ? '<h4>Активные эффекты</h4><div class="fx-list">' + fx.map(f => '<span class="fx-chip">' + (f.icon || '✦') + ' ' + (f.label || f.kind) + ' · ' + f.left + ' с</span>').join('') + '</div>'
    : '';
  const list = (S.log || []).slice(0, 24).map(n => `<div class="news-item"><div class="news-icon">${n.icon || '✦'}</div><div><b>${n.title}</b> <small class="dim">${n.year || ''}</small><p>${n.text}</p></div></div>`).join('');
  return fxHTML + '<h4>Лента</h4>' + (list || '<p class="dim">Событий пока нет. Они начнутся, когда сеть оживёт.</p>');
}

/* ===== ЗАДАНИЯ ===== */
function questsHTML() {
  const done = Quests.doneCount();
  return `<div class="banner"><span>Выполнено ${done} из ${QUESTS.length} заданий.</span><button data-a="openShop">Магазин</button></div>` +
    '<p class="dim">Награды выдаются автоматически. Задания обновляются по мере роста сети.</p>' +
    '<div class="quest-list">' + Quests.renderHTML() + '</div>';
}

/* ===== КОНТЕНТ ===== */
const NM = { site: ['Лента', 'Атлас', 'Вокзал', 'Маяк'], prog: ['Кристалл', 'Проводник', 'Пульт', 'Верстак'], game: ['Звёздный путь', 'Лабиринт', 'Дрейф', 'Арена'] };

function contentHTML(it) {
  if (!it) return null;
  const h = it.h || 200, nm = it.nm || B.cont[it.t].n, K = itK(it).n, c = 'hsl(' + h + ',65%,42%)', bg = 'hsl(' + h + ',70%,93%)', st = 'style="border-color:' + c + '"', tb = '<div class="tb" style="background:' + c + '">';
  const v = {
    site: '<div class="mk" ' + st + '>' + tb + '<span>●●●</span><span>https://' + nm.toLowerCase().replace(/ /g, '-') + '.net</span></div><div class="hd" style="background:' + bg + '"><b style="color:' + c + '">' + nm + '</b><small>' + K + '</small></div><div class="ln"><u></u><u></u><u></u></div></div>',
    prog: '<div class="mk" ' + st + '>' + tb + '<span>' + nm + '</span></div><div class="pr"><div class="sd"></div><div class="mn"><b style="color:' + c + '">' + K + '</b><i></i><i></i><i></i></div></div></div>',
    game: '<div class="mk" ' + st + '>' + tb + '<span>' + nm + ': ' + K + '</span></div><div class="sc">' + [8, 24, 40, 56, 72, 88].map((x, i) => '<s style="left:' + x + '%;background:' + c + ';animation-delay:' + i * .25 + 's"></s>').join('') + '</div></div>'
  }[it.t];
  return v + '<p class="dim">Тип «' + K + '», уровень ' + it.lv + '. Нагрузка ' + itL(it).toFixed(1) + ', +' + itU(it).toFixed(1) + ' польз./с. Тип, уровень и цвет меняются в окне сервера.</p>';
}
