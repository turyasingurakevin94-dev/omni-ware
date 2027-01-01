#!/usr/bin/env node
'use strict';
/*
 * Packing after its first real test (docs/spec/04-screens-store.md §4.2; Kevin, 1 Jan 2027, order of 7 lines):
 * lines come by aisle, a second tap never answers a line nobody has seen, the photo is not a button, and with no
 * signal the next line comes.
 *
 * Run: node test/store-pack-safe-taps.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('store pack safe taps');
const P = require(path.join(ROOT, 'src/core/store/pack.ts'));

const b = { aisles: ['Paint', 'Bolts', 'Tools'], items: [['cam', 'Tools'], ['bolt', 'Bolts'], ['saw', 'Tools'], ['odd', null], ['nut', 'Bolts']].map(([key, category]) => ({ key, category, productId: key })) };
const line = (idx, key, x) => ({ idx, key, productId: key, qty: 1, pickStatus: 'pending', dropped: false, supplierId: '__stock__', ...x });
const order = (...ls) => ({ lines: ls, pickCursor: 0 });
const o = order(line(0, 'odd'), line(1, 'cam'), line(2, 'bolt'), line(3, 'saw'), line(4, 'nut'));
t.check(P.byAisle(b, o.lines).map((l) => l.key).join() === 'bolt,nut,cam,saw,odd', `one aisle in one visit, no aisle last (${P.byAisle(b, o.lines).map((l) => l.key)})`);
t.check(o.lines.map((l) => l.key).join() === 'odd,cam,bolt,saw,nut', "the order's own lines are not moved");
const walked = []; const w = order(...o.lines.map((l) => ({ ...l })));
for (let l = P.currentLine(w, null, b); l; l = P.currentLine(w, null, b)) { walked.push(l.key); l.pickStatus = 'done'; w.pickCursor = l.idx + 1; }
t.check(walked.join() === 'bolt,nut,cam,saw,odd', `packing walks them in that order, each once (${walked})`);
t.check(P.currentLine(o, null, b, [2]).key === 'nut', 'no signal: a line packed on this phone is passed over');
t.check(P.currentLine(o, null, b, [0, 1, 2, 3, 4]).key === 'bolt', 'all packed on this phone: a line stays on screen, to say it waits for signal');
t.check(!P.isLastOpen(o, 4, [1]) && P.isLastOpen(o, 4, [0, 1, 2, 3]), 'no signal: the last line not packed yet is the last one');

const f = read('src/apps/store/pack/FullLine.tsx');
t.check(/onPacked: seen\(/.test(f) && /onShort: seen\(/.test(f) && /onSendShort: seen\(/.test(f), 'Packed, Short and Pack short wait until their line has been seen');
t.check(!/shelf\/item/.test(f) && !/<Tap/.test(f), 'the photo opens nothing');
process.exit(t.done() ? 1 : 0);
