'use strict';
/* The Buyer app says how lines, suppliers and asks stand in words, never as a bar of pieces (Kevin, 31 Dec 2026, 2 Jan 2027). */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const t = createReporter('buyer no bars');
const dir = path.join(__dirname, '../src/apps/buyer');
const all = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]));
const src = all(dir).filter((f) => /\.tsx$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
t.check(!/<SplitBar|<Strip |-segs"|-dots"/.test(src), 'no bar or row of dots with a piece per line, supplier or ask');
t.check(/many && <Tally/.test(src) && /<Tally navy/.test(src), 'Checking and the order say "2 Not found · 4 Found"');
process.exit(t.done() ? 1 : 0);
