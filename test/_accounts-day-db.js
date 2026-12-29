'use strict';
/*
 * A local database behind the few supabase-js calls the Accounts source makes (accounts-day-db.test.js), asked over
 * one psql session the way PostgREST asks: each call its own transaction, as role `authenticated`, with the login in
 * request.jwt.claim.sub, a function's arguments read by json_to_record. So grants and row security are in force.
 *
 * The clock is the test's: pg_catalog.now() is swapped, in this database only, for one that reads the setting ow.now,
 * and Date.now() for the same moment. The day is the canvases' Saturday, and "tomorrow" is a line of test.
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const here = (...p) => path.join(__dirname, ...p);
const lit = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const col = (c) => `"${String(c).replace(/"/g, '""')}"`;

/** Supabase hands every new table and function to the signed-in roles; a migration takes back what it means to. */
const LIKE_SUPABASE = `
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
grant usage on schema storage to authenticated; grant all on storage.objects to authenticated; grant select on storage.buckets to authenticated;
alter table storage.objects enable row level security;
set allow_system_table_mods = on;
alter function pg_catalog.now() rename to now_real;
create function pg_catalog.now() returns timestamptz language sql stable parallel safe as
  $$ select coalesce(nullif(pg_catalog.current_setting('ow.now', true), '')::timestamptz, pg_catalog.now_real()) $$;
`;

