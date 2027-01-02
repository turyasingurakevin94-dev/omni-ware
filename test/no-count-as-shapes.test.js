'use strict';
/* A count is said in words in every phone app: never a piece, block or dot per line, order, person, day or week
 * (Kevin, 31 Dec 2026, 1 and 2 Jan 2027). */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const t = createReporter('no count as shapes');
const root = path.join(__dirname, '../src');
const all = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]));
// Not counts: the first password's strength, and grey rows while a page loads.
const ALLOW = ['ui/FirstPassword.tsx', 'apps/sales/customers/new-form.tsx', 'ui/Skeleton.tsx'];
const files = all(path.join(root, 'apps')).concat(all(path.join(root, 'ui'))).filter((f) => /\.tsx$/.test(f));
const bad = files.filter((f) => !ALLOW.some((a) => f.endsWith(a)) && /Array\.from\(\{ length[^}]*\}, \(_\w*, \w\) => <(i|span) [^>]*\/>/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(root, f));
t.check(!bad.length, 'no row of empty pieces made from a number' + (bad.length ? ': ' + bad.join(', ') : ''));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
t.check(/many && <Tally/.test(read('apps/buyer/orders/List.tsx')), 'Buyer, Checking: "2 Not found · 4 Found"');
t.check(/weeksTone\(r\.weeksLeft\)\}>\{weeks\}/.test(read('apps/manager/orders/Stock.tsx')), 'Manager, restock: "3 weeks left", in its colour');
t.check(/days'\} old/.test(read('apps/accounts/owed/One.tsx')), 'Accounts, who owes: how old the oldest bill is, and when credit stops');
t.check(/Usually every/.test(read('apps/sales/customers/list-bodies.tsx')), 'Sales, gone quiet: "Usually every 14 days · now 58 days"');
process.exit(t.done() ? 1 : 0);
