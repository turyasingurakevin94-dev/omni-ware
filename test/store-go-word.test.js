#!/usr/bin/env node
'use strict';
/* C5-2: the gate said "Paid" of every order the money did not hold, a credit sale's too. Run: node test/store-go-word.test.js */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('store go word');
const { goWord } = require(path.join(ROOT, 'src/core/store/yard.ts'));
t.check(goWord({ paidAt: 1, letGo: null }) === 'Paid', 'paid, and the books say when: Paid');
t.check(goWord({ paidAt: null, letGo: { decision: 'release' } }) === 'On credit', 'the Manager let it go: On credit');
t.check(goWord({ paidAt: null, letGo: { decision: 'cash' } }) === 'Can go' && goWord({ paidAt: null, letGo: null }) === 'Can go', 'not held and nobody said paid: Can go');
for (const f of ['Gate', 'Road', 'Run']) t.check(!/>Paid<|: 'Paid'/.test(read(`src/apps/store/out/${f}.tsx`)), `${f} has no "Paid" of its own`);
process.exit(t.done() ? 1 : 0);
