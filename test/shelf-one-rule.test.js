#!/usr/bin/env node
'use strict';
/* LINEUP St-50: the Store's Shelf and the Manager's decision read one shelf (src/core/shelf.ts). Run: node test/shelf-one-rule.test.js */
const fs = require('fs'), path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('one shelf rule');
const { shelfOf } = require(path.join(ROOT, 'src/core/shelf.ts'));
const o = (...lines) => ({ lines: lines.map(([key, pickStatus, pickedQty]) => ({ key, pickStatus, pickedQty })) });
t.check(shelfOf(100, [o(['N', 'done', 6], ['X', 'done', 9]), o(['N', 'short', 6]), o(['N', null, 41])], 'N') === 88, '100 on the books, 6 + 6 packed and not billed, 41 still to pack: 88 on the shelf');
t.check(shelfOf(3, [o(['N', 'done', 5])], 'N') === 0, 'never below 0');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
t.check(/return shelfOf\(it\.books, /.test(read('src/core/store/shelf.ts')) && /shelf: onShelf\(x, key\)/.test(read('src/core/manager/supabase/asks.ts')) && /=> shelfOf\(x\.pb\.stock/.test(read('src/core/manager/supabase/asks.ts')), 'the Store and the Manager both use it');
process.exit(t.done() ? 1 : 0);
