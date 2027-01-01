#!/usr/bin/env node
'use strict';
/*
 * Packing is the item's photo, full screen (docs/spec/04-screens-store.md §4.2; Kevin, 1 Jan 2027): how many are
 * left at each item, how big a photo is drawn, and that Short can take any count, not one of three tiles.
 *
 * Run: node test/store-pack-fullscreen.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('store pack full screen');
const P = require(path.join(ROOT, 'src/core/store/pack.ts'));

const line = (idx, x) => ({ idx, qty: 1, pickStatus: 'pending', dropped: false, supplierId: '__stock__', ...x });
const o = { lines: [line(0, { pickStatus: 'done' }), line(1), line(2, { dropped: true }), line(3), line(4, { pickStatus: 'short' }), line(5)], pickCursor: 1 };
t.check(P.linesLeft(o) === 3, `packed, short and dropped lines are not left to pack (${P.linesLeft(o)})`);
t.check(P.linesLeft(o, [1]) === 2, 'a line packed on this phone with no signal is not left either');
t.check(P.linesLeft({ ...o, lines: o.lines.map((l) => ({ ...l, pickStatus: 'done' })) }) === 0, 'all answered: 0 left');

const near = (a, b) => Math.abs(a - b) < 0.01;
const tall = P.photoFit(600, 900); t.check(near(tall.w, 100) && near(tall.h, 100), 'a photo the shape of the screen fills it exactly');
const wide = P.photoFit(1600, 900), sq = P.photoFit(800, 800), thin = P.photoFit(300, 1600);
t.check(wide.w <= 150.01 && near(wide.w / wide.h, (1600 / 900) / (2 / 3)), 'a wide photo loses at most a third, and keeps its shape');
t.check(near(sq.w, 150) && near(sq.h, 100), 'a square photo fills the height');
t.check(thin.h <= 150.01, 'a very tall one loses at most a third too');
t.check(JSON.stringify(P.photoFit(0, 0)) === '{"w":100,"h":100}', 'a size not known yet does not break it');

const full = read('src/apps/store/shell/full.tsx'), f = read('src/apps/store/pack/FullLine.tsx'), pk = read('src/apps/store/pack/Pack.tsx');
t.check(/left to pack/.test(f) && /linesLeft\(o, p\.keptIdx\)/.test(f), 'the screen says how many are left to pack');
t.check(/inputMode="decimal"/.test(f) && !/pk-tile/.test(f + read('src/apps/store/pack/LineCard.tsx')), 'Short: the count is typed, no tiles');
t.check(/<ItemPhoto /.test(f) && /onError=\{\(\) => setBad\(true\)\}/.test(full) && /no photo yet/.test(full), 'a photo that will not load falls back to the aisle');
t.check(/<FullLine /.test(pk) && !/<LineView|<ShortView/.test(pk), 'the packing page draws it');
process.exit(t.done() ? 1 : 0);
