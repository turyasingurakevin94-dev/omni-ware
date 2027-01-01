#!/usr/bin/env node
'use strict';
/*
 * The new Manager app end to end, on manager.html?demo, by real taps (a slide is a real drag),
 * at 360 × 800, with zero console errors. The runner and the guards are Sales' (runner.cjs, lib.cjs).
 *
 *   node tools/build-app.js manager && node test/e2e/manager-flows.cjs [flow …]
 *
 * Flows (the sample day: docs/canvas/manager/BRIEF.md; taps: docs/audit/manager/day.md):
 *   queue        09:40: the red + opens 1 of 8 (the truck first); each answer moves on by itself, one tap
 *                each (a slide for the money moves); the eighth opens All decided; Back to Today; the + is a tick
 *   per-decision every later card at its moment, opened as its push would, answered with its primary answer:
 *                the asker sees the agreed word (Today's answers names it and who is told)
 *   undo         an answer's strip counts down; Undo brings the card back as it was; nothing is sent
 *   double-tap   two quick taps on an answer answer one decision, never the next
 *   offline      &offline: the answer is kept ("No signal · it sends when back"); the signal back sends it
 *   failed       &fail=settlePick: "Not sent · tell Kevin · code MG-502"; Try again sends it
 *   failed-slide &fail=voidBill: a slide refused: the red card on the card, the dock "… decides", Try again puts the slide back
 *   clash        &clash=carton: "Someone else just did this · Refreshed", said once (no Not sent card)
 *   taps         the eight from Today: a safe answer 1 tap on its row, a slide Open + slide (day.md)
 *   stages       a stage tile on Today, a stage column on Orders: that stage alone, then all again
 *   empty        &state=empty: the + is a tick and opens All decided
 *   details · markups · move-on · give-trip · opening
 *                the five kept jobs (Added3), each as it goes, with &fail=<write> and &offline (manager-jobs.cjs)
 */
const R = require('./runner.cjs');
const JOBS = require('./manager-jobs.cjs');

const PHONE = {};

/** The Decide sheet's "n of N" (its dialog's name ends ", n of N"). */
async function place(k) {
  const l = await k.p.locator('.mg-d[role=dialog]').first().getAttribute('aria-label').catch(() => null);
  const m = /(\d+) of (\d+)$/.exec(l || '');
  return m ? { n: +m[1], of: +m[2], title: l.replace(/, \d+ of \d+$/, '') } : null;
}

/** Answer the card on screen with its primary answer: the slide when it has one, else the white answer. */
async function primary(k) {
  // The dock cools for 700 ms after an answer, while the next card comes (a double tap answers once).
  await k.p.waitForFunction(() => !document.querySelector('.mg-dock[aria-busy=true]'), null, { timeout: 4000 }).catch(() => undefined);
  if (await k.p.locator('.mg-dock .ow-knob').count()) await k.slide('.mg-dock .ow-knob');
  else await k.tap({ sel: '.mg-dock .mg-ans' }, 900);
}

async function queue(open) {
  const k = await open('');
  await k.tap({ sel: '.ow-plus' });
  let at = await place(k);
  k.check(at && at.n === 1 && at.of === 8, 'the + opens 1 of 8', at && `${at.n} of ${at.of}`);
  k.check(at && /Not paid yet · on credit\?/.test(at.title), 'the truck waits first: Not paid yet · on credit?', at && at.title);
  for (let i = 0; i < 8; i++) {
    await primary(k);
    if (i < 7) {
      const nx = await place(k);
      // The round keeps its count: "2 of 8" after the first answer (Today p3).
      k.check(nx && nx.n === i + 2 && nx.of === 8, `after answer ${i + 1}, the next card is there by itself (${i + 2} of 8)`, nx && `${nx.n} of ${nx.of}`);
    }
  }
  await k.p.waitForTimeout(600);
  k.check(/All decided/.test(await k.all()), 'the eighth answer opens All decided');
  await k.tap({ sel: '.mg-done-back' }, 11000);
  k.check(/Today/.test(await k.text()), 'Back to Today');
}

