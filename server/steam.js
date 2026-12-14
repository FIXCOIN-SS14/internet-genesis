'use strict';
/* Steam-версия: покупки — это отдельные DLC (платные моды).
   Реальную принадлежность DLC определяет Steamworks в Electron-оболочке
   и передаёт список через IG_STEAM_OWNED или data/steam-owned.json.
   В демо-режиме владелец может выдать DLC вручную для проверки. */
const fs = require('fs');
const path = require('path');
const { PRODUCTS, PRODUCT_BY_ID } = require('../web/js/products');

const VALID = new Set(PRODUCTS.map(p => p.id));

function readOwnedFile(dataDir) {
  try {
    const f = path.join(dataDir, 'steam-owned.json');
    if (!fs.existsSync(f)) return [];
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const arr = Array.isArray(j) ? j : (Array.isArray(j.owned) ? j.owned : []);
    return arr.filter(x => VALID.has(x));
  } catch (_) {
    return [];
  }
}

function ownedProducts(config, user, dataDir) {
  if (config.edition !== 'steam') return [];
  const set = new Set();
  for (const x of (config.steam.owned || [])) if (VALID.has(x)) set.add(x);
  for (const x of readOwnedFile(dataDir)) set.add(x);
  if (user && Array.isArray(user.steamProducts)) for (const x of user.steamProducts) if (VALID.has(x)) set.add(x);
  return [...set];
}

function dlcId(config, productId) {
  return (config.steam.dlc && config.steam.dlc[productId]) || '';
}

function storeUrl(config, productId) {
  const appId = config.steam.appId;
  const dlc = dlcId(config, productId);
  const id = dlc || appId;
  return id ? 'https://store.steampowered.com/app/' + encodeURIComponent(id) : '';
}

function productInfo(config, user, dataDir) {
  const owned = new Set(ownedProducts(config, user, dataDir));
  return PRODUCTS.map(p => ({
    id: p.id,
    name: p.name,
    owned: owned.has(p.id),
    dlcId: dlcId(config, p.id),
    storeUrl: storeUrl(config, p.id),
    demo: !!config.steam.demo
  }));
}

function grantDemo(store, user, productId, on = true) {
  if (!PRODUCT_BY_ID[productId]) return { ok: false, why: 'unknown_product' };
  if (!user) return { ok: false, why: 'no_user' };
  user.steamProducts = Array.isArray(user.steamProducts) ? user.steamProducts : [];
  const has = user.steamProducts.includes(productId);
  if (on && !has) user.steamProducts.push(productId);
  if (!on && has) user.steamProducts = user.steamProducts.filter(x => x !== productId);
  store.save();
  return { ok: true, owned: user.steamProducts.slice() };
}

module.exports = { ownedProducts, dlcId, storeUrl, productInfo, grantDemo, readOwnedFile };
