#!/usr/bin/env node
'use strict';
/*
 * The new Owner app's Log end to end, on next/owner.html?demo, by real taps at 360 × 800, with zero console errors.
 * The runner and the guards are Sales' (runner.cjs, lib.cjs).
 *
 *   node tools/build-app.js owner && node test/e2e/owner-log.cjs [flow …]
 *
 * Flows (the sample day: docs/canvas/owner-agent/tools/day.py; the phones: Log.png):
 *   day       the week's bars, who decided, 2 more, As usual unfolds; the counts add up; a bar opens its day
 *   person    Ruth's 17: a kind keeps only its own; the call; a decision and back keeps the kind
 *   putback   the markup: Put back, Undo, Put back again: who heard; then the page has no second Put back
 *   tile      another value by a tile: the price follows, Set, back on the decision with Undo
 *   keypad    typed: percent, out of range, the same as now, rub out; a limit in thousands; what it was is a put back
 *   offline   no signal: kept, Undo; an older day says so
 *   refused   the server says no: Not saved, Try again, close
 *   call      a void can't be put back: Call Ruth, Call again; By itself calls the Manager; no number: Add opens Team
 *   search    a name, an order, an item, one letter, none found, further back, clear
 *   days      another day: the month before, an older day, its strip; a day ahead can't be tapped
 *   older     an older day's decision is put back too, and says so after
 *   kinds     each of the 37 kinds, with and without its parts, opens to a page with no hole, raw code or cut text
 *   words     each word the server writes (0203, ow_act_show) opens the same way
 */
const R = require('./runner.cjs');
const DAY = '2026-10-17';
const body = (k) => k.p.locator('#app').innerText();
const over = (k) => k.p.locator('.own-over').innerText();
const dock = (k) => k.p.locator('.own-over .own-dock').innerText();
const WHITE = { sel: '.own-over .own-white' };
const row = (w) => ({ sel: `.own-look .open:has-text("${w}")` });
const bar = (w) => ({ sel: `.ow-u-log-hero button[aria-label*="${w}"], .ow-u-log-hero button:has-text("${w}")` });

/** Runs in the page before it loads: acts put in the sample log, an older day's own, a number taken off, and what was said. */
function plant(o) {
  let real;
  Object.defineProperty(window, 'owOwnerDemo', { configurable: true, get: () => real, set: (v) => {
    real = { ownerDemo: (s) => {
      const d = v.ownerDemo(s), shop = d.shop, log = d.log, say = d.say;
      const make = (a) => ({ ...shop.log.acts[0], who: { id: 'RN', name: 'Ruth Nakato', role: 'manager' }, before: null, after: null, was: null, now: null, amount: null, note: null, why: null, score: 0, step: 'call', instead: null, heard: [], answered: null, answers: null, lines: [], ...a, ref: { ...shop.log.acts[0].ref, table: null, id: null, order: null, orderNo: null, customer: null, product: null, supplier: null, ...(a.ref || {}) } });
      shop.log.acts.unshift(...(o.acts || []).map(make));
      if (o.noPhone) shop.people.find((p) => p.id === o.noPhone).phone = '';
      if (o.old) {
        d.log = async (from, to) => { const r = await log(from, to); if (from <= o.old.day && to >= o.old.day) r.acts.push(make(o.old)); return r; };
        d.say = async (x) => { if (x.actId !== o.old.id) return say.call(d, x); window.said = x; return undefined; };
      }
      return d;
    } };
  } });
  if (o.at && !sessionStorage.getItem('planted')) { sessionStorage.setItem('planted', '1'); sessionStorage.setItem('ow-owner-view', JSON.stringify(o.at)); }
}
const at = (...s) => s.map(([id, params]) => ({ id, params: params || {} }));
const act = (open, id, o = {}, flags = '') => open('&state=1905' + flags, { init: [plant, { ...o, at: at(['log'], ['log/act', { id }]) }] });

