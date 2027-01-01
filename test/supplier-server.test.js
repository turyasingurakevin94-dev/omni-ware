#!/usr/bin/env node
'use strict';
/*
 * The Supplier app's two doors, run with a stand-in for the database and the network:
 *   supplier-portal   the new actions (docs/spec/04 section 2): thin, and always for the session's own supplier
 *   push-send         a row for a supplier goes to that supplier's phones, by Web Push or FCM, with its button
 * The rules behind them are run on a real database by test/supplier-day-db.test.js.
 *
 * Run: node test/supplier-server.test.js   (or: npm test)
 */
const crypto = require('crypto');
const esbuild = require('esbuild');
const { read, createReporter } = require('./_extract');

const t = createReporter('the Supplier app’s server doors');
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');

/** A function's file, as Deno would serve it. tables: rows by table; rpc: answers by name; net: fetch. */
function serve(file, { env = {}, tables = {}, rpc = {}, net, webpush = {} }) {
  const writes = [], rpcs = [];
  class Q {
    constructor(table) { this.table = table; this.op = 'select'; this.where = {}; }
    select() { return this; }
    order() { return this; }
    limit() { return this; }
    not() { return this; }
    eq(c, v) { this.where[c] = v; return this; }
    in(c, v) { this.where[c] = v; return this; }
    update(b) { this.op = 'update'; this.body = b; return this; }
    insert(b) { this.op = 'insert'; this.body = b; return this; }
    upsert(b, o) { this.op = 'upsert'; this.body = b; this.on = o && o.onConflict; return this; }
    delete() { this.op = 'delete'; return this; }
    run() {
      if (this.op !== 'select') writes.push({ op: this.op, table: this.table, where: this.where, body: this.body, on: this.on });
      if (this.op !== 'select' && this.op !== 'update') return { data: null, error: null };
      const rows = (tables[this.table] || []).filter((r) => Object.entries(this.where).every(([c, v]) => (Array.isArray(v) ? v.includes(r[c]) : r[c] === v)));
      // One statement, as the database does it: only the rows that match now, and which they were.
      if (this.op === 'update') { rows.forEach((x) => Object.assign(x, this.body)); return { data: rows.map((x) => ({ ...x })), error: null }; }
      return { data: this.one ? (rows[0] ? { ...rows[0] } : null) : rows.map((x) => ({ ...x })), error: null };
    }
    maybeSingle() { this.one = true; return this; }
    then(ok, no) { return Promise.resolve(this.run()).then(ok, no); }
  }
  const stored = [], bucket = (name) => ({ upload: async (path, bytes, o) => { stored.push([name, path, bytes.length, o.contentType]); return { error: null }; }, getPublicUrl: (path) => ({ data: { publicUrl: `http://db/storage/v1/object/public/${name}/${path}` } }) });
  const admin = { storage: { from: bucket }, from: (x) => new Q(x), rpc: async (name, args) => { rpcs.push([name, args]); return { data: typeof rpc[name] === 'function' ? rpc[name](args) : rpc[name], error: null }; } };
  let handler = null;
  const Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'k', ...env })[k] }, serve: (h) => { handler = h; } };
  const js = esbuild.transformSync(read(file).replace(/^import .*$/gm, ''), { loader: 'ts', format: 'cjs' }).code;
  new Function('Deno', 'createClient', 'webpush', 'fetch', 'module', 'console', js)(Deno, () => admin, { setVapidDetails() {}, ...webpush }, net || (async () => { throw new Error('no network'); }), { exports: {} }, { ...console, log() {}, warn() {}, error() {} });
  const post = async (body) => { const r = await handler(new Request('http://x', { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
  return { post, writes, rpcs, stored };
}

(async () => {
  /* ---- supplier-portal ---- */
  const tables = { supplier_sessions: [{ id: 5, shop_id: 'H', supplier_id: 'S1', token_hash: sha('tok'), expires_at: '2999-01-01', revoked_at: null }], supplier_accounts: [{ shop_id: 'H', supplier_id: 'S1', status: 'active' }] };
  const portal = (rpc = {}, env = { VAPID_PUBLIC_KEY: 'PUB' }) => serve('supabase/functions/supplier-portal/index.ts', { tables, rpc, env });
  const mine = { shopId: 'H', token: 'tok' };
  for (const action of ['day', 'say', 'photo', 'subscribe', 'unsubscribe']) {
    const p = portal({ supplier_day: {}, supplier_say: {} }), r = await p.post({ action, shopId: 'H', token: 'other' });
    same([r.status, p.rpcs.length, p.writes.length], [401, 0, 0], `${action} needs the supplier’s own session`);
  }
  let p = portal({ supplier_day: { today: '2026-10-17' } });
  same((await p.post({ action: 'day', ...mine, supplierId: 'S2' })).body, { today: '2026-10-17', pushKey: 'PUB' }, 'day: the database’s object, with the web push key');
  same(p.rpcs, [['supplier_day', { p_shop: 'H', p_supplier: 'S1' }]], 'for the session’s supplier, whatever the body says');
  same((await portal({ supplier_day: { today: 'x' } }, {}).post({ action: 'day', ...mine })).body, { today: 'x' }, 'and no key when there is none');
  p = portal({ supplier_say: (a) => (a.p_say.kind === 'ready' ? { ok: true, day: { today: 'x' } } : { error: 'Denis has set off', code: 'moved' }) });
  same(await p.post({ action: 'say', ...mine, key: 'k', kind: 'ready' }), { status: 200, body: { ok: true, day: { today: 'x', pushKey: 'PUB' } } }, 'say: done, with the day after it');
  same(await p.post({ action: 'say', ...mine, key: 'k', kind: 'answer' }), { status: 409, body: { error: 'Denis has set off', code: 'moved' } }, 'or refused in plain words, with its code');
  // A photo of an item they offer (0220): a JPEG, into their shop's own folder; an offer carries only such a link.
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString('base64');
  p = portal({ supplier_say: { ok: true, day: {} } });
  const pic = await p.post({ action: 'photo', ...mine, image: jpg });
  t.check(/^http:\/\/db\/storage\/v1\/object\/public\/product-images\/H\/offer-[a-z0-9-]+\.jpg$/.test(pic.body.url) && p.stored[0][2] === 6, `photo: kept in the shop's folder, its link back (${pic.body.url})`);
  same([(await p.post({ action: 'photo', ...mine, image: Buffer.from('<svg>').toString('base64') })).status, (await p.post({ action: 'photo', ...mine })).status, (await p.post({ action: 'photo', ...mine, image: 'A'.repeat(2000001) })).status, p.stored.length], [400, 400, 400, 1], 'what is no JPEG, or too big, is not kept');
  await p.post({ action: 'say', ...mine, key: 'k', kind: 'offer', photo: pic.body.url }); await p.post({ action: 'say', ...mine, key: 'k', kind: 'offer', photo: 'https://elsewhere/a.jpg' });
  same(p.rpcs.map((x) => x[1].p_say.photo || null), [pic.body.url, null], 'an offer keeps our photo, never a link to somewhere else');
  p = portal({ supplier_open_who: (a) => (a.p_code === 'good' ? { name: 'Namanve Sheets' } : null), supplier_open: (a) => (a.p_code === 'good' ? { ok: true, token: 'T' } : { error: 'This link is old. Ask for a new one', code: 'gone' }) });
  same([(await p.post({ action: 'who', code: 'good' })).body, (await p.post({ action: 'who', code: 'bad' })).status], [{ name: 'Namanve Sheets' }, 404], 'who: whose link it is, with no session');
  same([(await p.post({ action: 'open', code: 'good', deviceId: 'd' })).body.token, (await p.post({ action: 'open', code: 'old', deviceId: 'd' })).status], ['T', 409], 'open: the link for a session, or it is old');
  p = portal();
  await p.post({ action: 'ask_pin', code: 'abc' });
  same([p.writes[0].table, p.writes[0].where, Object.keys(p.writes[0].body)], ['supplier_accounts', { open_hash: sha('abc'), status: 'active' }, ['pin_requested_at']], 'ask_pin from an old link finds them by its hash');
  p = portal();
  const WEB = { platform: 'web', endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'P', auth: 'A' };
  await p.post({ action: 'subscribe', ...WEB, ...mine });
  same([p.writes[1].on, p.writes[1].body.supplier_id, p.writes[1].body.session_id, p.writes[1].body.auth_key], ['endpoint', 'S1', 5, 'A'], 'subscribe: this browser, for this supplier and this session');
  same((await p.post({ action: 'subscribe', ...mine, ...{ ...WEB, endpoint: 'https://10.0.0.1/x' } })).status, 400, 'an address that is no browser’s push service is not kept');
  same((await p.post({ action: 'subscribe', ...mine, platform: 'android' })).status, 400, 'and the session’s token is never taken for the phone’s');
  p = portal();
  await p.post({ action: 'subscribe', ...mine, platform: 'android', pushToken: 'FT' });
  same([p.writes[1].on, p.writes[1].body.push_token, p.writes[1].body.endpoint], ['push_token', 'FT', null], 'the phone app’s own token');
  p = portal();
  await p.post({ action: 'signout', ...mine });
  t.check(p.writes.some((w) => w.op === 'delete' && w.table === 'supplier_push_subscriptions' && w.where.session_id === 5), 'signing out takes this phone’s pushes away');

  /* The PIN: twenty guesses at one moment are five tries, not twenty */
  const acc = { shop_id: 'H', supplier_id: 'S1', phone: '700000201', status: 'active', pin_hash: 'x'.repeat(64), pin_expires_at: '2999-01-01', pin_attempts: 0 };
  const pin = serve('supabase/functions/supplier-portal/index.ts', { tables: { supplier_accounts: [acc], suppliers: [{ shop_id: 'H', id: 'S1', name: 'Namanve Sheets' }] } });
  const guess = (n) => pin.post({ action: 'verify', shopId: 'H', phone: '0700 000 201', pin: String(1000 + n), deviceId: 'd' });
  const tries = await Promise.all(Array.from({ length: 20 }, (_x, n) => guess(n)));
  same([tries.filter((x) => x.status === 401).map((x) => x.body.triesLeft).sort(), tries.filter((x) => x.status === 429).length, acc.pin_attempts], [[0, 1, 2, 3, 4], 15, 5], 'twenty PINs guessed at once: five are looked at, the rest are locked out');

  /* ---- push-send ---- */
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const FCM = JSON.stringify({ project_id: 'demo', client_email: 'a@b', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }), VAPID = { VAPID_PUBLIC_KEY: 'PUB', VAPID_PRIVATE_KEY: 'PRIV' };
  const row = { id: 9, shop_id: 'H', kind: 'supplier.ask', title: 'Denis asks', body: '2 items · 2,520,000', to_supplier: 'S1', ref: { ref: 'R1', notice: { secret: 1 }, table: 'saved_quotes', orderId: 88550 }, delivered: [], actions: [{ id: 'yes', label: 'Yes · all 2' }] };
  const phones = [{ id: 1, shop_id: 'H', supplier_id: 'S1', platform: 'web', endpoint: 'https://e1', p256dh: 'P', auth_key: 'A' }, { id: 2, shop_id: 'H', supplier_id: 'S1', platform: 'web', endpoint: 'https://gone', p256dh: 'P', auth_key: 'A' },
    { id: 3, shop_id: 'H', supplier_id: 'S1', platform: 'android', push_token: 'T3' }, { id: 4, shop_id: 'H', supplier_id: 'S2', platform: 'web', endpoint: 'https://other', p256dh: 'P', auth_key: 'A' }, { id: 6, shop_id: 'H', supplier_id: 'S1', platform: 'android', push_token: 'T6', app_build: 3 }];
  const agentPhones = [{ id: 1, shop_id: 'H', agent_id: 'A1', platform: 'web', endpoint: 'https://a1', p256dh: 'P', auth_key: 'A' }, { id: 2, shop_id: 'H', agent_id: 'A1', platform: 'android', push_token: 'AT' },
    { id: 3, shop_id: 'H', agent_id: 'A2', platform: 'web', endpoint: 'https://a2', p256dh: 'P', auth_key: 'A' }, { id: 4, shop_id: 'X', agent_id: 'A1', platform: 'web', endpoint: 'https://elsewhere', p256dh: 'P', auth_key: 'A' }, { id: 5, shop_id: 'H', agent_id: 'A1', platform: 'ios', push_token: 'APN' }];
  const send = async (env, rows = [row], google = true) => {
    const web = [], fcm = [];
    const f = serve('supabase/functions/push-send/index.ts', { env, tables: { supplier_push_subscriptions: phones, agent_push_subscriptions: agentPhones }, rpc: { ow_push_claim: rows, ow_push_recipients: [], supplier_phones: (a) => phones.filter((x) => x.shop_id === a.p_shop && x.supplier_id === a.p_supplier) },
      webpush: { sendNotification: async (to, body) => { web.push([to, JSON.parse(body)]); if (/gone/.test(to.endpoint)) throw Object.assign(new Error('gone'), { statusCode: 410 }); } },
      net: async (url, o) => { if (/oauth2/.test(url)) return google ? new Response(JSON.stringify({ access_token: 'x' })) : new Response('{}', { status: 503 }); fcm.push(JSON.parse(o.body).message); return new Response('{}'); } });
    const r = await f.post({});
    return { r, web, fcm, writes: f.writes, rpcs: f.rpcs };
  };
  let s = await send({ ...VAPID, FIREBASE_SERVICE_ACCOUNT_JSON: FCM });
  same(s.web.map((x) => x[0].endpoint), ['https://e1', 'https://gone'], 'a supplier’s row goes to their own browsers, never another’s');
  same(s.web[0][1], { title: 'Denis asks', body: '2 items · 2,520,000', kind: 'supplier.ask', ref: 'R1', actions: [{ id: 'yes', label: 'Yes · all 2' }] }, 'with its button and only named fields: no order number, whatever the row holds');
  same(s.fcm.map((m) => [m.token, !!m.notification, m.data.ref, m.data.orderId || null, m.data.actions || null]), [['T3', true, 'R1', null, null], ['T6', false, 'R1', null, '[{"id":"yes","label":"Yes · all 2"}]']], 'and to the phone app: plain, or with the button where it can draw one');
  t.check(s.writes.some((w) => w.op === 'delete' && w.table === 'supplier_push_subscriptions' && w.where.id === 2), 'a browser that let go is dropped');
  const done = s.writes.find((w) => w.table === 'push_outbox').body;
  same([done.delivered.slice().sort(), done.sent_to, done.last_error], [[1, 3, 6], 3, null], 'and the row is sent');
  same(s.rpcs.some(([n]) => n === 'ow_push_recipients'), false, 'the shop’s own people are not asked for');
  same(s.rpcs[1], ['supplier_phones', { p_shop: 'H', p_supplier: 'S1' }], 'its phones are only those still signed in (supplier_phones, 0199)');
  s = await send(VAPID);
  same([s.web.length, s.fcm.length, s.r.body.ok], [2, 0, true], 'web push alone reaches the browsers');
  const outbox = (x) => x.writes.filter((w) => w.table === 'push_outbox').map((w) => [w.where.id, w.body]);
  same(outbox(s).map(([id, b]) => [id, b.delivered, 'sent_at' in b, 'claimed_at' in b, b.last_error]), [[9, [1], false, false, 'FCM refused: no FCM sign-in, no FCM sign-in']], 'but a phone app it could not reach is no "sent": the row waits');
  // Google's sign-in fails for a moment, with web push set up too.
  const shopRow = { id: 10, shop_id: 'H', kind: 'order.new', title: 'New order', body: '', to_user: 'U1', to_supplier: null, ref: {}, delivered: [], tries: 1 };
  s = await send({ ...VAPID, FIREBASE_SERVICE_ACCOUNT_JSON: FCM }, [shopRow, row], false);
  same([s.r.status, outbox(s).map(([id]) => id), s.web.length], [500, [9], 2], 'a failed FCM sign-in leaves the shop’s rows claimed, untouched, and still sends to browsers');
  s = await send(VAPID, [shopRow]);
  same(outbox(s), [[10, { claimed_at: null, tries: 0 }]], 'with no FCM set up at all, a shop row uses up no try');
  s = await send({ FIREBASE_SERVICE_ACCOUNT_JSON: FCM });
  same([s.web.length, s.fcm.length], [0, 2], 'and so is FCM alone');

  // An agent's row (0214; 0194 and 0197 wrote them before, and they reached nobody).
  const ready = { id: 11, shop_id: 'H', kind: 'agent.ready', title: '#0704 is ready to collect', body: 'Web', to_user: 'U9', to_supplier: null, ref: { table: 'saved_quotes', id: 704, agentId: 'A1' }, delivered: [], tries: 1 };
  s = await send({ ...VAPID, FIREBASE_SERVICE_ACCOUNT_JSON: FCM }, [ready]);
  same(s.web.map((x) => x[0].endpoint), ['https://a1'], 'an agent’s row goes to that agent’s own browser, in that shop only');
  same(s.web[0][1], { title: '#0704 is ready to collect', body: 'Web', kind: 'agent.ready', open: 'order:704', url: '/agent.html?open=order%3A704', tag: 'agent.ready:11' }, 'and opens on the order');
  same(s.fcm.map((m) => [m.token, m.data.open]), [['AT', 'order:704']], 'and to their phone app; an Apple token is not sent to Google');
  same(s.rpcs.some(([n]) => n === 'ow_push_recipients'), false, 'the shop’s own people are not asked for');
  same(outbox(s).map(([id, b]) => [id, b.sent_to, b.last_error]), [[11, 2, null]], 'and the row is sent');
  s = await send({ ...VAPID, FIREBASE_SERVICE_ACCOUNT_JSON: FCM }, [{ ...ready, ref: { ...ready.ref, quiet: true } }]);
  same([s.web.length, s.fcm.length, outbox(s)[0][1].last_error], [0, 0, null], 'a quiet one buzzes nobody');

  // The live VAPID_SUBJECT is a bare email address (29 Dec 2026); web-push refuses one, and no browser was ever reached.
  for (const [given, want] of [['shop@example.com', 'mailto:shop@example.com'], ['mailto:shop@example.com', 'mailto:shop@example.com'], ['https://shop.example.com', 'https://shop.example.com'], ['', 'mailto:owner@omni-ware.app']]) {
    let got = '';
    serve('supabase/functions/push-send/index.ts', { env: { ...VAPID, VAPID_SUBJECT: given }, webpush: { setVapidDetails: (x) => { got = x; } } });
    same(got, want, `the contact address "${given}" is one web push takes`);
  }

  // The web push code is agent-nudge's, copied (functions are deployed one file at a time): the copies stay one.
  const nudge = read('supabase/functions/agent-nudge/index.ts'), ps = read('supabase/functions/push-send/index.ts');
  ['import webpush from "npm:web-push@3.6.7";', 'const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";', 'const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";', 'const vapidSubject = (Deno.env.get("VAPID_SUBJECT") || "owner@omni-ware.app").trim();', 'const VAPID_SUBJECT = /^(mailto|https):/i.test(vapidSubject) ? vapidSubject : `mailto:${vapidSubject}`;',
    'if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {\n  try { webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY); }', '{ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },', '{ TTL: 6 * 3600 },'].forEach((line) => {
    t.check(nudge.includes(line) && ps.includes(line), `push-send and agent-nudge both have: ${line.split('\n')[0].slice(0, 60)}`);
  });

  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
