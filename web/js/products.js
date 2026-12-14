/* Общие данные магазина: наборы модулей, группы, цены и правила доступа.
   Используется и сервером (require), и браузером (window.IG_PRODUCTS). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IG_PRODUCTS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Бесплатная база: без этих узлов игра не запускается. */
  const FREE_MODULES = ['internet', 'cable', 'server', 'gen'];

  /* Понятные группы модулей. Каждая группа относится к одному набору. */
  const GROUPS = [
    { id: 'connect', name: 'Связь', icon: '⌁', product: 'network', modules: ['cable', 'fiber', 'router', 'hub', 'switch', 'sat'] },
    { id: 'cloud', name: 'Серверы и облако', icon: '☁', product: 'network', modules: ['server', 'cdn', 'balancer', 'cloud'] },
    { id: 'power', name: 'Энергия', icon: '⚡', product: 'power', modules: ['gen', 'wind', 'solar', 'nuke', 'ups'] },
    { id: 'security', name: 'Защита', icon: '⛨', product: 'power', modules: ['firewall', 'scanner', 'verifier'] },
    { id: 'boost', name: 'Усилители', icon: '⬆', product: 'power', modules: ['enhancer'] },
    { id: 'science', name: 'Исследования', icon: '⚛', product: 'automation', modules: ['research', 'cpucell'] },
    { id: 'automation', name: 'Автоматизация', icon: '⟳', product: 'automation', modules: ['auto', 'miner'] },
    { id: 'office', name: 'Офис', icon: '▤', product: 'office', modules: [] },
    { id: 'free', name: 'Бесплатная база', icon: '◎', product: null, modules: ['internet', 'cable', 'server', 'gen'] }
  ];

  /* Технологии, которые открывают модули. Остальные технологии (комплектующие,
     контент) входят в бесплатную базу. */
  const TECH_MODULES = {
    fiber: ['fiber'], wifi: ['router'], net2: ['hub'], sw90: ['switch'],
    cdn: ['cdn'], cloud: ['cloud'], orbit: ['sat'], f5: ['balancer'],
    wind: ['wind'], solar: ['solar'], nuke: ['nuke'], ups: ['ups'], fw: ['firewall'],
    sec: ['scanner', 'verifier'], enh: ['enhancer'],
    lab: ['research'], btc: ['miner'], gen: ['gen']
  };

  const PRODUCTS = [
    {
      id: 'network',
      name: 'Сеть и облако',
      short: 'Связь, Wi-Fi, спутники, CDN и облако',
      tagline: 'Весь интернет — от кабеля до орбиты',
      priceRub: 199,
      oldPriceRub: 299,
      color: '#38bdf8',
      color2: '#6366f1',
      icon: '⌁',
      badge: 'Хит',
      modules: ['fiber', 'router', 'hub', 'switch', 'sat', 'cdn', 'balancer', 'cloud'],
      techs: ['fiber', 'wifi', 'net2', 'sw90', 'cdn', 'cloud', 'orbit', 'f5'],
      features: [
        'Оптоволокно и спутниковая связь',
        'Роутеры с Wi-Fi-зоной и маршрутизаторы',
        'CDN, балансировщик и облачная платформа',
        '8 модулей и 8 технологий'
      ],
      dlcEnv: 'IG_DLC_NETWORK'
    },
    {
      id: 'power',
      name: 'Энергия и защита',
      short: 'Ветряки, реактор, ИБП, брандмауэр',
      tagline: 'Держи сеть включённой и защищённой',
      priceRub: 249,
      oldPriceRub: 349,
      color: '#fbbf24',
      color2: '#f97316',
      icon: '⚡',
      badge: '',
      modules: ['wind', 'solar', 'nuke', 'ups', 'firewall', 'scanner', 'verifier', 'enhancer'],
      techs: ['wind', 'solar', 'nuke', 'ups', 'fw', 'sec', 'enh'],
      features: [
        'Ветряки, солнечные панели и реактор',
        'ИБП и брандмауэр — меньше сбоев',
        'Сканер, верификатор и улучшитель контента',
        '8 модулей и 7 технологий'
      ],
      dlcEnv: 'IG_DLC_POWER'
    },
    {
      id: 'automation',
      name: 'Наука и автоматизация',
      short: 'Лаборатории, авто-сборщик, GPU-майнер',
      tagline: 'Пусть сеть растёт без тебя',
      priceRub: 299,
      oldPriceRub: 399,
      color: '#a78bfa',
      color2: '#ec4899',
      icon: '⚛',
      badge: 'Новое',
      modules: ['auto', 'cpucell', 'research', 'miner'],
      techs: ['lab', 'btc'],
      features: [
        'Исследовательский узел и процессорные ячейки',
        'Авто-сборщик пользователей',
        'GPU-майнер и очки исследований',
        '4 модуля и 2 технологии'
      ],
      dlcEnv: 'IG_DLC_AUTOMATION'
    },
    {
      id: 'office',
      name: 'Офис и команда',
      short: 'Найм, ПК, автопочинка сбоев',
      tagline: 'Люди чинят сеть, пока ты строишь',
      priceRub: 149,
      oldPriceRub: 199,
      color: '#34d399',
      color2: '#0ea5e9',
      icon: '▤',
      badge: 'Мод',
      office: true,
      modules: [],
      techs: [],
      features: [
        'Найм работников с разными навыками',
        'ПК и расширение офиса',
        'Автоматическая починка сломанных узлов',
        'Зарплаты, увольнения и управление командой'
      ],
      dlcEnv: 'IG_DLC_OFFICE'
    }
  ];

  const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  const PRODUCT_BY_MODULE = {};
  for (const p of PRODUCTS) for (const m of p.modules) PRODUCT_BY_MODULE[m] = p.id;
  const PRODUCT_BY_TECH = {};
  for (const [t, mods] of Object.entries(TECH_MODULES)) {
    const p = PRODUCT_BY_MODULE[mods[0]];
    if (p) PRODUCT_BY_TECH[t] = p;
  }

  function moduleProduct(type) { return PRODUCT_BY_MODULE[type] || null; }
  function techProduct(tech) { return PRODUCT_BY_TECH[tech] || null; }
  function isFreeModule(type) { return FREE_MODULES.includes(type); }

  function ownedSet(user) {
    const set = new Set((user && user.products) || []);
    if (user && user.devAll) for (const p of PRODUCTS) set.add(p.id);
    return set;
  }

  function moduleAllowed(type, owned, devAll) {
    if (FREE_MODULES.includes(type)) return true;
    if (devAll) return true;
    const pid = PRODUCT_BY_MODULE[type];
    return !!pid && !!owned && owned.has(pid);
  }

  function techAllowed(tech, owned, devAll) {
    const mods = TECH_MODULES[tech];
    if (!mods) return true;               // комплектующие и контент — бесплатно
    return mods.some(m => moduleAllowed(m, owned, devAll));
  }

  function techVisible(tech, owned, devAll) {
    return techAllowed(tech, owned, devAll);
  }

  function groupForModule(type) {
    return GROUPS.find(g => g.modules.includes(type)) || null;
  }

  function modulesForProduct(pid) {
    const p = PRODUCT_BY_ID[pid];
    return p ? p.modules.slice() : [];
  }

  function formatRub(n) {
    return new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  }

  return {
    FREE_MODULES, GROUPS, TECH_MODULES, PRODUCTS, PRODUCT_BY_ID,
    PRODUCT_BY_MODULE, PRODUCT_BY_TECH,
    moduleProduct, techProduct, isFreeModule, ownedSet,
    moduleAllowed, techAllowed, techVisible, groupForModule,
    modulesForProduct, formatRub
  };
});
