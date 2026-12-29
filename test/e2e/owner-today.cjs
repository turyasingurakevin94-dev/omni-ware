#!/usr/bin/env node
'use strict';
/*
 * The new Owner app's Today end to end, on next/owner.html?demo, by real taps at 360 × 800, with zero console errors.
 * The runner and the guards are Sales' (runner.cjs, lib.cjs).
 *
 *   node tools/build-app.js owner && node test/e2e/owner-today.cjs [flow …]
 *
 * Flows (the sample day: docs/canvas/owner-agent/tools/day.py; the phones: Today.png):
 *   undo      19:05: Put back is one tap; the row is the bar with its seconds; Undo brings the row back, nothing is sent
 *   send      left alone it goes after 10 s: who heard and their words, then the row leaves and the next one comes
 *   offline   no signal: kept, "Not sent yet" with Undo, As of 18:40; Undo still takes it back
 *   refused   the server says no: "Not saved · still 20%", Try again asks again
 *   tiles     Money and Orders open their sheets, their figures add up, the cross goes back; Decided opens the Log
 *   stuck     09:40: the stuck order's Call is the phone's own, then "Called"; its stage is amber; Orders says so
 *   friday    08:02: Friday's cash, Call Esther, the month by seller
 *   rows      a row opens its decision (log/act); the count and Decided open the Log
 *   you       the face: name, shop, alerts; a tap outside, the cross and Back close it; Sign out
 *   unsent    signing out waits for what is kept, and sends what is still held
 *   empty     a new shop: no figure made up, nothing to look at
 */
const PUT = { sel: '.own-look:has-text("Markup · Cement 50 kg") .own-pill' };
const num = (s) => Number(String(s).replace(/[^\d−-]/g, '').replace('−', '-'));
const top = (k) => k.p.locator('.own-over').innerText();
const page = (k) => k.p.locator('.own-page').first().innerText();
const over = (k) => k.p.locator('.own-over').count();

async function undo(open) {
  const k = await open('&state=1905');
  k.check(/3,983,105\s*ahead/.test(await k.text()), 'ahead of the shared pace: 3,983,105', await k.text());
  await k.tap(PUT);
  const bar = await k.p.locator('.own-undoing').innerText();
  k.check(/25% again/.test(bar) && /Ruth hears in \d+ s/.test(bar), 'one tap: 25% again, Ruth has not heard yet', bar);
  k.check(await k.p.locator('.own-undoing').count() === 1, 'said once, not over the tab bar as well');
  await k.tap({ sel: '.own-undoing .own-pill' });
  k.check(await k.p.locator('.own-undoing').count() === 0 && /25%\s*20%/.test(await page(k)), 'Undo: the row is as it was');
  await k.p.waitForTimeout(10500);
  k.check(/7 stand out/.test(await k.text()) && !/again/.test(await page(k)), 'and nothing was sent');
}

async function send(open) {
  const k = await open('&state=1905');
  await k.tap(PUT);
  await k.wait('Markup · Cement 50 kg · 25% again', 13000);
  const row = await k.p.locator('.own-look .heard').innerText();
  k.check(/25% again/.test(row) && /Ruth/.test(row), 'after 10 s: who heard, and the words', row);
  await k.p.waitForTimeout(6500);
  const t = await k.text();
  k.check(/6 stand out/.test(t) && !/Cement 50 kg/.test(await page(k)), 'then the row leaves: 6 left', await page(k));
  k.check(await k.p.locator('.own-look').count() === 3, 'and the next one takes its place');
}

async function offline(open) {
  const k = await open('&state=1905&offline=1');
  k.check(/As of 18:40/.test(await page(k)) && /No signal/.test(await k.text()), 'No signal, As of 18:40');
  await k.tap(PUT);
  await k.wait('Not sent yet', 13000);
  const row = await k.p.locator('.own-look').first().innerText();
  k.check(/20%\s*25%/.test(row) && /Undo/.test(row), 'kept on this phone, with Undo', row);
  await k.tap({ sel: '.own-look .own-pill' });
  k.check(/Put back/.test(await k.p.locator('.own-look').first().innerText()), 'Undo takes it back, still with no signal');
}

