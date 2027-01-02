#!/usr/bin/env node
'use strict';
/*
 * The hire's one-time sign-in link, made by invite-worker and opened by staff-link.html (`link: true`, docs/spec/04-screens-owner-data.md section 2), run with a stand-in
 * for the database, the auth server and the network: who may ask, whose login it can be, and that a WhatsApp preview
 * does not use the link up. The email invite beside it is test/invite-functions.test.js.
 *
 * Run: node test/owner-link.test.js   (or: npm test)
 */
const esbuild = require('esbuild');
const { read, createReporter } = require('./_extract');

const t = createReporter('the hire’s sign-in link');
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const TOKEN = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';

function serve({ role = 'owner', staff, members = [], users = {}, raced = false }) {
  const did = [], logs = [];
  const tables = { staff: [{ shop_id: 'H', id: 'W1', user_id: null, role: 'sales', name: 'Allan Mugisha', ...staff }], shop_members: members };
  class Q {
    constructor(table) { this.table = table; this.op = 'select'; this.where = {}; }
    select() { return this; }
    eq(c, v) { this.where[c] = v; return this; }
    is(c, v) { this.where[c] = v; return this; }
    in() { return this; }
    insert(b) { this.op = 'insert'; this.body = b; return this; }
    update(b) { this.op = 'update'; this.body = b; return this; }
    delete() { this.op = 'delete'; return this; }
    maybeSingle() { this.one = true; return this; }
    run() {
      if (this.op !== 'select') did.push(`${this.op} ${this.table}`);
      if (this.op === 'insert') { tables[this.table].push(this.body); return { data: null, error: null }; }
      const rows = tables[this.table].filter((r) => Object.entries(this.where).every(([c, v]) => r[c] === v));
      if (this.op === 'update') { if (raced) return { data: [], error: null }; rows.forEach((x) => Object.assign(x, this.body)); }
      return { data: this.one ? rows[0] || null : rows, error: null };
    }
    then(ok, no) { return Promise.resolve(this.run()).then(ok, no); }
  }
  const asked = [];
  const auth = { admin: {
    getUserById: async (id) => ({ data: { user: users[id] }, error: null }),
    generateLink: async (x) => { asked.push(x); return { data: { user: { id: staff && staff.user_id ? staff.user_id : 'NEW' }, properties: { hashed_token: TOKEN } }, error: null }; },
    deleteUser: async (id) => { did.push(`delete user ${id}`); return { error: null }; },
    inviteUserByEmail: async () => { did.push('emailed'); return { data: { user: { id: 'NEW' } }, error: null }; },
  } };
  const caller = { rpc: async (name) => ({ data: name === 'is_shop_owner' ? role === 'owner' : ['owner', 'admin'].includes(role), error: null }) };
  let handler = null;
  const Deno = { env: { get: (k) => ({ SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'k', SUPABASE_ANON_KEY: 'a' })[k] }, serve: (h) => { handler = h; } };
  const keep = (...x) => logs.push(JSON.stringify(x));
  const js = esbuild.transformSync(read('supabase/functions/invite-worker/index.ts').replace(/^import .*$/gm, ''), { loader: 'ts', format: 'cjs' }).code;
  new Function('Deno', 'createClient', 'module', 'console', js)(Deno, (_u, k) => (k === 'k' ? { from: (x) => new Q(x), auth } : caller), { exports: {} }, { log: keep, warn: keep, error: keep });
  const post = async (body, headers = { Authorization: 'Bearer x' }) => { const r = await handler(new Request('https://db.test/functions/v1/invite-worker', { method: 'POST', headers, body: JSON.stringify({ shopId: 'H', staffId: 'W1', link: true, ...body }) })); return { status: r.status, ...(await r.json()) }; };
  return { post, did, logs, asked, tables };
}