/** A fresh database holding every migration, or those `before` one ('0202'). Returns what went wrong, file by file. */
function build(conn, db, before = null) {
  const psql = (to, args, input) => spawnSync('psql', [to, '-qAt', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
  const bad = [], on = `${conn} dbname=${db}`;
  const run = (name, r) => { if (r.status !== 0) bad.push(`${name}: ${(r.stderr || '').trim().split('\n')[0]}`); };
  run('create', psql(conn, ['-c', `drop database if exists ${db}`, '-c', `create database ${db}`]));
  run('shim', psql(on, [], fs.readFileSync(here('fixtures', 'supabase-shim.sql'), 'utf8') + LIKE_SUPABASE));
  const dir = here('..', 'supabase', 'migrations');
  fs.readdirSync(dir).filter((f) => f.endsWith('.sql') && (!before || f < before)).sort().forEach((f) => run(f, psql(on, ['-f', path.join(dir, f)])));
  return bad;
}
const drop = (conn, db) => spawnSync('psql', [conn, '-qAt', '-c', `drop database if exists ${db} with (force)`]);

/** One psql session. ask(sql) runs one statement in a transaction and gives its text, or throws { code, message }. */
function session(conn, db) {
  const p = spawn('psql', [`${conn} dbname=${db}`, '-qAtX', '-v', 'ON_ERROR_STOP=0'], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '', n = 0;
  const waits = [];
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => {
    buf += d;
    while (waits.length) {
      const w = waits[0], at = buf.indexOf(w.end);
      if (at < 0) return;
      const text = buf.slice(0, at), [body, code, message] = text.split(w.mid);
      buf = buf.slice(at + w.end.length + 1); waits.shift();
      if (code.trim() !== '00000') w.no(Object.assign(new Error(message.trim()), { code: code.trim() })); else w.ok(body.replace(/\n$/, ''));
    }
  });
  p.on('close', () => waits.splice(0).forEach((w) => w.no(new Error('the psql session closed'))));
  /** as: a user id (role authenticated), or null: the server's own hand. */
  const ask = (sql, as = null) => new Promise((ok, no) => {
    n += 1;
    const mid = `~~mid${n}~~`, end = `~~end${n}~~`, at = new Date(Date.now()).toISOString();
    waits.push({ ok, no, mid, end });
    const who = as ? `set local role authenticated; set local request.jwt.claim.role = 'authenticated'; set local request.jwt.claim.sub = ${lit(as)};` : '';
    p.stdin.write(`begin; set local ow.now = ${lit(at)}; ${who}\n${sql}\n;\n\\set c :SQLSTATE\n\\set m :LAST_ERROR_MESSAGE\n\\if :ERROR\nrollback;\n\\else\ncommit;\n\\if :ERROR\n\\set c :SQLSTATE\n\\set m :LAST_ERROR_MESSAGE\n\\endif\n\\endif\n\\echo ${mid} :c ${mid} :m\n\\echo ${end}\n`);
  });
  return { ask, end: () => p.stdin.end() };
}

/** "status.eq.open,and(kind.eq.trip_cash,status.eq.done)" as SQL. */
function orSql(text) {
  const parts = []; let depth = 0, cur = '';
  for (const ch of text) { if (ch === ',' && !depth) { parts.push(cur); cur = ''; continue; } if (ch === '(') depth += 1; if (ch === ')') depth -= 1; cur += ch; }
  parts.push(cur);
  return parts.map((x) => {
    const g = /^(and|or)\((.*)\)$/.exec(x);
    if (g) { const inner = orSql(g[2]); return `(${g[1] === 'and' ? inner.split(' or ').join(' and ') : inner})`; }
    const [, c, op, v] = /^([a-z_]+)\.([a-z]+)\.(.*)$/.exec(x);
    return `${col(c)} ${{ eq: '=', gte: '>=', lte: '<=', gt: '>', lt: '<' }[op]} ${lit(v)}`;
  }).join(' or ');
}

/** The client: `who.id` is the login every call is made with. `lose(n)`: the next n answers are lost after they were booked. */
function client(db, users) {
  // `asked`: every request, as the network panel would show it: what, whether it was refused, the bytes that came back.
  const who = { id: null }, calls = [], asked = [];
  let lost = 0;
  const argsOf = new Map();
  const answer = async (run, what = '') => {
    let r;
    try { r = { data: await run(), error: null }; } catch (e) { r = { data: null, error: { code: e.code, message: e.message } }; }
    asked.push({ what, error: r.error, bytes: Buffer.byteLength(JSON.stringify(r.data) || '') });
    if (lost > 0) { lost -= 1; throw new TypeError('Failed to fetch'); }
    return r;
  };
  const json = async (sql) => { const t = await db.ask(sql, who.id); return t === '' ? null : JSON.parse(t); };

  class Query {
    constructor(table) { Object.assign(this, { table, op: 'select', cols: '*', where: [], by: '', max: 1000, body: null, back: false, one: false, count: false, on: null }); }
    select(cols = '*', o) { this.cols = cols; this.back = true; if (o && o.count) this.count = true; return this; }
    insert(body) { this.op = 'insert'; this.body = body; return this; }
    upsert(body, o) { this.op = 'upsert'; this.body = body; this.on = o && o.onConflict; return this; }
    update(body) { this.op = 'update'; this.body = body; return this; }
    f(c, op, v) { this.where.push(`${col(c)} ${op} ${lit(v)}`); return this; }
    eq(c, v) { return this.f(c, '=', v); }
    gt(c, v) { return this.f(c, '>', v); }
    gte(c, v) { return this.f(c, '>=', v); }
    lt(c, v) { return this.f(c, '<', v); }
    neq(c, v) { return this.f(c, '<>', v); }
    in(c, vs) { this.where.push(`${col(c)} in (${vs.map(lit).join(', ') || 'null'})`); return this; }
    or(text) { this.where.push(`(${orSql(text)})`); return this; }
    order(c, o) { this.by += `${this.by ? ', ' : ' order by '}${col(c)} ${o && o.ascending === false ? 'desc' : 'asc'}`; return this; }
    limit(n) { this.max = Math.min(1000, n); return this; }
    range(a, b) { this.skip = a; this.max = Math.min(1000, b - a + 1); return this; }
    maybeSingle() { this.one = true; return this; }
    single() { this.one = true; return this; }
    then(ok, no) { return this.run().then(ok, no); }
    list() {
      // The one embed the source asks for: a member's shop.
      return this.cols.replace(/shops\(([^)]*)\)/, (_m, cs) => `(select row_to_json(s) from (select ${cs} from shops where shops.id = shop_members.shop_id) s) as shops`);
    }
    async run() {
      const w = this.where.length ? ` where ${this.where.join(' and ')}` : '', t = col(this.table);
      let count = null;
      const r = await answer(async () => {
        if (this.op === 'select') {
          if (this.count) count = Number(await db.ask(`select count(*) from ${t}${w}`, who.id));
          return (await json(`select coalesce(json_agg(x), '[]') from (select ${this.list()} from ${t}${w}${this.by} limit ${this.max}${this.skip ? ` offset ${this.skip}` : ''}) x`));
        }
        const rows = [].concat(this.body).map((x) => JSON.parse(JSON.stringify(x))), keys = [...new Set(rows.flatMap((x) => Object.keys(x)))], cs = keys.map(col).join(', ');
        const from = `json_populate_recordset(null::${t}, ${lit(JSON.stringify(rows))})`;
        const sql = this.op === 'update'
          ? `update ${t} set ${keys.map((k) => `${col(k)} = b.${col(k)}`).join(', ')} from (select ${cs} from ${from}) b${w.replace(/where "/, `where ${t}."`).replace(/ and "/g, ` and ${t}."`)}`
          : `insert into ${t} (${cs}) select ${cs} from ${from}${this.op === 'upsert' ? ` on conflict (${this.on || 'id'}) do update set ${keys.map((k) => `${col(k)} = excluded.${col(k)}`).join(', ')}` : ''}`;
        if (!this.back) { await db.ask(sql, who.id); return null; }
        const list = this.cols === '*' ? `${t}.*` : this.cols.split(',').map((c) => `${t}.${col(c.trim())}`).join(', ');
        return json(`with x as (${sql} returning ${list}) select coalesce(json_agg(x), '[]') from x`);
      }, `${this.op} ${this.table}`);
      if (this.one && r.data) r.data = r.data[0] || null;
      return { ...r, count };
    }
  }

  const rpc = (fn, args) => answer(async () => {
    const sent = JSON.parse(JSON.stringify(args || {}));
    calls.push([fn, sent]);
    if (!argsOf.has(fn)) {
      argsOf.set(fn, JSON.parse(await db.ask(`select coalesce(json_agg(json_build_object('names', p.proargnames, 'types', (select json_agg(format_type(x, null) order by o) from unnest(p.proargtypes) with ordinality u(x, o)), 'must', p.pronargs - p.pronargdefaults, 'set', p.proretset, 'void', p.prorettype = 'void'::regtype)), '[]') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = ${lit(fn)}`)));
    }
    const keys = Object.keys(sent), f = argsOf.get(fn).filter((x) => { const ns = (x.names || []).slice(0, (x.types || []).length); return keys.every((k) => ns.includes(k)) && ns.slice(0, x.must).every((k) => keys.includes(k)); });
    if (f.length !== 1) throw Object.assign(new Error(`Could not find the function public.${fn}(${keys.join(', ')}) in the schema cache`), { code: f.length ? 'PGRST203' : 'PGRST202' });
    const type = (k) => f[0].types[f[0].names.indexOf(k)];
    const call = `${col(fn)}(${keys.map((k) => `${col(k)} := (select a.${col(k)} from a)`).join(', ')})`;
    const a = `with a as (select * from json_to_record(${lit(JSON.stringify(sent))}) as r(${keys.map((k) => `${col(k)} ${type(k)}`).join(', ') || 'x text'}))`;
    if (f[0].void) { await db.ask(`${a} select ${call}`, who.id); return null; }
    return json(f[0].set ? `${a} select coalesce(json_agg(t), '[]') from ${call} t` : `${a} select to_json(${call})`);
  }, `rpc ${fn}`);

  return {
    who, calls, asked, lose: (n) => { lost = n; },
    from: (table) => new Query(table), rpc,
    storage: { from: (bucket) => ({ upload: (name, _file, _o) => answer(async () => { await db.ask(`insert into storage.objects (bucket_id, name, owner) values (${lit(bucket)}, ${lit(name)}, auth.uid())`, who.id); return { path: name }; }) }) },
    auth: {
      getUser: async () => ({ data: { user: who.id ? { id: who.id, email: users[who.id], user_metadata: {} } : null }, error: null }),
      signInWithPassword: async ({ email }) => { const id = Object.keys(users).find((k) => users[k] === email); if (!id) return { error: { message: 'Invalid login credentials' } }; who.id = id; return { error: null }; },
      signOut: async () => { who.id = null; return { error: null }; },
    },
  };
}

module.exports = { build, drop, session, client, lit };