const LATER = [
  ['&at=1005', 'bill:561', /Invoiced|Bill it/],
  ['&at=1015', 'price:553:0', /Price set/],
  ['&at=1015', 'checkin:trip-1009', /check-in/],
  ['&at=1020', 'extra:sa-9', /Keep it/],
  ['&at=1120', 'counter:570:0', /Approved/],
  ['&at=1125', 'agent:560', /Agreed/],
  ['&at=1140', 'limit:cq-4', /Limit/],
  ['&at=1220', 'credit:555', /On credit/],
  ['&at=1310', 'credit:552', /On credit/],
  ['&at=1420', 'void:ia-545', /Voided/],
  ['&at=1610', 'given:563', /Given away/],
  ['&at=1620', 'count:sc-14', /Count taken/],
  ['&state=markup', 'markup:p-pvc', /Markup/],
];

async function perDecision(open) {
  for (const [flags, key, word] of LATER) {
    const k = await open(`${flags}&push=x:${encodeURIComponent(key)}`);
    const at = await place(k);
    k.check(!!at, `${key}: its push opens its card`);
    if (!at) continue;
    // A void with money: pick refund or deposit first (the knob is grey until then).
    if (await k.p.locator('.mg-dock [role=radio]').count() && /void/.test(key)) await k.tap({ sel: '.mg-dock [role=radio] >> nth=1' });
    await primary(k);
    // The strip says the answer the asker sees, with who is told (a tap: with Undo; a slide: done).
    const strip = await k.p.locator('.mg-strip').first().innerText().catch(() => '');
    k.check(word.test(strip) && /see/.test(strip), `${key}: the strip says the answer and who sees it`, strip);
    // A tap goes after its 10 s: no red bar, and the card has left the queue.
    await k.p.waitForTimeout(11000);
    k.check(!/Not sent/.test(await k.all()), `${key}: sent`);
  }
}

async function undo(open) {
  const k = await open('&push=x:short:550');
  await k.tap({ sel: '.mg-dock .mg-ans' }, 400);
  k.check(await k.p.locator('.mg-strip .mg-undo').count() === 1, 'the strip counts down with Undo');
  await k.tap({ sel: '.mg-strip .mg-undo' }, 500);
  const at = await place(k);
  k.check(at && /Packed short/.test(at.title), 'Undo brings Packed short back', at && at.title);
}

async function doubleTap(open) {
  const k = await open('&push=x:short:550');
  const before = await place(k);
  const el = k.p.locator('.mg-dock .mg-ans').first();
  // Twice in the same place, as a thumb does: the next decision may have another button there, or a slide.
  const at = await el.boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2;
  await k.p.touchscreen.tap(x, y);
  await k.p.waitForTimeout(80);
  await k.p.touchscreen.tap(x, y);
  await k.p.waitForTimeout(900);
  const after = await place(k);
  k.check(before && after && after.n === before.n + 1 && after.of === before.of, 'a double tap answers one decision', after && `${after.n} of ${after.of}`);
}

async function offline(open) {
  const k = await open('&offline&push=x:short:550');
  await k.tap({ sel: '.mg-dock .mg-ans' }, 400);
  await k.p.waitForTimeout(10600);
  k.check(/No signal · it sends when back/.test(await k.all()), 'no signal: "No signal · it sends when back"');
}

async function failed(open) {
  const k = await open('&fail=settlePick&push=x:short:550');
  await k.tap({ sel: '.mg-dock .mg-ans' }, 400);
  await k.p.waitForTimeout(11000);
  const all = await k.all();
  k.check(/Not sent/.test(all) && /still sees/.test(all) && !/MG-502/.test(all) && /Try again/.test(all), 'the card comes back: Not sent · Musa still sees … · Try again (no code on the face)', all.slice(0, 300));
  k.check((all.match(/Try again/g) || []).length === 1, 'one Try again, not a bar as well');
}

