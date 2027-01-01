#!/usr/bin/env node
'use strict';
/*
 * The Back arrow on packing (docs/spec/04-screens-store.md §4.2; Kevin, 1 Jan 2027: "so i cant go back to an item i
 * have already packed"): one packed item back a tap, Change answers it again, and nothing else moves.
 *
 * Run: node test/store-pack-back.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('store pack back');
const P = require(path.join(ROOT, 'src/core/store/pack.ts'));
const { keptPack } = require(path.join(ROOT, 'src/core/store/outbox.ts'));

const b = { aisles: ['Bolts', 'Tools'], items: [['saw', 'Tools'], ['bolt', 'Bolts'], ['nut', 'Bolts'], ['odd', null]].map(([key, category]) => ({ key, category, productId: key })) };
const line = (idx, key, x) => ({ idx, key, productId: key, qty: 5, pickStatus: 'pending', dropped: false, supplierId: '__stock__', ...x });
const o = { pickCursor: 0, lines: [line(0, 'saw', { pickStatus: 'short', pickedQty: 2 }), line(1, 'bolt', { pickStatus: 'done', pickedQty: 5 }), line(2, 'nut', { dropped: true }), line(3, 'odd')] };
const back = (at, kept) => { const l = P.lineBefore(b, o, at, kept); return l && l.key; };
t.check(back(null) === 'saw', `from the line being packed: the last one packed (${back(null)})`);
t.check(back(0) === 'bolt' && back(1) === null, 'then the one before it; none before the first, and a dropped line is never shown');
t.check(P.lineBefore(b, { ...o, lines: o.lines.map((l) => ({ ...l, pickStatus: 'pending' })) }, null) === null, 'nothing packed yet: no arrow');
t.check(back(null, [3]) === 'odd', 'a line packed on this phone with no signal counts as packed');

const k = (id, kind, args) => ({ id, kind, args, at: 1, tries: 0, state: 'kept', reason: '' });
const kp = keptPack([k('a', 'pick', [7, [{ idx: 1, status: 'done', qty: 5 }], 2]), k('b', 'pick', [7, [{ idx: 1, status: 'short', qty: 3 }], 2]), k('c', 'pick', [8, [{ idx: 0, status: 'done', qty: 1 }], 1])], 7);
t.check(kp.lines.join() === '1' && kp.said[1].status === 'short' && kp.said[1].qty === 3, 'no signal: a line changed after it was packed is one line, at what was said last');

const pk = read('src/apps/store/pack/Pack.tsx'), again = pk.slice(pk.indexOf('async function again'), pk.indexOf('function renderSeen'));
t.check(/order\.pickCursor/.test(again) && !/finish|isLastOpen|setWant/.test(again.replace(/\/\*\*[\s\S]*?\*\//g, '')), 'changing a packed line finishes nothing and moves nothing');
t.check(/if \(qty === got\) close\(\)/.test(pk), 'the same count again sends nothing');
t.check(/!kp\.finish \? renderSeen/.test(pk) && /change: !order\.pickSettle/.test(pk), 'no going back once the finish waits for signal; no change once the short is settled');
process.exit(t.done() ? 1 : 0);