async function refused(open) {
  const k = await open('&state=1905&refuse=1');
  await k.tap(PUT);
  await k.wait('Not saved', 13000);
  k.check(/Not saved · still 20%/.test(await page(k)), 'the price did not move, and it says so');
  await k.tap({ sel: '.own-look .own-pill:has-text("Try again")' }, 800);
  k.check(/Not saved/.test(await page(k)) && /7 stand out/.test(await k.text()), 'Try again asks again; still no');
}

async function tiles(open) {
  const k = await open('&state=1905');
  await k.tap({ sel: '.own-verdicts button:has-text("Money")' });
  const places = (await k.p.locator('.ow-u-today-places b').allInnerTexts()).map(num), hand = num(await k.p.locator('.own-over .own-big').innerText());
  k.check(hand === 12249000 && places.reduce((s, x) => s + x, 0) === hand, 'Cash, Mobile and Bank add up to what is in hand', `${places} = ${hand}`);
  const flow = (await k.p.locator('.ow-u-today-flows b').allInnerTexts()).map(num);
  k.check(flow.reduce((s, x) => s + x, 0) === hand, 'Started with, in, out and the gap come to it too', flow.join(' '));
  k.check(/Owed to us\s*5,196,750/.test(await top(k)) && /To pay\s*15,155,500/.test(await top(k)), 'owed to us, and to pay', await top(k));
  k.check(await k.p.locator('.ow-u-today-close a[href^="tel:"]').count() === 1, 'Call Esther about the 5,000');
  k.check(/^https:/.test(await k.p.locator('.ow-u-today-desk').getAttribute('href')), 'Reports on the desk opens the desk');
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(await over(k) === 0, 'the cross goes back to Today');
  await k.tap({ sel: '.own-verdicts button:has-text("Orders")' });
  k.check(await k.p.locator('.ow-u-today-order').count() === 6 && /6 open · none late/.test(await top(k)), 'the 6 open orders, none late', await top(k));
  k.check(await k.p.locator('.ow-u-today-done span').count() === 4, 'the 4 delivered today');
  await k.press('Escape');
  k.check(await over(k) === 0, 'Escape closes it too');
  await k.tap({ sel: '.own-verdicts button:has-text("Decided")' });
  k.check(await k.p.locator('.own-tabs [aria-current=page]').innerText() === 'Log', 'Decided opens the Log');
}

