'use strict';
/* Electron-оболочка: локальный сервер + окно приложения. */
const { app, BrowserWindow, shell, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { createApp } = require('../server/index');
const pkg = require('../package.json');

const EDITION = (process.env.IG_EDITION === 'steam' || pkg.edition === 'steam') ? 'steam' : 'yoomoney';
const SMOKE = process.argv.includes('--smoke-test');
let win = null;
let ig = null;
let appUrl = '';
let steamClient = null;
let steamOk = false;
let steamOwnedCache = [];

function dataDir() {
  return path.join(app.getPath('userData'), 'data');
}

function dlcMap() {
  const d = (pkg.steam && pkg.steam.dlc) || {};
  return {
    network: process.env.IG_DLC_NETWORK || d.network || '',
    power: process.env.IG_DLC_POWER || d.power || '',
    automation: process.env.IG_DLC_AUTOMATION || d.automation || '',
    office: process.env.IG_DLC_OFFICE || d.office || ''
  };
}

function readDlcOwnership(client) {
  const dlc = dlcMap();
  const owned = [];
  for (const [product, id] of Object.entries(dlc)) {
    if (!id) continue;
    const apps = (client && client.apps) || {};
    let has = false;
    try {
      if (typeof apps.isDlcInstalled === 'function') has = !!apps.isDlcInstalled(Number(id));
      else if (typeof apps.isSubscribedApp === 'function') has = !!apps.isSubscribedApp(Number(id));
    } catch (e) {
      console.warn('[steam] проверка DLC', id, e.message);
    }
    if (has) owned.push(product);
  }
  return owned;
}

function steamInit() {
  if (EDITION !== 'steam') return { owned: [], ok: false };
  const appId = Number(process.env.STEAM_APPID || (pkg.steam && pkg.steam.appId) || 0);
  if (!appId) {
    console.warn('[steam] STEAM_APPID не задан, Steam-демо');
    return { owned: [], ok: false };
  }
  try {
    const sw = require('steamworks.js');
    steamClient = sw.init(appId);
    steamOk = true;
    steamOwnedCache = readDlcOwnership(steamClient);
    return { owned: steamOwnedCache.slice(), ok: true, client: steamClient };
  } catch (e) {
    console.warn('[steam] Steamworks недоступен:', e.message);
    steamClient = null;
    steamOk = false;
    return { owned: [], ok: false };
  }
}

function refreshSteamDlc() {
  if (!steamClient) return { owned: steamOwnedCache.slice(), ok: false };
  steamOwnedCache = readDlcOwnership(steamClient);
  writeSteamOwned(dataDir(), steamOwnedCache);
  process.env.IG_STEAM_OWNED = steamOwnedCache.join(',');
  return { owned: steamOwnedCache.slice(), ok: steamOk };
}

function writeSteamOwned(dir, owned) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'steam-owned.json'), JSON.stringify({ owned, at: Date.now() }, null, 2));
  } catch (e) {
    console.warn('[steam] не удалось записать steam-owned.json:', e.message);
  }
}

async function startServer() {
  const dir = dataDir();
  const st = steamInit();
  writeSteamOwned(dir, st.owned);
  if (st.owned.length) process.env.IG_STEAM_OWNED = st.owned.join(',');
  ig = createApp({ dataDir: dir, edition: EDITION });
  const r = await ig.listen(0, '127.0.0.1');
  appUrl = `http://127.0.0.1:${r.port}`;
  return { owned: st.owned, steamOk: st.ok };
}

function smokeOut(obj) {
  const file = process.env.IG_SMOKE_OUT || path.join(app.getPath('temp'), 'internet-genesis-smoke.json');
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(obj, null, 2));
    console.log('[smoke] result -> ' + file);
  } catch (e) {
    console.error('[smoke] write failed', e.message);
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#070b14',
    show: false,
    autoHideMenuBar: true,
    title: 'Internet Genesis',
    icon: path.join(app.getAppPath(), 'web', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!appUrl || !url.startsWith(appUrl)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  if (SMOKE) {
    win.webContents.on('did-finish-load', async () => {
      try {
        await new Promise(r => setTimeout(r, 1800));
        const info = await win.webContents.executeJavaScript(`(async () => {
          let cfg = null, shop = null;
          try { cfg = await (await fetch('/api/config')).json(); } catch (_) {}
          try { shop = await (await fetch('/api/shop')).json(); } catch (_) {}
          return {
            title: document.title,
            hasApp: !!document.querySelector('#app'),
            hasMenu: !!document.querySelector('#screen-menu'),
            apiConfig: !!cfg,
            apiEdition: cfg && cfg.config ? cfg.config.edition : '',
            shopProducts: shop && Array.isArray(shop.products) ? shop.products.length : 0,
            text: (document.body.innerText || '').slice(0, 300)
          };
        })()`);
        info.ok = !!info.hasApp && !!info.hasMenu;
        info.edition = EDITION;
        info.version = pkg.version;
        info.appPath = app.getAppPath();
        info.url = appUrl;
        console.log('[smoke] ' + JSON.stringify(info));
        smokeOut(info);
        if (!info.hasApp) {
          console.error('[smoke] #app не найден');
          app.exit(1);
          return;
        }
        app.exit(0);
      } catch (e) {
        console.error('[smoke] ошибка:', e.message);
        smokeOut({ ok: false, error: e.message, edition: EDITION, version: pkg.version });
        app.exit(1);
      }
    });
    win.webContents.on('did-fail-load', (_e, code, desc) => {
      console.error('[smoke] did-fail-load', code, desc);
      smokeOut({ ok: false, error: 'did-fail-load ' + code + ' ' + desc, edition: EDITION, version: pkg.version });
      app.exit(1);
    });
  }

  win.loadURL(appUrl);
  win.on('closed', () => { win = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    try {
      const st = await startServer();
      ipcMain.handle('ig:info', () => ({
        desktop: true, edition: EDITION, version: pkg.version, steam: st
      }));
      ipcMain.handle('ig:steam-refresh', () => refreshSteamDlc());
      ipcMain.handle('ig:open-external', (_e, url) => {
        if (/^https?:\/\//i.test(String(url || ''))) shell.openExternal(String(url));
        return true;
      });
      createWindow();
    } catch (e) {
      console.error(e);
      dialog.showErrorBox('Internet Genesis', 'Не удалось запустить локальный сервер.\n' + e.message);
      app.exit(1);
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && appUrl) createWindow();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    if (ig) {
      try { ig.close(); } catch (_) {}
    }
  });
}
