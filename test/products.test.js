'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('../web/js/products');

test('products and groups are coherent', () => {
  assert.equal(p.PRODUCTS.length, 4);
  assert.deepEqual(p.PRODUCTS.map(x => x.id).sort(), ['automation', 'network', 'office', 'power']);
  for (const prod of p.PRODUCTS) {
    assert.ok(prod.priceRub > 0);
    assert.ok(prod.name && prod.tagline);
    for (const m of prod.modules) {
      assert.equal(p.PRODUCT_BY_MODULE[m], prod.id);
      assert.equal(p.isFreeModule(m), false);
    }
    for (const t of prod.techs) assert.equal(p.PRODUCT_BY_TECH[t], prod.id);
  }
  for (const g of p.GROUPS) {
    if (g.product) assert.ok(p.PRODUCT_BY_ID[g.product]);
  }
});

test('free base modules', () => {
  for (const m of ['internet', 'cable', 'server', 'gen']) {
    assert.equal(p.isFreeModule(m), true);
    assert.equal(p.moduleAllowed(m, new Set(), false), true);
  }
  assert.equal(p.moduleAllowed('router', new Set(), false), false);
});

test('bundle access and dev override', () => {
  const owned = new Set(['network']);
  assert.equal(p.moduleAllowed('router', owned, false), true);
  assert.equal(p.moduleAllowed('fiber', owned, false), true);
  assert.equal(p.moduleAllowed('firewall', owned, false), false);
  assert.equal(p.moduleAllowed('firewall', new Set(), true), true);
  assert.equal(p.techAllowed('wifi', owned, false), true);
  assert.equal(p.techAllowed('fw', owned, false), false);
  assert.equal(p.techAllowed('cpu1', new Set(), false), true);
  assert.equal(p.techAllowed('cpu1', owned, false), true);
  assert.equal(p.techAllowed('cloud', owned, false), true);
  assert.equal(p.techAllowed('cloud', new Set(), false), false);
});

test('office is a separate product', () => {
  const office = p.PRODUCT_BY_ID.office;
  assert.ok(office.office);
  assert.equal(office.modules.length, 0);
  assert.equal(p.PRODUCT_BY_MODULE.office, undefined);
});

test('ownedSet applies devAll', () => {
  const s = p.ownedSet({ products: ['power'], devAll: true });
  assert.equal(s.size, 4);
  assert.equal(p.ownedSet({ products: ['power'] }).has('network'), false);
});