async function stuck(open) {
  const k = await open('&state=0940');
  k.check(/1 order · 1 decision/.test(await page(k)) && /Stuck · 40 min over/.test(await page(k)), 'one order stuck, one decision', await page(k));
  k.check(/Checking/.test(await k.p.locator('.ow-u-today-move .late').innerText()), 'its stage is amber');
  const call = k.p.locator('.own-stuck a');
  k.check(/^tel:\+?\d+$/.test(await call.getAttribute('href')) && /Call Denis/.test(await call.innerText()), 'Call Denis is the phone’s own call', await call.getAttribute('href'));
  await k.tap({ sel: '.own-stuck a' }, 200);
  k.check(/Calling/.test(await call.innerText()), 'Calling');
  await k.wait(/Called 09:4\d/);
  await k.tap({ sel: '.own-verdicts button:has-text("Orders")' });
  k.check(/1 stuck/.test(await top(k)) && /#0554/.test(await k.p.locator('.ow-u-today-order.late').innerText()), 'Orders marks the same one', await top(k));
}

async function friday(open) {
  const k = await open('&state=0802'), t = await page(k);
  k.check(/Friday’s cash\s*2,147,000/.test(t) && /Call Esther/.test(t), 'Friday is not closed: its cash, and Call Esther', t);
  k.check(/Sales · October/.test(t) && await k.p.locator('.ow-u-today-sellers > div').count() === 3, 'a quiet moment: the month by seller');
  await k.tap({ sel: '.own-verdicts button:has-text("Money")' });
  k.check(/Friday’s cash/.test(await top(k)), 'Money says the same');
}

async function rows(open) {
  const k = await open('&state=1905');
  await k.tap({ sel: '.own-look .open' });
  k.check(await over(k) === 1 && /Cement 50 kg/.test(await top(k)), 'a row opens its decision', await top(k).catch(() => 'nothing'));
  await k.press('Escape');
  await k.tap({ sel: '.own-sec button' });
  k.check(await k.p.locator('.own-tabs [aria-current=page]').innerText() === 'Log', 'the 7 opens the Log');
  await k.tap({ sel: '.own-tabs button:has-text("Today")' });
  const by = k.p.locator('.ow-u-today-by');
  k.check((await by.innerText()).replace(/\D+/g, ' ').trim().split(' ').reduce((s, x) => s + Number(x), 0) === 33, 'who decided adds up to 33', await by.innerText());
  await k.tap({ sel: '.ow-u-today-by' });
  k.check(await k.p.locator('.own-tabs [aria-current=page]').innerText() === 'Log', 'Decided opens the Log');
}

async function you(open) {
  const k = await open('&state=1905');
  await k.tap({ label: 'You' });
  k.check(/Joseph Mukasa\s*Owner · Mukasa Hardware/.test(await top(k)) && /Evening summary · 19:00\s*On/.test(await top(k)), 'the name, the shop, alerts on', await top(k));
  await k.p.touchscreen.tap(180, 200);
  await k.p.waitForTimeout(350);
  k.check(await over(k) === 0, 'a tap outside closes it');
  await k.tap({ label: 'You' });
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(await over(k) === 0, 'and the cross');
  await k.tap({ label: 'You' });
  await k.p.goBack(); await k.p.waitForTimeout(350);
  k.check(await over(k) === 0 && /Worth a look/.test(await k.text()), 'and the phone’s Back');
  await k.tap({ label: 'You' });
  await k.tap({ sel: '.ow-u-today-you .out' }, 800);
  k.check(!/61,563,750/.test(await k.text()) && await k.p.locator('input[type=password]').count() === 1, 'Sign out: the sign-in page, nothing of the shop left', await k.text());
}

async function unsent(open) {
  const k = await open('&state=1905&offline=1');
  await k.tap(PUT);
  await k.wait('Not sent yet', 13000);
  await k.tap({ label: 'You' });
  const out = k.p.locator('.ow-u-today-you .out');
  k.check(await out.isDisabled() && /Send 1 first/.test(await out.innerText()), 'kept with no signal: Send 1 first', await out.innerText());
  await k.tap({ sel: '.ow-u-today-you .own-band .own-pill' });
  k.check(await out.isEnabled() && /Sign out still works/.test(await top(k)), 'Undo here frees it', await top(k));
  const h = await open('&state=1905');
  await h.tap(PUT);
  await h.tap({ label: 'You' });
  k.check(await h.p.locator('.own-over .own-undoing').count() === 1 && await h.p.locator('.own-said').count() === 0, 'its Undo stands in the sheet, not over the button');
  await h.tap({ sel: '.ow-u-today-you .out' }, 1200);
  k.check(await h.p.locator('input[type=password]').count() === 1, 'still held: signing out sends it and goes', await h.text());
}

async function empty(open) {
  const k = await open('&state=empty'), t = await k.text();
  k.check(/No money/.test(t) && /No orders/.test(t) && /None/.test(t) && /All as usual/.test(t), 'a new shop says so', t);
  k.check(!/NaN|undefined|Infinity/.test(t), 'no figure made up');
  for (const w of ['Money', 'Orders']) {
    await k.tap({ sel: `.own-verdicts button:has-text("${w}")` });
    k.check(!/NaN|undefined|Infinity/.test(await top(k)), `${w}: nor there`, await top(k));
    await k.tap({ sel: '.own-over [aria-label=Close]' });
  }
}

const FLOWS = { undo, send, offline, refused, tiles, stuck, friday, rows, you, unsent, empty };

module.exports = { FLOWS };
if (require.main === module) require('./runner.cjs').main({ app: 'owner', flows: FLOWS });
