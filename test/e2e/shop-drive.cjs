'use strict';
/*
 * Ruth's hands on the test shop (test/manager-testshop.test.js): a phone signed in through
 * tools/test-shop/open.cjs at 360 px, and the ways a Manager answers from Today:
 *   pill(k, row)        the row's navy pill (one tap), the 10 s Undo left to run out
 *   openRow(k, row)     the row's Open: the Decide sheet on that decision
 *   slide(k)            the dock's red knob dragged across with the mouse (no keyboard)
 *   dockTap(k)          the dock's white answer
 *   pick(k, sel, words) a chip in the sheet (a radio), tapped only when it is not picked already
 *   closeSheet(k)       the sheet's ×
 * A row is found by words it carries ("#0580", "Aisle B"). Each tap or drag of pill, openRow, pick, slide and
 * dockTap adds 1 to k.taps (a drag to k.slides too): the taps per decision against day.md "From the app".
 */
const { open } = require('../../tools/test-shop/open.cjs');

const UNDO_MS = 10000;
const SENT_MS = UNDO_MS + 2500;

async function phone(o = {}) {
  const s = await open({ wait: 3500, ...o });
  return { ...s, p: s.page, taps: 0, slides: 0 };
}

const rowOf = (k, words) => k.p.locator('.mg-today-rowwrap', { hasText: words }).first();

/** Today folds what can wait and shows five stopped orders (28 Dec 2026): both lists opened, once per open. Not counted in k.taps: one tap opens all of them. */
async function openLists(k) {
  for (const sel of ['.mg-today-more[aria-expanded="false"]', '.mg-today-fold[aria-expanded="false"]']) {
    const x = k.p.locator(sel);
    if (await x.count()) { await x.first().click(); await k.p.waitForTimeout(150); }
  }
}

async function waitRow(k, words, ms = 8000) {
  await k.p.locator('.mg-today-row, .mg-today-empty').first().waitFor({ state: 'visible', timeout: ms }).catch(() => {});
  await openLists(k);
  await rowOf(k, words).waitFor({ state: 'visible', timeout: ms });
  return rowOf(k, words);
}

/** The pill's words (its aria-label: "Approved · 13,000. Grace sees it"). */
async function pillSays(k, words) {
  return (await (await waitRow(k, words)).locator('.mg-today-pill').getAttribute('aria-label')) || '';
}

async function pill(k, words) {
  const row = await waitRow(k, words);
  const said = await row.locator('.mg-today-pill').getAttribute('aria-label');
  await row.locator('.mg-today-pill').click();
  k.taps++;
  await k.p.waitForTimeout(600);
  return said || '';
}

/** Opens the row's decision: its body (a pill row's pill would answer it). */
async function openRow(k, words) {
  const row = await waitRow(k, words);
  await row.locator('.mg-today-rb').click();
  k.taps++;
  await k.p.locator('.mg-d[role=dialog]').first().waitFor({ timeout: 6000 });
  await k.p.waitForTimeout(500);
}

/** The Decide sheet's name ("Damaged · 2 items, 1 of 9"). */
const sheetName = (k) => k.p.locator('.mg-d[role=dialog]').first().getAttribute('aria-label').catch(() => '');

async function slide(k, sel = '.mg-dock .ow-knob') {
  const knob = k.p.locator(sel).first();
  await knob.waitFor({ state: 'visible', timeout: 6000 });
  const said = (await knob.getAttribute('aria-label')) || '';
  const b = await knob.boundingBox(), track = await knob.locator('xpath=..').boundingBox();
  const y = b.y + b.height / 2;
  await k.p.mouse.move(b.x + b.width / 2, y);
  await k.p.mouse.down();
  for (let i = 1; i <= 14; i++) await k.p.mouse.move(b.x + b.width / 2 + ((track.x + track.width - b.x) * i) / 14, y, { steps: 2 });
  await k.p.mouse.up();
  k.taps++; k.slides++;
  await k.p.waitForTimeout(1500);
  return said;
}

async function dockTap(k, sel = '.mg-dock .mg-ans') {
  await k.p.waitForFunction(() => !document.querySelector('.mg-dock[aria-busy=true]'), null, { timeout: 4000 }).catch(() => undefined);
  const el = k.p.locator(sel).first();
  const said = (await el.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  await el.click();
  k.taps++;
  await k.p.waitForTimeout(600);
  return said;
}

/** A chip in the sheet ("Goodwill", "Refund"): a tap only when it is not the one picked already (a default costs no tap). */
async function pick(k, sel, words) {
  const el = k.p.locator(sel, { hasText: words }).first();
  await el.waitFor({ state: 'visible', timeout: 6000 });
  if ((await el.getAttribute('aria-checked')) === 'true') return;
  await el.click();
  k.taps++;
  await k.p.waitForTimeout(400);
}

async function closeSheet(k) {
  const x = k.p.locator('.mg-d-x');
  if (await x.count()) await x.first().click().catch(() => undefined);
  const back = k.p.locator('.mg-done-back');
  if (await back.count()) await back.first().click().catch(() => undefined);
  await k.p.waitForTimeout(500);
}

/** Every word on the page (sheets and bars too). */
const all = (k) => k.p.evaluate(() => document.body.innerText);

module.exports = { UNDO_MS, SENT_MS, phone, rowOf, openLists, waitRow, pillSays, pill, openRow, sheetName, slide, dockTap, pick, closeSheet, all };