async function day(open) {
  const k = await open('&state=1905', { init: [plant, { at: at(['log']) }] });
  k.check(/Log\s*33/.test(await body(k)), '33 decided', await body(k));
  k.check(await k.p.locator('.own-look').count() === 5, 'five stand out, then more');
  await k.tap({ sel: 'button:has-text("2 more")' });
  k.check(await k.p.locator('.own-look').count() === 7, 'all seven');
  const counts = (await k.p.locator('.ow-u-log-usual > div button').allInnerTexts()).map((x) => Number(/(\d+)\s*$/.exec(x)[1]));
  k.check(counts.reduce((x, y) => x + y, 0) === 26, 'As usual: the faces add up to 33 less 7', counts.join(' '));
  await k.tap({ label: 'As usual, each one' });
  k.check(await k.p.locator('.own-thin').count() === 8, 'unfolded: eight, then more');
  await k.tap({ sel: '.own-thin' });
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(await k.p.locator('.own-look').count() === 7 && await k.p.locator('.own-thin').count() === 8, 'back from a decision: as it was left');
  await k.tap({ label: 'As usual, each one' });
  await k.tap(bar('Tue 13'));
  k.check(/Log\s*18/.test(await body(k)) && /2,000 short/.test(await body(k)), 'Tuesday: 18, one stands out', await body(k));
}

async function person(open) {
  const k = await open('&state=1905', { init: [plant, { at: at(['log']) }] });
  await k.tap({ sel: '.own-page button:has-text("Ruth")' });
  k.check(/Ruth · 17/.test(await body(k)) && /Sat 17 Oct/.test(await body(k)), 'Ruth · 17', await body(k));
  k.check(await k.p.locator('a[href^="tel:"]').count() === 1, 'Call Ruth is the phone’s own');
  await k.tap({ sel: 'button:has-text("Credit")' });
  k.check(await k.p.locator('.own-thin').count() === 3, 'Credit: three', await body(k));
  await k.tap({ sel: '.own-thin' });
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(await k.p.locator('.own-thin').count() === 3, 'and still Credit after a decision');
  await k.tap({ sel: 'button:has-text("All")' });
  await k.tap({ sel: 'button:has-text("7 more")' });
  k.check(await k.p.locator('.own-thin').count() === 17, 'every one of the 17');
  await k.tap({ label: 'Back' });
  await k.tap({ sel: '.own-page button:has-text("By itself")' });
  k.check(/By itself · 2/.test(await body(k)) && await k.p.locator('a[href^="tel:"]').count() === 0, 'By itself: two, and nobody to call');
}

async function putback(open) {
  const k = await act(open, '28');
  k.check(/25% · 42,500/.test(await dock(k)) && /Ruth/.test(await dock(k)), 'goes back to 25% · 42,500, Ruth hears', await dock(k));
  await k.tap(WHITE);
  k.check(/25% again/.test(await dock(k)) && /Joseph · Put back/.test(await over(k)), 'put back at once, by Joseph', await over(k));
  k.check(/6,800\s*8,500/.test(await over(k)), 'a bag earns 8,500 again', await over(k));
  await k.tap({ sel: '.own-over .own-dock .own-pill' });
  k.check(/Put back/.test(await dock(k)) && !/Joseph/.test(await over(k)), 'Undo: as it was');
  await k.tap(WHITE);
  await k.wait('Markup · Cement 50 kg · 25% again', 13000);
  await k.p.waitForTimeout(500);
  k.check(/Joseph · Put back/.test(await over(k)) && await k.p.locator(WHITE.sel).count() === 0, 'sent: who heard, and nothing more to press', await over(k));
}

async function tile(open) {
  const k = await act(open, '28');
  await k.tap({ sel: '.own-over .own-pill:has-text("Another value")' });
  k.check(await k.p.locator(WHITE.sel).isDisabled(), 'nothing picked: nothing to set');
  await k.tap({ sel: '.own-over button:has-text("22%")' });
  const t = await over(k);
  k.check(/22% · 41,480/.test(t) && /6,800\s*7,480/.test(t), '22% · 41,480; a bag earns 7,480', t);
  await k.tap(WHITE);
  k.check(/22%/.test(await dock(k)) && /Undo/.test(await dock(k)) && /Joseph · Changed/.test(await over(k)), 'back on the decision, with Undo', await over(k));
  await k.tap({ sel: '.own-over .own-dock .own-pill' });
  k.check(/Put back/.test(await dock(k)), 'Undo');
}

