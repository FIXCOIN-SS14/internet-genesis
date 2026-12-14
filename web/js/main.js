/* Запуск: игровой цикл */
/* ===== ЗАПУСК ===== */
let last = performance.now(), acc = 0;

function tick(t) {
  const dt = Math.min((t - last) / 1000, 1);
  last = t;
  if (!window.Shell || !Shell.gameActive) return;

  Z += (Zt - Z) * Math.min(1, dt * 10);
  if (panT) {
    const k = Math.min(1, dt * 8);
    pan.x += (panT.x - pan.x) * k;
    pan.y += (panT.y - pan.y) * k;
    if (Math.hypot(panT.x - pan.x, panT.y - pan.y) < .5) panT = null;
  }

  /* Пауза на время модального окна — чтобы не пропустить событие. */
  if (Shell._modal) { draw(); return; }

  S.users += rate * dt;
  S.rp += rpRate * dt;
  S.cr = Math.max(0, S.cr + (crRate - bill) * dt);
  S.year += dt / 20;
  S.pt += dt;
  S.stats.playtime = (S.stats.playtime || 0) + dt;
  S.stats.maxUsers = Math.max(S.stats.maxUsers || 0, S.users);
  S.stats.earned = (S.stats.earned || 0) + Math.max(0, crRate) * dt;

  if (window.Events) Events.update(dt);
  acc += dt;
  if (acc > .5) {
    acc = 0;
    wear();
    officeStep(.5);
    recalc();
    checkAch();
    if (window.Quests) Quests.update();
    renderWins();
    if (sig() != lastSig) palette();
    ui();
    if (window.Shell) Shell.refreshGameChrome();
  }

  setT('#users', f(S.users));
  const ur = $('#urate'); if (ur) ur.textContent = '+' + rate.toFixed(1) + '/с';
  setT('#cr', f(S.cr));
  const crr = $('#crr'); if (crr) crr.textContent = '+' + crRate.toFixed(1) + '/с';
  setT('#sp', '' + S.sp);
  setT('#yr', '' + ~~S.year);
  setT('#pw', ~~pwDem + '/' + ~~pwSup + ' кВт');
  const pwr = $('#pwr'); if (pwr) pwr.textContent = '−' + (bill * 60).toFixed(1) + ' ₽/мин';
  const pw = $('#pw'); if (pw) pw.style.color = blk ? 'var(--bad)' : '';
  setT('#rp', f(S.rp));
  const rrate = $('#rrate'); if (rrate) rrate.textContent = '+' + rpRate.toFixed(2) + '/с';
  draw();
}

function loop(t) {
  try { tick(t); } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

async function bootGame() {
  const mm = $('#msg');
  if (mm) mm.textContent = HINT;
  try {
    await Shell.boot();
    requestAnimationFrame(loop);
  } catch (e) {
    console.error('boot error', e);
    const bm = document.getElementById('bootMsg');
    if (bm) bm.textContent = 'Не удалось запустить игру: ' + e.message;
    const app = document.getElementById('app');
    if (app) app.hidden = false;
  }
}

setInterval(() => { if (window.Shell && Shell.gameActive) save(); }, 5000);
addEventListener('pagehide', () => { if (window.Shell && Shell.gameActive) save(); });
addEventListener('beforeunload', () => { if (window.Shell && Shell.gameActive) save(); });

bootGame();