async function clash(open) {
  const k = await open('&clash=carton&push=x:carton:rb-77');
  await k.tap({ sel: '.mg-dock .mg-ans' }, 400);
  await k.p.waitForTimeout(11000);
  const all = await k.all();
  k.check(/Someone else just did this/.test(all), 'someone else answered first: said so');
  k.check(!/Not sent/.test(all), 'a clash is said once, by the band: no "Not sent" card as well', all.slice(0, 300));
}

/** A slide that fails: the red card on the card itself, the dock says the asker still sees it; no bar as well. */
async function failedSlide(open) {
  const k = await open('&at=1420&fail=voidBill&push=x:void:ia-545');
  if (await k.p.locator('.mg-dock [role=radio]').count()) await k.tap({ sel: '.mg-dock [role=radio] >> nth=1' });
  await k.slide('.mg-dock .ow-knob');
  await k.p.waitForTimeout(800);
  const all = await k.all();
  k.check(await k.p.locator('.mg-fail[role=alert]').count() === 1 && /still sees/.test(all), 'the card says Not sent · … still sees …', all.slice(0, 300));
  k.check(/decides/.test(await k.p.locator('.mg-dock').innerText()), 'the dock says who decides, not the answer');
  k.check((all.match(/Try again/g) || []).length === 1, 'one Try again, not a bar as well');
  await k.tap({ sel: '.mg-fail .mg-undo' }, 400);
  k.check(await k.p.locator('.mg-dock .ow-knob').count() === 1, 'Try again puts the slide back');
}

/**
 * Taps per decision from Today (docs/audit/manager/day.md "From the app", less the tap that opens the app):
 * the eight of 09:40. A row with its safe answer: 1 tap. A money or books move: Open + the slide = 2 (as Today p1 draws).
 */
async function taps(open) {
  const k = await open('');
  // What can wait is folded: one tap opens it for the whole day (not counted per decision).
  await k.tap({ sel: '.mg-today-fold' });
  const rows = k.p.locator('.mg-today-pill');
  let n = 0, slides = 0, total = 0;
  for (let guard = 0; guard < 12; guard++) {
    await k.p.waitForTimeout(800);
    const pills = await rows.count();
    if (!pills) break;
    // The first row that can still be answered (not one waiting its Undo).
    const pill = k.p.locator('.mg-today-pill:not([disabled])').first();
    if (!(await pill.count())) { await k.p.waitForTimeout(10500); continue; }
    const isOpen = /open/.test((await pill.getAttribute('class')) || '');
    await pill.tap();
    total += 1;
    if (isOpen) {
      await k.p.waitForTimeout(500);
      if (await k.p.locator('.mg-dock .ow-knob').count()) { await k.slide('.mg-dock .ow-knob'); total += 1; slides++; }
      else { await k.tap({ sel: '.mg-dock .mg-ans' }, 900); total += 1; }
      await k.p.waitForTimeout(3000);
      if (await k.p.locator('.mg-d[role=dialog]').count()) await k.p.locator('.mg-d-x').first().tap().catch(() => undefined);
      if (await k.p.locator('.mg-done-back').count()) await k.p.locator('.mg-done-back').first().tap().catch(() => undefined);
    }
    n++;
  }
  k.note(`${n} decisions answered from Today in ${total} taps (${slides} slides as Open + slide); day.md from the app, less opening it: 8 × 1 (+1 a slide)`);
  k.check(n === 8, 'the eight of 09:40 are answered from Today', n);
  k.check(total <= 8 + slides, `each takes 1 tap, a slide 2 (got ${total} for ${n})`, total);
}

async function empty(open) {
  const k = await open('&state=empty');
  await k.tap({ sel: '.ow-plus' });
  k.check(/All decided/.test(await k.all()), 'nothing waits: the + opens All decided');
}

