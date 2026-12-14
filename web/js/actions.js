/* Действия игрока: кнопки вызывают A[имя](значение) */
/* ===== ДЕЙСТВИЯ ИГРОКА (кнопки с data-a вызывают A[имя](значение)) ===== */
const A = {
  close: k => closeWin(k),
  openPk: () => openPicker(),
  tab: v => { pk.cat = v; pgrid(); },
  sel: v => { pk.sel = v; pgrid(); },
  closePk: () => { pk.el.hidden = true; },
  noop: () => {},
  hue: v => { const [i, j] = v.split('_'), it = S.mods[i].srv.cont[j]; it.h = ((it.h || 200) + 40) % 360; changed(); },
  openK: v => openWin('k' + v),
  openC: v => openWin('c' + v),
  openShop: () => { if (window.Shell) Shell.openSettings('shop'); },
  openNews: () => openWin('n'),
  openQuests: () => openWin('q'),
  openSettings: v => { if (window.Shell) Shell.openSettings(v || 'account'); },

  stab: v => {
    const [id, tab] = String(v).split('|');
    const w = wins['s' + id];
    if (w) { w.tab = tab; renderWins(); }
  },

  up: v => {
    const id = +v, m = S.mods[id];
    if (!m || !modAllowed(m.t)) return;
    const c = upCost(m);
    if (lvl(m) < 5 && S.cr >= c) {
      S.cr -= c;
      m.lv = lvl(m) + 1;
      const p = ctr(m);
      fl.push({ x: p.x, y: p.y - 30, t: performance.now(), s: '▲ ур.' + m.lv });
      changed();
    }
  },

  fixpay: v => {
    const m = S.mods[+v];
    if (!m || !m.broken) return;
    if (S.cr < 200) return say('Нужно 200 ¤ для ремонта.');
    S.cr -= 200;
    m.broken = false;
    say('Починено за 200 ¤: ' + B.mods[m.t].n + ' #' + m.id);
    closeWin('g' + m.id);
    changed();
  },

  hire: i => {
    if (!officeAllowed()) return;
    const c = S.cands[i];
    if (!c || S.cr < c.s * 3) return;
    S.cr -= c.s * 3;
    S.work.push({ nm: c.nm, sk: c.sk, s: c.s, job: null, left: 0 });
    S.cands.splice(i, 1);
    if (!S.cands.length) newCands();
    changed();
  },
  cands: () => { if (officeAllowed()) { newCands(); renderWins(); } },
  pc: () => { if (officeAllowed() && S.pcs < S.desks && S.cr >= 40) { S.cr -= 40; S.pcs++; changed(); } },
  desk: () => { if (officeAllowed() && S.cr >= 250) { S.cr -= 250; S.desks += 4; changed(); } },
  fire: i => { if (officeAllowed()) { S.work.splice(i, 1); changed(); } },

  gm: v => {
    const [k, n] = String(v).split('|'), w = wins[k], g = w && w.mg, id = +k.slice(1);
    if (!g) return;
    if (+n == g.nx) {
      g.nx++;
      if (g.nx > 6) {
        const m = S.mods[id];
        if (m) m.broken = false;
        say('Починено: ' + B.mods[m.t].n + ' #' + id);
        closeWin(k);
      }
    } else {
      g.nx = 1;
      g.ord.sort(() => Math.random() - .5);
    }
    changed();
  },

  buy: i => {
    const x = SHOP[i];
    if (!x || S.sp < x[2]) return;
    S.sp -= x[2];
    x[3]();
    changed();
  },

  sv: i => { try { localStorage.setItem('ig2s' + i, JSON.stringify({ t: Date.now(), s: S })); } catch (e) {} renderWins(); },
  ld: i => {
    let d = null;
    try { d = JSON.parse(localStorage.getItem('ig2s' + i)); } catch (e) { return; }
    if (!d || !d.s) return;
    if (window.SaveManager) SaveManager.replaceState(d.s, 'slot');
    else { S = d.s; fix(); changed(); }
  },

  theme: v => { if (window.Shell) Shell.setTheme(v); else if (v == 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v; },

  place: t => {
    if (!modAllowed(t)) {
      const pid = productOfModule(t);
      if (window.Shell && pid) Shell.offerProduct(pid);
      return;
    }
    const md = B.mods[t];
    if (!md) return;
    if (S.users < md.k) return say('Модуль откроется при ' + md.k + ' пользователях.');
    if (md.t && !S.tech[md.t]) return say('Сначала изучи технологию: ' + B.tech[md.t].n + '.');
    const cost = Math.round((md.$ || 0) * priceMul());
    if (S.cr < cost) return say('Не хватает кредитов: нужно ' + cost + ' ¤.');
    S.cr -= cost;
    const m = { id: S.next++, born: performance.now(), t, x: -pan.x + (Math.random() - .5) * 500, y: -pan.y + 120 + Math.random() * 200, l: [] };
    if (t == 'server') { m.srv = { slots: Array(B.SLOTS).fill(null), cont: [] }; S.stats.servers = (S.stats.servers || 0) + 1; }
    S.mods[m.id] = m;
    sel = m.id;
    if (pk.el) pk.el.hidden = true;
    changed();
  },

  rmC: v => { const [i, s] = String(v).split('_'); if (S.mods[i] && S.mods[i].srv) { S.mods[i].srv.slots[s] = null; changed(); } },
  addC: v => {
    const [i, t] = String(v).split('_');
    const m = S.mods[i];
    if (!m || !m.srv) return;
    if (!B.comps[t] || !avail(B.comps[t])) return say('Это комплектующее пока недоступно.');
    const cost = Math.round(B.comps[t].$ * priceMul());
    if (S.cr < cost) return;
    const sl = m.srv.slots;
    if (!sl.includes(null)) return;
    S.cr -= cost;
    sl[sl.indexOf(null)] = { t, cells: Array(B.CELLS).fill('') };
    changed();
  },
  addK: v => {
    const [i, t] = String(v).split('_');
    const m = S.mods[i];
    if (!m || !m.srv || !B.cont[t] || !NM[t]) return;
    const q = srvCheck(m.srv);
    const why = cannot(m.srv, q, t);
    if (why) return say(why);
    m.srv.cont.push({ t, k: 0, lv: 1, h: Math.random() * 360 | 0, nm: NM[t][Math.random() * NM[t].length | 0] });
    changed();
  },
  rmK: v => { const [i, j] = String(v).split('_'); if (S.mods[i] && S.mods[i].srv) { S.mods[i].srv.cont.splice(+j, 1); changed(); } },
  kk: v => {
    const [i, j] = String(v).split('_'), it = S.mods[i].srv.cont[j], ks = B.cont[it.t].kinds;
    let n = it.k;
    do n = (n + 1) % ks.length; while (ks[n].t && !S.tech[ks[n].t]);
    it.k = n;
    changed();
  },
  kl: v => { const [i, j, d] = String(v).split('_'), it = S.mods[i].srv.cont[j]; it.lv = Math.min(3, Math.max(1, it.lv + +d)); changed(); },
  learn: i => {
    const v = B.tech[i];
    if (!v || !techVisibleInTree(i)) return;
    if (S.rp >= v.c && S.year >= v.y && (!v.r || S.tech[v.r])) {
      S.rp -= v.c;
      S.tech[i] = 1;
      palette();
      changed();
    }
  },
  pick: v => { const [k, p] = String(v).split('|'); if (wins[k]) { wins[k].sel = p; changed(); } },
  cell: v => {
    const [i, s, n] = String(v).split('_').map(Number);
    const m = S.mods[i];
    if (!m || !m.srv) return;
    const c = m.srv.slots[s];
    if (!c) return;
    const w = wins['c' + i + '_' + s];
    c.cells[n] = c.cells[n] ? '' : (w && w.sel);
    changed();
  },

  /* ---------- режим разработчика ---------- */
  dev: v => {
    if (!devOn) return;
    if (v == 'cr') S.cr += 1000;
    if (v == 'users') S.users += 1000;
    if (v == 'rp') S.rp += 500;
    if (v == 'sp') S.sp += 50;
    if (v == 'tech') for (const k in B.tech) S.tech[k] = 1;
    if (v == 'yr') S.year += 10;
    if (v == 'brk') {
      const c = Object.values(S.mods).filter(m => m.id && !m.broken && modAllowed(m.t));
      if (c.length) breakMod(c[Math.random() * c.length | 0]);
    }
    if (v == 'fixall') for (const m of Object.values(S.mods)) m.broken = false;
    if (v == 'speed') S.boost = Date.now() + 10 * 60 * 1000;
    if (v == 'event' && typeof Events !== 'undefined') Events.triggerRandom();
    if (v == 'clearfx') S.fx = {};
    if (v == 'save') { save(); if (window.SaveManager) SaveManager.saveNow(); }
    palette();
    changed();
  },
  devoff: () => { setDev(false); if (window.Shell) Shell.toast('Режим разработчика выключен', 'info'); }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled && A[b.dataset.a]) {
    if (window.Sound && b.dataset.a !== 'noop') Sound.play('click');
    A[b.dataset.a](b.dataset.v);
  }
});