async function keypad(open) {
  const k = await act(open, '28'), key = (c) => k.tap({ sel: `.ow-u-log-pad button:text-is("${c}")` }, 60), clear = async () => { for (let i = 0; i < 6; i++) await k.tap({ label: 'Rub out' }, 40); };
  await k.tap({ sel: '.own-over .own-pill:has-text("Another value")' });
  await k.tap({ sel: '.own-over .own-pill:has-text("Type it")' });
  k.check(/Type a value/.test(await dock(k)) && await k.p.locator(WHITE.sel).isDisabled(), 'nothing typed');
  for (const c of '22.5') await key(c);
  k.check(/22\.5% · 41,650/.test(await dock(k)), '22.5% · 41,650', await dock(k));
  await clear(); for (const c of '900') await key(c);
  k.check(/Up to 500%/.test(await dock(k)) && await k.p.locator(WHITE.sel).isDisabled(), '900%: no', await dock(k));
  await clear(); for (const c of '20') await key(c);
  k.check(/Same as now/.test(await dock(k)) && await k.p.locator(WHITE.sel).isDisabled(), '20%: the same as now');
  await clear(); for (const c of '25') await key(c);
  await k.tap(WHITE);
  k.check(/25% again/.test(await dock(k)), '25% is a put back', await dock(k));
  const m = await act(open, '21');
  await m.tap({ sel: '.own-over .own-pill:has-text("Another value")' });
  await m.tap({ sel: '.own-over .own-pill:has-text("Type it")' });
  for (const c of ['2', '5', '0', '0', '000']) await m.tap({ sel: `.ow-u-log-pad button:text-is("${c}")` }, 60);
  k.check(/2,500,000/.test(await dock(m)), 'a limit of 2,500,000', await dock(m));
  await m.tap(WHITE);
  k.check(/2,500,000/.test(await over(m)) && /Undo/.test(await dock(m)), 'and set', await over(m));
}

async function offline(open) {
  const k = await act(open, '28', {}, '&offline=1');
  await k.tap(WHITE);
  await k.wait('Not sent yet', 13000);
  await k.tap({ sel: '.own-over .own-pill:has-text("Undo")' });
  k.check(/Put back/.test(await dock(k)), 'kept, and Undo takes it back', await dock(k));
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(/As of 18:40/.test(await body(k)), 'As of 18:40');
  await k.tap({ label: 'Another day' });
  await k.tap({ label: 'The month before' });
  k.check(/No signal/.test(await over(k)) && /Last 7 days on this phone/.test(await over(k)), 'a month not on this phone says so', await over(k));
}

async function refused(open) {
  const k = await act(open, '28', {}, '&refuse=1');
  await k.tap(WHITE);
  await k.wait('Not saved', 14000);
  k.check(/Ruth has changed it since/.test(await dock(k)) && !/Joseph/.test(await over(k)), 'Not saved, and why; the page says what stands', await over(k));
  await k.tap({ sel: '.own-over .own-pill:has-text("Try again")' }, 700);
  k.check(/Not saved/.test(await dock(k)), 'asked again');
  await k.tap({ sel: '.own-over .own-dock [aria-label=Close]' });
  k.check(!/Not saved/.test(await dock(k)) && /Put back/.test(await dock(k)), 'closed');
}

