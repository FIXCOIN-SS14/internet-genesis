/* Права доступа: какие модули и технологии открыты.
   Наборы приходят из аккаунта, Steam DLC или режима разработчика. */
const IG = window.IG_PRODUCTS;

const ENT = {
  user: null,
  owned: new Set(),
  devAll: false,
  edition: 'yoomoney',
  paymentDemo: true,
  ownerBound: false,
  steam: { appId: '', demo: true, dlc: {} },
  offline: false,
  ready: false,
  version: 0
};

let techMemo = {};

function applyConfig(cfg) {
  if (!cfg) return;
  ENT.edition = cfg.edition === 'steam' ? 'steam' : 'yoomoney';
  ENT.paymentDemo = !!cfg.paymentDemo;
  ENT.ownerBound = !!cfg.ownerBound;
  ENT.steam = cfg.steam || ENT.steam;
  ENT.version++;
  techMemo = {};
}

function applyUser(user) {
  ENT.user = user || null;
  ENT.owned = new Set((user && user.products) || []);
  ENT.devAll = !!(user && user.devAll);
  ENT.version++;
  techMemo = {};
  refreshGates();
}

function applySession(data) {
  if (data && data.config) applyConfig(data.config);
  applyUser(data ? data.user : null);
}

function modAllowed(t) {
  return IG.moduleAllowed(t, ENT.owned, ENT.devAll);
}

function techAllowed(t) {
  return IG.techAllowed(t, ENT.owned, ENT.devAll);
}

function techVisibleInTree(t) {
  if (techMemo[t] !== undefined) return techMemo[t];
  const v = B.tech[t];
  if (!v) return (techMemo[t] = false);
  if (!IG.techVisible(t, ENT.owned, ENT.devAll)) return (techMemo[t] = false);
  if (v.r && !techVisibleInTree(v.r)) return (techMemo[t] = false);
  return (techMemo[t] = true);
}

function visibleTechs() {
  return Object.keys(B.tech).filter(techVisibleInTree);
}

function lockedTechCount() {
  return Object.keys(B.tech).length - visibleTechs().length;
}

function officeAllowed() {
  return ENT.owned.has('office') || ENT.devAll;
}

function productOfModule(t) {
  return IG.moduleProduct(t);
}

function productOfTech(t) {
  const mods = IG.TECH_MODULES[t];
  if (!mods) return null;
  for (const m of mods) if (!IG.isFreeModule(m)) return IG.moduleProduct(m);
  return null;
}

function productName(pid) {
  return (IG.PRODUCT_BY_ID[pid] && IG.PRODUCT_BY_ID[pid].name) || '';
}

function planLabel() {
  if (ENT.devAll) return 'Разработчик';
  const names = IG.PRODUCTS.filter(p => ENT.owned.has(p.id)).map(p => p.name);
  if (!names.length) return 'Базовый набор';
  return names.join(' · ');
}

function ownedCount() {
  return IG.PRODUCTS.filter(p => ENT.owned.has(p.id) || (p.id === 'office' && ENT.devAll)).length;
}

function refreshGates() {
  const off = document.getElementById('bOff');
  if (off) off.hidden = !officeAllowed();
  if (typeof wins !== 'undefined' && wins && wins.o && !officeAllowed() && typeof closeWin === 'function') closeWin('o');
  if (typeof pk !== 'undefined' && pk && pk.el && !pk.el.hidden && typeof pgrid === 'function') pgrid();
  if (typeof palette === 'function') palette();
  if (typeof renderWins === 'function') renderWins();
  if (typeof ui === 'function') ui();
  if (typeof recalc === 'function') recalc();
  if (typeof Shell !== 'undefined' && Shell.refreshAccountUI) Shell.refreshAccountUI();
}
