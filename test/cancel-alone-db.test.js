#!/usr/bin/env node
'use strict';
/*
 * Sales cancels its own order alone while nothing is paid and nothing is bought (0218; Kevin, 1 Jan 2027).
 *   1. The one rule the button reads (src/core/orders.ts cancelsAlone), and the decision-rights row.
 *   2. A REAL database, when OW_PG names one: every migration, then the orders of cancel-ask-scenario.sql.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/cancel-alone-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('Sales cancels alone (0218)');
const out = path.join(os.tmpdir(), 'ow-cancel-alone.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/orders.ts')], bundle: true, platform: 'node', outfile: out });
const { cancelsAlone } = require(out);
const o = (x) => ({ id: 1, placedBy: 'me', paid: 0, stage: 'checking', lines: [{ from: 'supplier', state: 'waiting', qty: 1 }], ...x });
t.check(cancelsAlone(o({}), 'me') && cancelsAlone(o({ stage: 'buying' }), 'me') && cancelsAlone(o({ stage: 'packing', lines: [{ from: 'shelf', state: 'packed', qty: 1 }] }), 'me'), 'hers, nothing paid, nothing bought: alone');
t.check(!cancelsAlone(o({}), 'brian') && !cancelsAlone(o({ paid: 5 }), 'me') && !cancelsAlone(o({ stage: 'road' }), 'me') && !cancelsAlone(o({ invoiced: true }), 'me')
  && !cancelsAlone(o({ stage: 'packing', lines: [{ from: 'supplier', state: 'came', qty: 1 }] }), 'me'), 'someone else\'s, paid, on the road, billed or bought in: asked of the Manager');
t.check(/\| 0218 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0218');

const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_cancel_alone_test', S = "'11111111-1111-1111-1111-111111111111'", u = (x) => `set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${x}';`;
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
const twice = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, '0218_sales_cancels_alone.sql')]);
t.check(!failed.length && twice.status === 0, `every migration applied, 0218 twice ${failed.join('; ')} ${twice.stderr.slice(0, 200)}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the orders went in');
// Each step runs as that login; the answer is the function's own, or its error code.
const as = (who, sql) => { const r = onDb(['-qAt', '-v', 'VERBOSITY=sqlstate'], `set role authenticated;\n${u(who)}\n${sql};`); return r.stderr.trim() ? r.stderr.trim().split(/\s+/).pop() : r.stdout.trim(); };
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();
const ask = (id) => `select ask_cancel(${S}, ${id}, 'Changed their mind') ->> 'status'`;
t.check(as('d', ask(801)) === 'accepted' && sees('select status, voided from saved_quotes where id = 801') === 'cancelled|t', 'Checking, nothing paid: cancelled at once');
t.check(sees("select payload ->> 'cancelWhy', payload -> 'stageLog' -> -1 ->> 'by' from saved_quotes where id = 801") === 'Changed their mind|sales', 'why and who are kept');
t.check(sees("select count(*) from decision_log where task = 'order.cancel' and what like 'Cancelled order #801%' and by = '00000000-0000-0000-0000-00000000000d'") === '1', 'the owner\'s log has it once, by her');
t.check(sees('select count(*) from cancel_asks') === '0', 'the Manager is asked nothing');
t.check(as('d', ask(802)) === 'sent' && sees('select status from saved_quotes where id = 802') === 'preparing', '35,000 paid: asked, still live');
t.check(as('d', ask(807)) === 'sent', 'on the road: asked');
t.check(as('d', ask(810)) === 'sent', 'on a buying trip: asked');
t.check(as('d', ask(803)) === '42501', 'someone else\'s order: refused');
t.check(as('d', `select cancel_order(${S}, 802, 'x', 'refund', 'cash')`) === '42501', 'cancel_order itself still refuses her a paid order');
t.check(as('c', `select cancel_order(${S}, 808, 'x')`) === '42501', 'the Buyer still cannot cancel');
t.check(as('d', "update saved_quotes set status = 'cancelled', voided = true where id = 808") === '42501', 'nor can she by saving the row herself');
t.check(as('d', 'select ow_cancels_alone(q) from saved_quotes q where id = 808') === '42501', 'the rule is not called from outside');
t.check(as('b', `select cancel_order(${S}, 808, 'Entered twice') ->> 'status'`) === 'cancelled', 'the Manager cancels as before');
sees("update saved_quotes set status = 'preparing' where id = 809");
t.check(as('d', ask(809)) === 'accepted' && Number(sees("select count(*) from push_outbox where kind = 'order.cancelled'") || 0) >= 1, 'in Packing: cancelled, and the yard is told to stop');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
