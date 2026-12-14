/* Состояние игры, сохранение и загрузка */
/* ===== ДАННЫЕ И СОХРАНЕНИЕ ===== */
let SAVE_KEY = 'ig3';
const SETTINGS_DEFAULT = { sound: true, motion: true, theme: 'dark', hints: true };

const fresh = () => ({
  v: 4,
  users: 0, rp: 0, cr: 100, sp: 0, ach: {}, boost: 0, year: 1985,
  pt: 0, pcs: 0, desks: 4, work: [], cands: [], payT: 0,
  tech: {}, next: 1,
  mods: { 0: { id: 0, t: 'internet', x: 0, y: 0, l: [] } },
  quests: {},
  daily: { date: '', streak: 0 },
  stats: { maxUsers: 0, totalUsers: 0, servers: 0, events: 0, startedAt: Date.now(), playtime: 0, earned: 0 },
  log: [], fx: {}, seenEvents: {}, evtT: 120,
  era: 1, legacy: 0,
  settings: { ...SETTINGS_DEFAULT },
  tutorial: 0,
  pendingChoice: null
});

let S;
try { S = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { S = null; }
if (!S || !S.mods || !S.mods[0]) S = fresh();

function fix() {
  if (!S || typeof S !== 'object') S = fresh();
  if (!S.mods || !S.mods[0]) S.mods = fresh().mods;
  for (const [k, m] of Object.entries(S.mods)) {
    if (!m || typeof m !== 'object') continue;
    if (m.id === undefined) m.id = Number(k);
    if (!Array.isArray(m.l)) m.l = [];
    if (m.srv && !Array.isArray(m.srv.cont)) m.srv.cont = [];
    if (m.srv && Array.isArray(m.srv.cont)) {
      m.srv.cont = m.srv.cont.filter(Boolean);
      for (const it of m.srv.cont) {
        if (!it) continue;
        if (typeof it.k !== 'number') it.k = 0;
        if (typeof it.lv !== 'number') it.lv = 1;
        if (typeof it.h !== 'number') it.h = 200;
        if (!it.nm && B.cont[it.t]) it.nm = B.cont[it.t].n;
      }
    }
  }
  const defaults = fresh();
  for (const [k, v] of Object.entries(defaults)) {
    if (k === 'mods' || k === 'settings' || k === 'stats' || k === 'daily' || k === 'log' || k === 'fx') continue;
    if (S[k] === undefined || S[k] === null) S[k] = v;
  }
  S.settings = Object.assign({}, SETTINGS_DEFAULT, S.settings || {});
  S.stats = Object.assign({}, defaults.stats, S.stats || {});
  S.daily = Object.assign({}, defaults.daily, S.daily || {});
  if (!Array.isArray(S.log)) S.log = [];
  if (!S.fx || typeof S.fx !== 'object') S.fx = {};
  if (!S.seenEvents || typeof S.seenEvents !== 'object') S.seenEvents = {};
  if (!S.quests || typeof S.quests !== 'object') S.quests = {};
  if (!S.tech || typeof S.tech !== 'object') S.tech = {};
  if (!S.ach || typeof S.ach !== 'object') S.ach = {};
  if (!Array.isArray(S.work)) S.work = [];
  if (!Array.isArray(S.cands)) S.cands = [];
  if (typeof S.evtT !== 'number') S.evtT = 120;
  if (typeof S.era !== 'number') S.era = 1;
  if (typeof S.legacy !== 'number') S.legacy = 0;
  if (typeof S.tutorial !== 'number') S.tutorial = 0;
  const t = Date.now();
  for (const [id, f] of Object.entries(S.fx)) if (!f || f.until < t) delete S.fx[id];
  S.pt ??= 0;
  S.sp ??= 0;
  S.v = 4;
}
fix();

const save = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
  if (typeof scheduleCloudSave === 'function') scheduleCloudSave();
};

const f = n => {
  n = Number(n) || 0;
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return '' + ~~n;
};
