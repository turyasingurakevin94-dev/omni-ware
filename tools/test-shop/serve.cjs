#!/usr/bin/env node
'use strict';
/*
 * The test shop's front door: a stand-in for one Supabase project on this
 * machine, so a new app is tried on real books that are not the shop's.
 *   /rest/v1/*  -> PostgREST (every migration, real RLS, real functions)
 *   /auth/v1/*  -> a sign-in stand-in: any seeded auth.users email, password "test"
 * Supabase branching needs the Pro plan (24 Dec 2026), so this is the branch.
 * The browser reaches it through a Playwright route on the staging URL
 * (tools/test-shop/README.md); the app is not changed for it.
 *
 * Run: node tools/test-shop/serve.cjs   (PORT 54321, PostgREST on 3000)
 */
const http = require('http');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PORT = +process.env.PORT || 54321;
const REST = process.env.REST || 'http://127.0.0.1:3000';
const SECRET = process.env.JWT_SECRET || 'test-shop-secret-at-least-32-characters-long';
const PG = process.env.SHOP_PG || 'host=/var/tmp/owshop port=5498 user=postgres dbname=shop';

const b64 = (s) => Buffer.from(s).toString('base64url');
function sign(claims) {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64(JSON.stringify(claims));
  const sig = crypto.createHmac('sha256', SECRET).update(head + '.' + body).digest('base64url');
  return head + '.' + body + '.' + sig;
}
function verify(token) {
  const [h, b, s] = String(token || '').split('.');
  if (!s) return null;
  const want = crypto.createHmac('sha256', SECRET).update(h + '.' + b).digest('base64url');
  if (want !== s) return null;
  try { return JSON.parse(Buffer.from(b, 'base64url').toString()); } catch (_e) { return null; }
}
function userBy(field, value) {
  const safe = String(value).replace(/'/g, "''");
  const r = spawnSync('psql', [PG, '-qAt', '-c', `select row_to_json(u) from auth.users u where ${field}::text = '${safe}' limit 1`], { encoding: 'utf8' });
  const line = (r.stdout || '').trim();
  return line ? JSON.parse(line) : null;
}
function userJson(u) {
  return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
}
function session(u) {
  const now = Math.floor(Date.now() / 1000);
  const access = sign({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600 });
  return { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r-' + u.id, user: userJson(u) };
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'access-control-expose-headers': 'content-range,content-profile,x-total-count',
};
function send(res, code, body) {
  res.writeHead(code, { ...CORS, 'content-type': 'application/json' });
  res.end(body == null ? '' : JSON.stringify(body));
}
const readBody = (req) => new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });

async function auth(req, res, url) {
  const body = await readBody(req);
  let j = {}; try { j = JSON.parse(body.toString() || '{}'); } catch (_e) { /* empty */ }
  if (url.pathname === '/auth/v1/token') {
    const grant = url.searchParams.get('grant_type');
    let u = null;
    if (grant === 'password' && j.password === 'test') u = userBy('email', String(j.email || '').toLowerCase());
    if (grant === 'refresh_token') u = userBy('id', String(j.refresh_token || '').replace(/^r-/, ''));
    return u ? send(res, 200, session(u)) : send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' });
  }
  if (url.pathname === '/auth/v1/user') {
    const c = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
    const u = c && userBy('id', c.sub);
    return u ? send(res, 200, userJson(u)) : send(res, 401, { code: 401, msg: 'invalid JWT' });
  }
  if (url.pathname === '/auth/v1/logout') return send(res, 204);
  return send(res, 404, { msg: 'not in the test shop' });
}

async function rest(req, res, url) {
  const body = await readBody(req);
  const headers = { ...req.headers };
  delete headers.host; delete headers['content-length'];
  // The publishable key is not a JWT: without a session PostgREST is asked as anon.
  if (!verify((headers.authorization || '').replace(/^Bearer /, ''))) delete headers.authorization;
  const target = REST + url.pathname.replace(/^\/rest\/v1/, '') + url.search;
  try {
    const r = await fetch(target, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    const out = Buffer.from(await r.arrayBuffer());
    const h = { ...CORS };
    r.headers.forEach((v, k) => { if (!/^(content-encoding|transfer-encoding|connection|content-length)$/.test(k)) h[k] = v; });
    res.writeHead(r.status, h); res.end(out);
  } catch (e) { send(res, 502, { message: 'PostgREST is not running: ' + e.message }); }
}

http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/auth/v1/')) return auth(req, res, url);
  if (url.pathname.startsWith('/rest/v1')) return rest(req, res, url);
  return send(res, 404, { msg: 'not in the test shop (realtime and storage are not here)' });
}).listen(PORT, () => console.log(`test shop on http://127.0.0.1:${PORT}`));