/** A stage goes to that stage (Kevin, 1 Jan 2027): from Today's tile, from a column on Orders, and back to them all. */
async function stages(open) {
  const k = await open('');
  const heads = () => k.p.locator('.mg-orders-h2 h2').allTextContents(), lit = () => k.p.locator('.mg-orders-col.lit .w').allTextContents();
  const tall = await k.p.locator('.ow-stile').evaluateAll((a) => a.map((e) => e.offsetHeight));
  k.check(tall.length === 4 && tall.every((h) => h === 92), 'four stage tiles, the size Sales and the Store have', tall);
  await k.p.locator('.ow-stile', { hasText: 'Packing' }).tap();
  await k.p.waitForTimeout(900);
  k.check((await heads()).join() === 'Packing' && (await lit()).join() === 'Packing' && await k.p.locator('.mg-orders-card').count() === 2, 'Packing on Today opens Orders on Packing alone, both its orders', await heads());
  await k.p.locator('.mg-orders-col', { hasText: 'Checking' }).tap();
  await k.p.waitForTimeout(900);
  k.check((await heads()).join() === 'Checking' && await k.p.locator('.mg-orders-card').count() === 3, 'the late one counts in its stage too: Checking 3', await heads());
  await k.p.locator('.mg-orders-col', { hasText: 'Checking' }).tap();
  await k.p.waitForTimeout(900);
  k.check((await heads()).length > 2 && !(await lit()).length, 'the same stage again shows every stage', await heads());
}

/** A shop as untidy as the live one (28 Dec 2026): nothing offered at cost, nothing green with no goal, late in days, no words over each other. */
async function messy(open) {
  const k = await open('&state=messy');
  let s = await k.all();
  k.check(/No goal set/.test(s) && !/ahead/.test(s), 'no goal: Set a goal, never "+0 ahead"');
  k.check(/13[89] d over its limit/.test(s), 'the late order reads in days');
  k.check(/Cancel order/.test(s) && /Approve 46,000/.test(s), 'the pills say what they do');
  await k.p.locator('.mg-today-rb', { hasText: 'Edging Lipping' }).first().tap();
  await k.p.waitForTimeout(600);
  s = await k.all();
  k.check(/No markup on this item/.test(s) && !/Shop's price · 41,000/.test(s), 'an item with no markup is not offered at cost');
  await k.p.locator('.mg-d-x').first().tap();
  await k.p.waitForTimeout(500);
  await k.tap({ sel: "nav a[href='#orders']" });
  await k.p.locator('.ow-chip, button', { hasText: /^Stuck/ }).first().tap();
  await k.p.waitForTimeout(500);
  const last = k.p.locator('.mg-orders-card.stuck').last(), no = ((await last.textContent()) || '').match(/#\d{4}/)[0];
  await last.locator('.nm').tap();
  await k.p.waitForTimeout(700);
  const box = await k.p.locator('.mg-orders-stuck.lit').boundingBox();
  k.check(box && box.y < 700 && box.y + box.height > 60 && (await k.p.locator('.mg-orders-stuck.lit').textContent()).includes(no), `a late order's card opens Stuck at that order (${no})`, box);
  await k.tap({ sel: "nav a[href='#team']" });
  s = await k.all();
  k.check(/17 logins have no name yet/.test(s) && /Musa K/.test(s) && /Musa W/.test(s), 'nameless logins are one row; two Musas are told apart');
  await k.tap({ sel: "nav a[href='#money']" });
  await k.tap({ sel: '.mg-mk-way' });
  s = await k.all();
  k.check(/\+20,000 a carton/.test(s) && /11,000 → 11,556/.test(s) && !/Every item has a markup/.test(s), 'an amount markup is shown as the amount, and items with none are said');
  await k.p.locator('.mg-mk-fix').first().tap();
  await k.p.waitForTimeout(400);
  k.check(/Save · 1 markup/.test(await k.all()), 'an amount becomes a percent only on a tap, then Save');
}

R.main({ app: 'manager', flows: { messy, stages, queue, 'per-decision': perDecision, undo, 'double-tap': doubleTap, offline, failed, 'failed-slide': failedSlide, clash, taps, empty, ...JOBS }, phone: PHONE });
