#!/usr/bin/env node
'use strict';
/*
 * The line-up walks (docs/audit/cross-app/LINEUP.md), kept fixed:
 *   H1-1  two people with one first name never read the same in a list of people;
 *   C4-2  the Manager's price keypad keeps the cost in sight.
 */
const path = require('path');
const fs = require('fs');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('line-up names and the price keypad');
const N = require(path.join(ROOT, 'src/core/names.ts'));

const team = ['Akello Grace', 'Akello Byaruhanga', 'Nakato Mary', ''];
t.check(N.nameAmong('Nakato Mary', team) === 'Nakato', 'a first name nobody shares stays short');
t.check(N.nameAmong('Akello Grace', team) === 'Akello Grace' && N.nameAmong('Akello Byaruhanga', team) === 'Akello Byaruhanga', 'a shared first name is said in full, both rows');
t.check(N.nameAmong('akello grace', ['AKELLO B', 'akello grace']) === 'akello grace', 'the case of the letters does not hide a shared name');
const goals = fs.readFileSync(path.join(ROOT, 'src/apps/manager/team/Goals.tsx'), 'utf8');
t.check(/nameAmong\(x\.p\.name, rows\.map/.test(goals), 'Goals names each person through that one rule');
const pad = fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/pricecard.tsx'), 'utf8');
t.check(/· cost \$\{money\(p\.floor\)\}/.test(pad), 'the price keypad says the cost beside "Price, a kg"');

process.exit(t.done() ? 1 : 0);