async function call(open) {
  const k = await act(open, '25'), a = k.p.locator('.own-over a.own-white');
  k.check(/Can’t be put back/.test(await dock(k)) && /#0544 still stands/.test(await dock(k)), 'why not', await dock(k));
  k.check(/^tel:\+?\d+$/.test(await a.getAttribute('href')), 'the phone’s own call', await a.getAttribute('href'));
  k.check(/878,000\s*758,000/.test(await over(k)), 'Kato owed 878,000, then 758,000', await over(k));
  await k.p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a[href^="tel:"]')) e.preventDefault(); }));
  await k.tap(WHITE, 200);
  k.check(/Calling Ruth/.test(await dock(k)), 'Calling Ruth');
  await k.p.waitForTimeout(1300);
  k.check(/Call again/.test(await dock(k)), 'then Call again');
  const s = await act(open, '31');
  k.check(/Call Ruth/.test(await dock(s)), 'a bill that made itself: the Manager can void it', await dock(s));
  const n = await act(open, '25', { noPhone: 'RN' });
  k.check(/No number yet/.test(await dock(n)) && await n.p.locator(WHITE.sel).isDisabled(), 'no number yet', await dock(n));
  await n.tap({ sel: '.own-over .own-dock .own-pill:has-text("Add")' });
  k.check(/Ruth/.test(await body(n)), 'Add opens Ruth in Team', await body(n));
}

async function search(open) {
  const k = await open('&state=1905', { init: [plant, { at: at(['log']) }] }), box = { sel: '.ow-u-log-search input' };
  await k.tap({ label: 'Search' });
  k.check(await k.p.locator('.own-thin').count() === 6, 'the latest six before a letter is typed');
  await k.type('K', box);
  k.check(/One more letter/.test(await body(k)), 'one letter');
  await k.type('Kato', box);
  k.check(/Kato Construction/.test(await body(k)) && /4 decisions/.test(await body(k)) && await k.p.locator('.ow-u-log-order').count() === 3, 'Kato: 4 decisions on 3 orders', await body(k));
  await k.tap({ sel: '.ow-u-log-order button' });
  await k.tap({ sel: '.own-over [aria-label=Close]' });
  k.check(await k.p.locator(box.sel).inputValue() === 'Kato', 'Kato still there after a decision');
  await k.type('#0545', box);
  k.check(/2 decisions/.test(await body(k)), 'by its order', await body(k));
  await k.type('cement', box);
  k.check(await k.p.locator('.own-thin, .ow-u-log-order button').count() >= 4, 'cement: every one');
  await k.type('Katoo', box);
  k.check(/No decision about Katoo/.test(await body(k)), 'none found', await body(k));
  await k.tap({ sel: '.ow-u-log-back' }, 900);
  k.check(/No decision about Katoo/.test(await body(k)) && /before 1\d Sep|before 10 Sep/.test(await body(k)), 'a month further back: still none', await body(k));
  await k.type('Kiseka', box);
  k.check(/Mon 5 Oct|Tue 6 Oct|Wed 7 Oct|Thu 8 Oct|Fri 9 Oct/.test(await body(k)), 'older days are found once read', await body(k));
  await k.tap({ label: 'Clear' });
  k.check(await k.p.locator(box.sel).inputValue() === '', 'cleared');
  await k.tap({ label: 'Back' });
  k.check(/Log\s*33/.test(await body(k)), 'back to the day');
}

async function days(open) {
  const k = await open('&state=1905', { init: [plant, { at: at(['log']) }] });
  await k.tap({ label: 'Another day' }, 900);
  const cell = (n) => k.p.locator('.ow-u-log-month .cells button', { hasText: new RegExp(`^${n}$`) });
  k.check(await cell(18).isDisabled() && await cell(4).isDisabled() && await cell(9).isEnabled(), 'days ahead and a Sunday with none are grey');
  k.check(await k.p.locator('.ow-u-log-month .cells i.out').count() === 3, 'three stood out');
  await k.tap({ label: 'The month before' }, 900);
  k.check(/September/.test(await over(k)) && !/Looking/.test(await over(k)), 'September', await over(k));
  await cell(10).tap(); await k.p.waitForTimeout(600); await k.look('10 Sep');
  k.check(/Thu 10 Sep/.test(await body(k)) && await k.p.locator('.own-over').count() === 0, 'opens that day', await body(k));
  await k.tap({ sel: '.ow-u-log-usual > div button' });
  k.check(/Thu 10 Sep/.test(await body(k)), 'one person’s on that day');
  await k.tap({ label: 'Back' });
  await k.tap({ label: 'Another day' }, 700);
  k.check(/September/.test(await over(k)), 'the month it is on');
  await k.tap({ sel: '.own-over [aria-label=Close]' });
}

async function older(open) {
  const old = { id: 'old-1', day: '2026-10-07', at: Date.parse('2026-10-07T10:00:00+03:00'), kind: 4, task: 'credit.set', word: 'Limit', title: 'Ggaba Stores', ref: { customer: 'c-ggaba' }, was: '1,000,000', now: '2,000,000', amount: 1000000, step: 'set', before: { limit: 1000000, terms: 14 }, after: { limit: 2000000, terms: 14 }, heard: [{ id: 'RN', name: 'Ruth Nakato' }], why: { code: 'largest', words: 'Largest this month' } };
  const k = await open('&state=1905', { init: [plant, { old, at: at(['log', { day: old.day }]) }] });
  await k.p.waitForTimeout(700);
  await k.tap(row('Ggaba'));
  k.check(/Wed 7 Oct/.test(await over(k)), 'the decision says its day', await over(k));
  await k.tap(WHITE);
  await k.p.waitForTimeout(11500);
  k.check(await k.p.evaluate(() => window.said && window.said.actId) === 'old-1', 'sent');
  k.check(/Joseph · Put back/.test(await over(k)) && await k.p.locator(WHITE.sel).count() === 0, 'and it says so', await over(k));
}

/* ---- every kind ---- */
const TASK = [, 'price.approve', 'markup.set', 'markup.set', 'credit.set', 'credit.set', 'credit.release', 'customer.edit', 'customer.edit', 'invoice.void', 'order.cancel', 'credit_note.raise', 'pick.settle', 'invoice.make', 'agent.change', 'stock.writeoff', 'stock.count', 'trip.difference', 'restock.hold', 'goal.set', 'order.move', 'chat.move', 'day.close', 'day.open', 'payment.edit', 'payment.edit', 'bill.pay', 'cash.expense', 'payroll.run', 'loan.edit', 'trip.cash', 'price.confirm', 'price.limit', 'item.edit', 'supplier.edit', 'price.confirm', 'sale.counter', 'promise.record'];
const pct = (v) => ({ wholesaleMarkupType: 'percent', wholesaleMarkupValue: v });
const JSONS = { 2: [pct(25), pct(20)], 3: [{ wholesaleType: 'percent', wholesaleValue: 25, retailType: 'percent', retailValue: 35 }, { wholesaleType: 'percent', wholesaleValue: 20, retailType: 'percent', retailValue: 35 }], 4: [{ limit: 2000000, terms: 14 }, { limit: 30000000, terms: 60 }], 5: [{ days: 21, on: true }, { days: 30, on: true }], 6: [{ limit: null, terms: null }, { limit: 1500000, terms: 14 }], 18: [{ status: 'planned' }, { status: 'held' }], 19: [{ aim: 30000000 }, { aim: 35000000 }], 32: [{ perDay: 6 }, { perDay: 12 }] };
const SAYS = { 2: ['25%', '20%'], 3: ['25%', '20%'], 4: ['2,000,000', '30,000,000'], 5: ['21 days', '30 days'], 6: ['Cash only', '1,500,000'], 18: ['Go ahead', 'Not yet'], 19: ['30,000,000', '35,000,000'], 32: ['6', '12'], 20: ['Out for delivery', 'Checking'], 21: ['Grace Akello', 'Faith Nambi'], 23: [null, null] };
const LONG = 'Mukwano Building Materials and General Hardware', NOTE = 'The truck came back with half of it and the customer said to wait';
function variants(kind) {
  const base = { at: Date.parse(DAY + 'T15:00:00+03:00'), day: DAY, kind, task: TASK[kind], word: 'Decided', title: 'Ggaba Stores' }, [was, now] = SAYS[kind] || ['1,900,000', '1,710,000'], [before, after] = JSONS[kind] || [null, null];
  const ref = { order: 550, orderNo: '#0550', customer: 'c-ggaba', ...(kind === 2 ? { product: 'p-cement' } : {}) }, heard = [{ id: 'RN', name: 'Ruth Nakato' }, { id: 'GA', name: 'Grace Akello' }];
  return [
    ['bare', { ...base }],
    ['amount', { ...base, amount: 1710000, ref }],
    ['now, note', { ...base, now, amount: 28000, note: 'Cash', ref, who: { id: null, name: 'By itself', role: 'auto' } }],
    ['full', { ...base, was, now, before, after, amount: 128450000, note: NOTE, ref, heard, step: before ? 'set' : 'call', instead: before ? null : 'It is out of Checking', why: { code: 'largest', words: 'Largest this month' } }],
    ['long, gone from the team', { ...base, title: LONG, was, now, amount: 1000, note: NOTE, instead: 'Nakyanzi can give it to another', who: { id: 'xx', name: 'Nakyanzi Bukenya', role: 'manager' } }],
    ['answered', { ...base, was, now, before, after, ref, answered: { id: 'z', at: base.at + 6e5, by: 'Joseph', now: was || 'Closed' } }],
  ];
}
/** The page of one act: words only, nothing raw, nothing cut or over its neighbour, one white button at most. */
async function sound(k, name) {
  const r = await k.p.evaluate(() => {
    const o = document.querySelector('.own-over'), cut = [], dockEl = o && o.querySelector('.own-dock');
    if (!o) return { t: '', cut: ['no page'], white: 0 };
    for (const el of o.querySelectorAll('*')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), cs = getComputedStyle(el), b = el.getBoundingClientRect();
      if (!own || !b.width) continue;
      const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect();
      if (t.right > 360.5 || t.left < -0.5) cut.push(`off the side: ${el.textContent}`);
      if (cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || (cs.overflow !== 'visible' && el.scrollHeight > el.clientHeight + 2))) cut.push(`cut: ${el.textContent}`);
      if (parseFloat(cs.fontSize) < 11) cut.push(`small: ${el.textContent}`);
      if (/^[−-]?[\d,]{4,}$/.test(el.textContent.trim()) && t.height > parseFloat(cs.fontSize) * 2) cut.push(`a figure over two lines: ${el.textContent}`);
    }
    if (dockEl) for (const el of dockEl.querySelectorAll('.top > *')) { const n = el.nextElementSibling; if (n && el.getBoundingClientRect().right > n.getBoundingClientRect().left + 1) cut.push('over its neighbour: ' + el.textContent); }
    return { t: o.innerText, cut, white: o.querySelectorAll('.own-white').length };
  });
  k.check(!/undefined|null|NaN|Infinity|\[object|\b[a-z_]+\.[a-z_]+\b|\b[a-z]+_[a-z]+\b/.test(r.t), `${name}: no hole and no raw code`, r.t);
  k.check(!r.cut.length, `${name}: nothing cut`, r.cut.join(' | '));
  k.check(r.white <= 1 && r.t.length > 20, `${name}: one white button at most`, r.t);
}
/** Opens each planted act in turn: the page is loaded again on it, as a phone that comes back to the app. */
async function each(open, list) {
  const acts = list.map(([name, a], i) => ({ ...a, id: 'k' + i, name }));
  const k = await open('&state=1905', { init: [plant, { acts, at: at(['log'], ['log/act', { id: 'k0' }]) }] });
  for (const a of acts) {
    await k.p.evaluate((s) => sessionStorage.setItem('ow-owner-view', s), JSON.stringify(at(['log'], ['log/act', { id: a.id }])));
    await k.p.reload();
    await k.p.locator('.own-over .own-strip').waitFor({ timeout: 8000 });
    await k.p.waitForTimeout(120);
    await k.look(a.name);
    await sound(k, a.name);
    if (process.env.OW_SHOTS) await k.p.screenshot({ path: `${process.env.OW_SHOTS}/${a.name.replace(/[^\w]+/g, '-')}.png` });
    if (a.word !== 'Decided' && HEADS[a.word]) { const h = await k.p.locator('.ow-u-log-figure header > div > span').innerText(), struck = await k.p.locator('.ow-u-log-figure header s').count(); k.check(h === HEADS[a.word] && !struck, `${a.name}: over its figure, ${HEADS[a.word]}, and not struck`, h); }
    const more = k.p.locator('.own-over .own-pill:has-text("Another value")');
    if (await more.count()) { await more.tap(); await k.p.waitForTimeout(150); await k.look(a.name + ' value'); await sound(k, a.name + ', another value'); if (process.env.OW_SHOTS) await k.p.screenshot({ path: `${process.env.OW_SHOTS}/${a.name.replace(/[^\w]+/g, '-')}-value.png` }); }
  }
}
const spread = (from, to) => (open) => each(open, Array.from({ length: to - from + 1 }, (_, i) => from + i).flatMap((n) => variants(n).map(([w, a]) => [`kind ${n} ${w}`, a])));

