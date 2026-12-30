#!/usr/bin/env node
'use strict';
/*
 * The console opens on a new, empty shop (found 30 Dec 2026, opening the shop "Telagon": a blank page).
 * A shop whose people are all office roles has a team and nobody who can take the next order; the Staff
 * screen drew its board from the first of that empty list, threw inside renderAll at start, and the whole
 * page stayed blank. And the minute timer for stage alerts ran while the shop was still being chosen.
 *
 * Run: node test/console-empty-shop.test.js   (or: npm test)
 */
const { read, extractFunction, compileScope, createReporter } = require('./_extract');
const t = createReporter('console empty shop');
const src = read('index.html');

const render = extractFunction(src, 'renderStaff', 'index.html');
t.check(/const anyInLine = all\.length && staffInLine\(\)\.length;/.test(render), 'the Staff screen asks whether anybody is in the line for the next order');
t.check(/board\.innerHTML = anyInLine \? staffBoardHTML\(\) : '';/.test(render) && /ptop\.innerHTML = anyInLine \? staffPhoneTopHTML\(\) : '';/.test(render), 'and draws the board and the phone\'s top only then');
for (const f of ['staffBoardHTML', 'staffPhoneTopHTML']) t.check(/const f0 = line\[0\];/.test(extractFunction(src, f, 'index.html')), `${f} still reads the first in line, which is why it must have one`);

// Who is in the line: office roles never are.
const s = compileScope([extractFunction(src, 'staffInLine', 'index.html'), 'var data = { staff: [] }; function __set(x){ data.staff = x; }'], { staffDispatchState: () => ({ rank: 0, key: 'free' }) }, ['staffInLine', '__set']);
s.__set([{ id: 'S1', name: 'Sample Manager', role: 'manager' }, { id: 'S2', name: 'Sample Seller', role: 'sales' }, { id: 'S3', name: 'Sample Books', role: 'accounts' }]);
t.check(s.staffInLine().length === 0, 'a manager, a seller and a bookkeeper: a team, and nobody in the line');
s.__set([{ id: 'S1', name: 'Sample Manager', role: 'manager' }, { id: 'S4', name: 'Sample Packer', role: 'worker' }]);
t.check(s.staffInLine().length === 1, 'one packer: one in the line');

// The alert timer, before any books are read.
const a = compileScope([extractFunction(src, 'runStageAlerts', 'index.html'), 'var data = null;'], { stageAlertSeen: () => { throw new Error('read too far'); } }, ['runStageAlerts']);
let out = null, threw = null;
try { out = a.runStageAlerts(); } catch (e) { threw = e.message; }
t.check(threw === null && Array.isArray(out) && out.length === 0, `with no shop chosen yet the alert timer does nothing${threw ? ' — ' + threw : ''}`);

process.exit(t.done() ? 1 : 0);
