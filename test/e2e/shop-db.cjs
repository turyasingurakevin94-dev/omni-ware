'use strict';
/*
 * The test shop's books, read by SQL for test/manager-testshop.test.js (tools/test-shop/README.md):
 *   - up()       Postgres at host=/var/tmp/owshop port=5498 dbname=shop answers, and the front door :54321 serves
 *   - setup()    bash tools/test-shop/setup.sh: the shop from nothing, seeded (about 10 s)
 *   - sql(q)     one query as postgres, its rows as text; json(q) for a query that returns one json value
 *   - snap()     every public table, row by primary key (installed in a scratch schema `e2e`, outside public)
 *   - diff(a, b) what moved between two snaps: per table, the rows put in, taken out and changed
 *                (by column; a jsonb column by its top-level keys), as test-shop-1.md's tester listed them
 */
const fs = require('fs');
const net = require('net');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PG = process.env.SHOP_PG || 'host=/var/tmp/owshop port=5498 user=postgres dbname=shop';
const DOOR_PORT = 54321;
const SHOP = '5a000000-0000-0000-0000-000000000001';
/** The cast's logins (tools/test-shop/README.md). */
const U = {
  joseph: 'a0000000-0000-0000-0000-000000000001', ruth: 'a0000000-0000-0000-0000-000000000002', esther: 'a0000000-0000-0000-0000-000000000003',
  moses: 'a0000000-0000-0000-0000-000000000004', denis: 'a0000000-0000-0000-0000-000000000005', musa: 'a0000000-0000-0000-0000-000000000006',
  joy: 'a0000000-0000-0000-0000-000000000007', grace: 'a0000000-0000-0000-0000-000000000008', brian: 'a0000000-0000-0000-0000-000000000009',
  faith: 'a0000000-0000-0000-0000-00000000000a',
};

function sql(q) {
  return execFileSync('psql', [PG, '-AtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 }).trim();
}
const json = (q) => { const t = sql(q); return t ? JSON.parse(t) : null; };
/** Rows of a query as objects. */
const rows = (q) => json(`select coalesce(json_agg(to_json(x)), '[]') from (${q}) x`);

function portOpen(port) {
  return new Promise((ok) => {
    const s = net.connect(port, '127.0.0.1');
    s.setTimeout(1500);
    s.on('connect', () => { s.destroy(); ok(true); });
    s.on('error', () => ok(false));
    s.on('timeout', () => { s.destroy(); ok(false); });
  });
}

/** Why the test shop cannot be used here, or null when it answers. */
async function down() {
  try { sql('select 1'); } catch (e) { return `Postgres does not answer at ${PG}`; }
  if (!(await portOpen(DOOR_PORT))) return `nothing serves :${DOOR_PORT} (tools/test-shop/serve.cjs)`;
  return null;
}

const SNAP_FN = `
create schema if not exists e2e;
create or replace function e2e.snap() returns jsonb language plpgsql as $f$
declare t record; out jsonb := '{}'; part jsonb; k text;
begin
  for t in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' order by c.relname loop
    select string_agg(format('coalesce(%I::text, '''')', a.attname), ' || ''|'' || ' order by array_position(i.indkey::int2[], a.attnum))
      into k from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
     where i.indrelid = t.oid and i.indisprimary;
    if k is null then k := 'md5(x::text)'; end if;
    execute format('select coalesce(jsonb_object_agg(%s, to_jsonb(x)), ''{}'') from public.%I x', k, t.relname) into part;
    if part <> '{}' then out := out || jsonb_build_object(t.relname, part); end if;
  end loop;
  return out;
end $f$;`;

function setup() {
  execFileSync('bash', [path.join(ROOT, 'tools/test-shop/setup.sh')], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  sql(SNAP_FN);
}

function snap() {
  const f = path.join(require('os').tmpdir(), `ow-snap-${process.pid}.json`);
  execFileSync('psql', [PG, '-AtX', '-v', 'ON_ERROR_STOP=1', '-o', f, '-c', 'select e2e.snap()'], { stdio: 'ignore' });
  const v = JSON.parse(fs.readFileSync(f, 'utf8'));
  fs.unlinkSync(f);
  return v;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/**
 * What moved: [{ table, key, op: 'insert' | 'delete' | 'update', cols: ['payload.items', 'status', …], row, was }].
 * A jsonb object column is told by its top-level keys (payload.creditCheck); updated_at-style stamps count too.
 */
function diff(a, b) {
  const out = [];
  for (const table of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[table] || {}, y = b[table] || {};
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const was = x[key], now = y[key];
      if (was && !now) { out.push({ table, key, op: 'delete', cols: [], row: null, was }); continue; }
      if (!was && now) { out.push({ table, key, op: 'insert', cols: [], row: now, was: null }); continue; }
      if (same(was, now)) continue;
      const cols = [];
      for (const c of new Set([...Object.keys(was), ...Object.keys(now)])) {
        if (same(was[c], now[c])) continue;
        if (isObj(was[c]) && isObj(now[c])) {
          for (const k of new Set([...Object.keys(was[c]), ...Object.keys(now[c])])) if (!same(was[c][k], now[c][k])) cols.push(`${c}.${k}`);
        } else cols.push(c);
      }
      out.push({ table, key, op: 'update', cols, row: now, was });
    }
  }
  return out;
}

/** One line per change, for a failure message. */
const say = (d) => d.map((c) => `${c.op} ${c.table}[${c.key}]${c.cols.length ? ' ' + c.cols.join(',') : ''}`).join('; ');

module.exports = { ROOT, PG, SHOP, U, sql, json, rows, down, setup, snap, diff, say };