const WORDS = [
  [1, 'Given away', { title: 'Wall plugs · 2', now: '0', note: 'A gift' }], [1, 'Price approved', { now: '47,500' }], [5, 'Stage limits', { title: 'Out for delivery', was: '2 days', now: '3 days' }], [4, 'Kept on cash', { note: NOTE, instead: 'Ruth can still set a limit' }],
  [6, 'Cash first', { instead: 'Ruth can still give credit' }], [6, 'On credit', { instead: 'This order stays on credit' }], [7, 'Opening balance', { now: '1,250,000' }], [8, 'Merged', { instead: 'A merge can’t be split' }], [8, 'Not the same', {}], [8, 'Edited', { note: 'phone, place' }],
  [9, 'Voided', { amount: 320000, why: { code: 'money_back', words: '200,000 to refund' } }], [9, 'Kept as billed', { amount: 320000 }], [10, 'Cancelled', { amount: 1430000 }], [10, 'Kept', { amount: 430000 }], [11, 'Kept as sold', { amount: 56250 }], [11, 'Credit note', { amount: 56250, note: 'Torn' }],
  [12, 'Packed short', { now: '1,710,000', amount: 1710000, note: 'Billed what went' }], [13, 'Not billed', { note: 'Not delivered yet' }], [14, 'Agreed', {}], [14, 'Not yet', { was: '20', now: '12' }], [15, 'Kept on the shelf', {}], [15, 'Written off', { title: 'Cement 50 kg · 3', was: '26', now: '23', amount: 102000 }],
  [16, 'Count it again', { title: 'Aisle 3' }], [16, 'Count taken', { was: '1200', now: '1188' }], [17, 'Not kept', { now: '4' }], [17, 'Took the check-in', { was: '12', now: '11' }], [18, 'Order only', { now: 'Order only' }], [20, 'Moved on', { was: 'Checking', now: 'Buying' }], [20, 'Job given', { was: 'Denis Okello', now: 'Musa Kiggundu', title: 'A trip' }], [20, 'Nudged', { note: NOTE }],
  [21, 'Chat taken', { now: 'Grace Akello', title: '0772 000 999' }], [22, 'Closed', { title: 'Sat 17 Oct', now: '5,000 short · 3,000 over', amount: 8000 }], [22, 'Closed', { title: 'Sat 17 Oct', now: 'Agrees' }], [23, 'Opening money', { title: 'Sat 17 Oct', amount: 500000 }], [23, 'Opened again', { title: 'Fri 16 Oct' }],
  [24, 'Corrected', { now: 'Taken off', amount: 276000 }], [24, 'Corrected', { was: 'Mobile money', now: 'Bank', amount: 276000 }], [24, 'Still owed', { amount: 276000 }], [25, 'Refund given', { amount: 200000 }], [26, 'Goods left with us, paid', { amount: 680000 }], [27, 'Moved', { title: 'Cash to Bank', amount: 800000 }], [27, 'Money in', { amount: 40000, note: 'Cash' }],
  [28, 'Settled', { amount: 84000 }], [28, 'Day off', { title: 'Musa Kiggundu' }], [28, 'Rent paid', { amount: 1500000 }], [29, 'Loan', { amount: 5000000, note: 'Paid back' }], [29, 'Asset bought', { amount: 128450000 }], [30, 'Counted', { now: '12,000 short', amount: 182000 }], [31, 'Kept the price', { was: '43,500', now: '42,000' }], [33, 'Same item', {}], [33, 'Set aside', { title: '“Cement” from a chat' }], [34, 'Invited', { title: 'Kiseka Steel' }], [34, 'Kept apart', {}],
  [36, 'Sold at the counter', { amount: 40000 }], [37, 'Promise recorded', { now: 'Fri 23 Oct', amount: 400000, note: 'After market day' }], [0, 'Bill sent', { ref: { order: 545, orderNo: '#0545' }, instead: 'It is done' }], [0, 'Decided', { title: 'Something the app does not know yet', instead: 'It is done' }],
];
/** What stands over a figure, where the wrong word would say the wrong thing: a price is not a sum, a name no amount. */
const HEADS = { 'Given away': 'Price', 'Price approved': 'Price', 'Not kept': 'How many', 'Order only': 'Order only', 'Chat taken': 'Chat taken', Kept: 'Amount', 'Kept as sold': 'Amount', 'Kept as billed': 'Amount', 'Packed short': 'Billed', 'Promise recorded': 'By' };
const words = (open) => each(open, WORDS.map(([kind, word, m], i) => [`${word} ${i}`, { at: Date.parse(DAY + 'T15:00:00+03:00'), day: DAY, kind, task: TASK[kind] || 'bill.send', word, title: 'Ggaba Stores', instead: 'Ruth can change it', ...m }]));

const FLOWS = { day, person, putback, tile, keypad, offline, refused, call, search, days, older, 'kinds-1': spread(1, 9), 'kinds-2': spread(10, 18), 'kinds-3': spread(19, 28), 'kinds-4': spread(29, 37), words };

module.exports = { FLOWS };
if (require.main === module) R.main({ app: 'owner', flows: FLOWS });
