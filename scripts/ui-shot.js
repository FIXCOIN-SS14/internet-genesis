'use strict';
/* Смоук-тест интерфейса через установленный Chrome. Запуск: node scripts/ui-shot.js */
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.IG_URL || 'http://127.0.0.1:4173';
const OUT = path.join(__dirname, '..', 'shots');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const errors = [];
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,900']
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    page.on('console', m => {
      const t = m.type();
      if (t === 'error' || t === 'warning') errors.push('[console:' + t + '] ' + m.text());
    });
    page.on('pageerror', e => errors.push('[pageerror] ' + e.message));
    page.on('requestfailed', r => {
      if (!r.url().includes('favicon')) errors.push('[requestfailed] ' + r.url() + ' ' + (r.failure() && r.failure().errorText));
    });

    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('#app:not([hidden])', { timeout: 15000 });
    await new Promise(r => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(OUT, 'menu.png') });

    const menu = await page.evaluate(() => ({
      title: document.title,
      menuVisible: !document.getElementById('screen-menu').hidden,
      appVisible: !document.getElementById('app').hidden,
      bootGone: !document.getElementById('boot'),
      email: document.getElementById('menuEmail').textContent,
      edition: document.getElementById('editionBadge').textContent,
      accountButtons: document.querySelectorAll('#menuAccount [data-s]').length,
      news: document.getElementById('menuNews').innerText.slice(0, 120)
    }));

    await page.evaluate(() => document.querySelector('.news-panel [data-s="news"]').click());
    await page.waitForSelector('.modal', { timeout: 5000 });
    await new Promise(r => setTimeout(r, 350));
    const menuNewsModal = await page.evaluate(() => document.querySelector('.modal').innerText.slice(0, 120));
    await page.evaluate(() => Shell.closeModal());
    await page.evaluate(() => document.querySelector('.stats-panel [data-s="quests"]').click());
    await page.waitForSelector('.modal', { timeout: 5000 });
    await new Promise(r => setTimeout(r, 350));
    const menuQuestModal = await page.evaluate(() => ({ text: document.querySelector('.modal').innerText.slice(0, 120), quests: document.querySelectorAll('.modal .quest').length }));
    await page.evaluate(() => Shell.closeModal());
    await new Promise(r => setTimeout(r, 300));

    await page.click('#btnPlay');
    await new Promise(r => setTimeout(r, 800));
    await page.evaluate(() => { if (window.Shell && Shell._modal) Shell.closeModal(); });
    await new Promise(r => setTimeout(r, 500));
    await page.screenshot({ path: path.join(OUT, 'game.png') });
    const game = await page.evaluate(() => ({
      hero: (document.querySelector('.hero h1') || {}).innerText,
      heroSpan: (() => { const s = document.querySelector('.hero h1 span'); if (!s) return null; const r = s.getBoundingClientRect(); return { w: r.width, h: r.height, fill: getComputedStyle(s).webkitTextFillColor }; })(),
      gameVisible: !document.getElementById('screen-game').hidden,
      pills: document.querySelectorAll('#hud .pill').length,
      rail: document.querySelectorAll('.rail .ib').length,
      palette: document.querySelectorAll('#pal button').length,
      officeHidden: document.getElementById('bOff').hidden,
      ticker: document.getElementById('tickerText').textContent.slice(0, 80)
    }));

    await page.evaluate(() => Shell.openSettings('shop'));
    await page.waitForSelector('.shop-card', { timeout: 10000 });
    await new Promise(r => setTimeout(r, 500));
    await page.screenshot({ path: path.join(OUT, 'shop.png') });
    const shop = await page.evaluate(() => ({
      cards: document.querySelectorAll('.shop-card').length,
      names: [...document.querySelectorAll('.shop-card h4')].map(x => x.textContent),
      demo: !!document.querySelector('.shop-notice.demo'),
      buttons: [...document.querySelectorAll('.shop-card .buy')].map(x => x.textContent)
    }));

    await page.evaluate(() => AuthUI.open('register'));
    await page.waitForSelector('#authForm', { timeout: 5000 });
    await page.screenshot({ path: path.join(OUT, 'auth.png') });

    const email = 'ui-test-' + Date.now() + '@example.com';
    await page.type('#authEmail', email);
    await page.type('#authPass', 'testpass123');
    await page.type('#authPass2', 'testpass123');
    await page.click('#authSubmit');
    await new Promise(r => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(OUT, 'registered.png') });
    const auth = await page.evaluate(() => ({
      email: document.getElementById('menuEmail').textContent,
      user: window.Shell && document.getElementById('menuAccount').innerText.slice(0, 140),
      modal: !!document.querySelector('.modal')
    }));

    await page.evaluate(() => Shell.openSettings('dev'));
    await new Promise(r => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(OUT, 'dev.png') });
    const dev = await page.evaluate(() => ({
      text: (document.getElementById('devRoot') || {}).innerText ? document.getElementById('devRoot').innerText.slice(0, 220) : 'no dev root'
    }));

    await page.evaluate(() => Shell.openSettings('shop'));
    await page.waitForSelector('.shop-card .buy', { timeout: 10000 });
    await page.click('.shop-card .buy');
    await page.waitForSelector('[data-s="mock-pay"]', { timeout: 8000 });
    await page.click('[data-s="mock-pay"]');
    await new Promise(r => setTimeout(r, 1600));
    await page.screenshot({ path: path.join(OUT, 'purchased.png') });
    const purchase = await page.evaluate(() => ({
      owned: [...ENT.owned],
      toast: [...document.querySelectorAll('.toast')].map(x => x.innerText.slice(0, 80)),
      modal: !!document.querySelector('.modal')
    }));

    const report = { ok: errors.length === 0, menu, menuNewsModal, menuQuestModal, game, shop, auth, purchase, dev, errors };
    console.log(JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
    process.exitCode = errors.length ? 2 : 0;
  } catch (e) {
    console.error('UI TEST FAILED:', e && e.stack || e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