/** staff-link.html at this address: its own script, with a stand-in for the page and the network. */
function page(hash, answer, phone = '') {
  const html = read('staff-link.html'), js = /<script>([\s\S]*)<\/script>/.exec(html)[1];
  const el = () => ({ textContent: '', className: '', hidden: true, disabled: false, on: {}, addEventListener(k, f) { this.on[k] = f; } });
  const els = { go: el(), say: el(), role: el(), yours: el(), app: el(), hint: el() }, sent = [], went = [];
  const location = { hostname: 'omni-ware.vercel.app', hash, replace: (u) => went.push(u), reload: () => {} };
  const fetch = async (url, o) => { sent.push([url, o.method, JSON.parse(o.body)]); if (!answer) throw new Error('offline'); return { ok: answer.status === 200, status: answer.status, json: async () => answer.body }; };
  new Function('document', 'location', 'window', 'fetch', 'navigator', js)({ getElementById: (id) => els[id] }, location, { addEventListener() {} }, fetch, { userAgent: phone });
  return { ...els, sent, went, location, open: () => els.app.on.click && els.app.on.click(), tap: () => els.go.on.click && els.go.on.click() };
}

(async () => {
  /* ---- who may ask ---- */
  let s = serve({});
  same((await s.post({}, {})).status, 401, 'nobody signed in: refused');
  for (const role of ['manager', 'admin']) {
    s = serve({ role });
    const r = await s.post({});
    same([r.status, s.asked.length, s.did], [403, 0, []], `asked by a ${role}: refused, and nothing is made`);
  }

  /* ---- a new hire ---- */
  s = serve({});
  let r = await s.post({ email: 'someone@else.test' });
  same([r.status, r.ok, r.link], [200, true, `https://omni-ware.vercel.app/staff-link.html#k=invite&a=sales&t=${TOKEN}`], 'the owner gets a link');
  t.check(/^[0-9a-f]{32}@staff\.omni-ware\.invalid$/.test(s.asked[0].email), 'for an address nobody can receive mail at, never one sent with the ask');
  same([s.tables.staff[0].user_id, s.tables.shop_members.map((m) => [m.user_id, m.role])], ['NEW', [['NEW', 'sales']]], 'the login is theirs, with their role');
  t.check(!s.did.includes('emailed') && !s.logs.join().includes(TOKEN), 'no email goes out, and the link is not in the logs');
  s = serve({ raced: true });
  r = await s.post({});
  same([r.status, r.link, s.did.slice(-2)], [409, undefined, ['delete shop_members', 'delete user NEW']], 'two taps at one moment never leave two logins');

  /* ---- somebody with a login ---- */
  const has = (role, user) => ({ staff: { user_id: 'U' }, members: [{ shop_id: 'H', user_id: 'U', role }], users: { U: { id: 'U', ...user } } });
  s = serve(has('sales', { email: `x@staff.omni-ware.invalid`, last_sign_in_at: '2026-10-01' }));
  r = await s.post({});
  same([r.status, s.asked[0].type, s.did], [200, 'magiclink', []], 'one hired by a link gets a new one when they are signed out');
  for (const seen of ['2026-10-01', null]) {
    s = serve(has('sales', { email: 'a@b.test', last_sign_in_at: seen }));
    r = await s.post({});
    same([r.status, r.error, s.asked.length], [409, 'They sign in with their own address and password', 0], `one with an address of their own gets none${seen ? '' : ', though they never came in'}`);
  }
  for (const role of ['owner', 'admin']) { s = serve(has(role, { email: 'x@staff.omni-ware.invalid' })); same([(await s.post({})).status, s.asked.length], [403, 0], `never a link into an ${role}’s login`); }

  /* ---- a login of another shop, written beside a name of this one ---- */
  const ours = { email: 'x@staff.omni-ware.invalid', last_sign_in_at: '2026-10-01' };
  for (const [role, what] of [['sales', 'a login that works in another shop too'], ['owner', 'another shop’s owner']]) {
    const x = has('sales', ours); x.members.push({ shop_id: 'B', user_id: 'U', role });
    s = serve(x); same([(await s.post({})).status, s.asked.length], [403, 0], `${what}: no link`);
  }
  s = serve(has('sales', ours)); s.tables.staff.push({ shop_id: 'B', id: 'W9', user_id: 'U', role: 'sales', name: 'Someone' });
  same([(await s.post({})).status, s.asked.length], [403, 0], 'nor one on another shop’s staff list');
  s = serve({ ...has('sales', ours), members: [] });
  same([(await s.post({})).status, s.asked.length], [403, 0], 'nor one not on this shop’s team');

  /* ---- opening it ---- */
  const link = (await serve({}).post({})).link, hash = new URL(link).hash;
  same([new URL(link).search, link.split('#')[0].includes(TOKEN)], ['', false], 'the token is behind the #: no server is sent it, so none logs it');
  const inside = { status: 200, body: { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 } };
  let p = page(hash, inside);
  same([p.sent, p.went, p.role.textContent, p.go.disabled], [[], [], 'Sales', false], 'opened, by a person or a preview: nothing is spent until the button is tapped');
  await p.tap();
  same(p.sent, [['https://hgywjaifdmgrcnwxstxg.supabase.co/auth/v1/verify', 'POST', { type: 'invite', token_hash: TOKEN }]], 'the tap gives it to the auth server, in the body');
  same(p.went, ['/sales.html#access_token=AT&expires_in=3600&refresh_token=RT&token_type=bearer&type=invite'], 'then on to their app (the Sales app, since the sales desk was retired), signed in as by an invite');
  p = page(hash, { status: 403, body: { error_code: 'otp_expired' } }); await p.tap();
  same([p.say.textContent, p.go.disabled, p.went], ['This link was used, or is too old. Ask for a new one.', true, []], 'used or too old: said so');
  p = page(hash, null); await p.tap();
  same([p.say.textContent, p.go.disabled], ['No signal · try when you have signal', false], 'no signal: the button waits, the link is kept');
  for (const bad of [hash.replace('a=sales', 'a=https://evil.test'), hash.replace('a=sales', 'a=constructor'), hash.replace('k=invite', 'k=recovery'), hash.replace(TOKEN, 'x'), '']) {
    p = page(bad, inside); await p.tap();
    same([p.say.textContent, p.go.hidden, p.sent, p.went], ['Part of this link is missing. Ask for a new one.', true, [], []], `it leads nowhere else: ${bad.slice(0, 40) || 'nothing after the #'}`);
  }

  /* ---- on an Android phone: their own app, or its download (LINEUP SL-2) ---- */
  p = page(hash, inside);
  same([p.app.hidden, p.go.textContent], [true, ''], 'a desk or an iPhone signs in on the page, as before');
  p = page(hash, inside, 'Mozilla/5.0 (Linux; Android 14)'); p.open();
  same([p.app.hidden, p.app.textContent, p.go.textContent, p.sent], [false, 'Open the Sales app', 'Sign in here instead', []], 'Android: the app first, and opening it spends nothing');
  same(p.location.href, `intent://in?k=invite&t=${TOKEN}#Intent;scheme=omniware;package=com.omniware.sales;S.browser_fallback_url=${encodeURIComponent('https://github.com/turyasingurakevin94-dev/omni-ware/releases/download/staff-apps/omniware-sales.apk')};end`, 'named by its package, so no other app is handed the token; no app there: its download');
  p = page(hash.replace('a=sales', 'a=staff'), inside, 'Android'); p.open();
  t.check(/package=com\.omniware\.store;/.test(p.location.href), 'a yard login opens the Store app');
  p = page('', inside, 'Android');
  same([p.app.hidden, p.go.hidden], [true, true], 'a broken link offers neither');
  const L = {};
  { const m = { exports: {} }; new Function('module', 'exports', 'require', esbuild.transformSync(read('src/native/link.ts'), { loader: 'ts', format: 'cjs' }).code)(m, m.exports, () => ({})); Object.assign(L, { openedBy: m.exports.openedBy }); }
  same(L.openedBy(`omniware://in?k=invite&t=${TOKEN}`), { kind: 'invite', token: TOKEN }, 'the app reads the same link');
  for (const bad of [null, '', 'https://x.test/?k=invite&t=' + TOKEN, `omniware://in?k=recovery&t=${TOKEN}`, 'omniware://in?k=invite&t=x', `omniware://out?k=invite&t=${TOKEN}`]) same(L.openedBy(bad), null, `and nothing else: ${bad}`);
  for (const a of ['store', 'sales', 'buyer', 'manager', 'accounts', 'sourcing']) {
    t.check(/android:scheme="omniware" android:host="in"/.test(read(`apps/${a}/android/app/src/main/AndroidManifest.xml`)) && /startLink\(/.test(read(`src/apps/${a}/main.tsx`)), `${a}: the app takes the link`);
  }

  process.exit(t.done() ? 1 : 0);
})();
