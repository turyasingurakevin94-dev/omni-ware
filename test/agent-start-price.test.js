#!/usr/bin/env node
'use strict';
/*
 * The price an agent's line starts at (Ag-2). It was the client's last price even
 * when the shop now charges more, so a basket stood ready to send at a loss.
 * Run: node test/agent-start-price.test.js   (or: npm test)
 */
const { read, extractFunction, compileScope, createReporter } = require('./_extract');
const t = createReporter('agent start price');
const src = read('agent.html');
const { startPrice } = compileScope([extractFunction(src, 'startPrice', 'agent.html')], {}, ['startPrice']);
t.check(startPrice(45000, 47700, 47700) === 47700, 'the shop now charges more than last time: the shop\'s price');
t.check(startPrice(50000, 47700, 46350) === 50000, 'last time is above what the shop charges: last time');
t.check(startPrice(46350, 47700, 46350) === 46350, 'last time is exactly what the shop charges: kept, it is no loss');
t.check(startPrice(0, 47700, 46350) === 47700, 'never bought: the shop\'s own price');
t.check(startPrice(0, 0, 45000) === 45000 && startPrice(null, null, null) === 0, 'no shop\'s price: what the shop charges, else nothing');
t.check(!/lastRateFor\([^\n]*\) \|\| Number\(/.test(src), 'no screen falls back to the last price by itself');
t.check((src.match(/startPrice\(/g) || []).length === 6, 'the basket, the change sheet and the add-on all start from the one rule');
t.done();
