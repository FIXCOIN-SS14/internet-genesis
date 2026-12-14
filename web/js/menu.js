/* Достижения, магазин за искры и флаг режима разработчика. */
const ACH = [
  ['a1', 'Первое подключение', 'подключи сервер к Интернету', () => [...online].some(i => S.mods[i] && S.mods[i].srv)],
  ['a2', 'Сеть растёт', '100 пользователей', () => S.users >= 100],
  ['a3', 'Тысяча', '1 000 пользователей', () => S.users >= 1000],
  ['a4', 'Первый сервер', 'построй сервер', () => Object.values(S.mods).some(m => m.srv)],
  ['a5', 'Открыто для всех', 'создай контент', () => Object.values(S.mods).some(m => m.srv && m.srv.cont.length)],
  ['a6', 'Учёный', 'изучи 3 технологии', () => Object.keys(S.tech).length >= 3],
  ['a7', 'Модернизация', 'улучши узел', () => Object.values(S.mods).some(m => lvl(m) > 1)],
  ['a8', 'Быстрое хранилище', 'поставь SSD в сервер', () => Object.values(S.mods).some(m => m.srv && m.srv.slots.some(c => c && c.t == 'ssd'))],
  ['a9', 'Меценат', 'открой любой набор', () => typeof ENT !== 'undefined' && ownedCount() >= 1, 10],
  ['a10', 'Коллекционер', 'открой все наборы', () => typeof ENT !== 'undefined' && ownedCount() >= 4, 25],
  ['a11', 'Начальник', 'открой офис', () => typeof officeAllowed === 'function' && officeAllowed(), 10],
  ['a12', 'Десять тысяч', '10 000 пользователей', () => S.users >= 1e4],
  ['a13', 'Сто тысяч', '100 000 пользователей', () => S.users >= 1e5],
  ['a14', 'Миллион', '1 000 000 пользователей', () => S.users >= 1e6],
  ['a15', 'Технократ', 'изучи 10 технологий', () => Object.keys(S.tech).length >= 10],
  ['a16', 'Новая эра', 'начни вторую эру', () => S.era >= 2, 15],
  ['a17', 'Свидетель истории', 'переживи событие', () => (S.stats.events || 0) >= 1],
  ['a18', 'Команда', 'найми работника', () => S.work.length >= 1],
  ['a19', 'Энергонезависимость', 'построй выработку', () => Object.values(S.mods).some(m => B.mods[m.t].g)],
  ['a20', 'В облаках', 'построй облако', () => Object.values(S.mods).some(m => m.t == 'cloud')]
];

const SHOP = [
  ['Ускорение сети', '×2 пользователей на 2 минуты', 6, () => S.boost = Date.now() + 12e4],
  ['Грант', '+80 очков исследований', 4, () => S.rp += 80],
  ['Инвестиция', '+250 кредитов', 3, () => S.cr += 250],
  ['Ремонт', 'починить все сломанные узлы', 5, () => { for (const m of Object.values(S.mods)) m.broken = false; }],
  ['Событие', 'запустить случайное событие', 4, () => { if (typeof Events !== 'undefined') Events.triggerRandom(); }]
];

let devOn = false;
let devUntil = 0;

function setDev(on, until) {
  devOn = !!on;
  devUntil = until || 0;
  if (!devOn) devUntil = 0;
}

function checkAch() {
  for (const a of ACH) {
    if (S.ach[a[0]]) continue;
    let ok = false;
    try { ok = !!a[3](); } catch (_) { ok = false; }
    if (ok) {
      S.ach[a[0]] = 1;
      const reward = a[4] || 5;
      S.sp += reward;
      if (window.Toast) Toast.show('Достижение: ' + a[1], 'ach', '+' + reward + ' ✦', '✦');
      if (window.Sound) Sound.play('ach');
      if (window.Shell && Shell.celebrate) Shell.celebrate(18);
    }
  }
}

function achCount() {
  return ACH.filter(a => S.ach[a[0]]).length;
}
