#!/usr/bin/env node
'use strict';
/*
 * Opens the new Manager app (manager.html, switched 2026-12-28) on the test shop, signed in.
 *
 *   node tools/test-shop/open.cjs [shot.png] [--email ruth@mukasa.test] [--app manager] [--show] [--keep]
 *
 * The page is served from the repo root on localhost, so src/core/env.ts picks
 * the STAGING project; every request to staging is routed here to the front
 * door (tools/test-shop/serve.cjs, :54321). supabase-js comes from a local copy
 * (fetched once into /var/tmp/owshop/web). The app is not changed for any of it.
 *
 * As a module, for a reviewer who drives the page further:
 *   const { open } = require('./tools/test-shop/open.cjs');
 *   const { page, browser, errors } = await open({ email: 'ruth@mukasa.test' });
 * `errors` collects every failed read or write the app made (status >= 400),
 * and every page error. `context.setOffline(true)` cuts the routed requests too
 * (test-shop-1 F12): while it holds, every staging request is aborted as
 * internetdisconnected, so a write made "offline" never reaches the shop.
 * o.browser reuses a browser (a second phone); o.app 'store', 'buyer', 'manager', 'sourcing', 'accounts' and 'sales'
 * open the switched pages at the root (store.html, buyer.html, manager.html, sourcing.html, accounts.html, sales.html), the rest next/<app>.html.
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const STAGING = 'https://lmmyzhqdxixjnkkkgnnu.supabase.co';
const DOOR = process.env.DOOR || 'http://127.0.0.1:54321';
const SB_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
const SB_FILE = '/var/tmp/owshop/web/supabase-2.118.0.js';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

/** The repo root over http on a free port (the app's own files only). */
function serveRoot() {
  return new Promise((ok) => {
    const srv = http.createServer((req, res) => {
      const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(res);
    }).listen(0, '127.0.0.1', () => ok(srv));
  });
}

function supabaseJs() {
  if (!fs.existsSync(SB_FILE)) {
    fs.mkdirSync(path.dirname(SB_FILE), { recursive: true });
    execFileSync('curl', ['-fsSL', SB_URL, '-o', SB_FILE]);
  }
  return fs.readFileSync(SB_FILE);
}

/** Staging → the front door: same method, headers and body; the answer handed back as it came. */
async function forward(route, errors, net) {
  const req = route.request(), u = new URL(req.url());
  if (net.offline) return route.abort('internetdisconnected');
  const headers = { ...req.headers() };
  delete headers.host; delete headers['content-length'];
  let r;
  try {
    r = await fetch(DOOR + u.pathname + u.search, { method: req.method(), headers, body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postDataBuffer() || undefined });
  } catch (e) {
    errors.push({ url: u.pathname + u.search, status: 0, body: 'front door not running: ' + e.message });
    return route.abort();
  }
  const body = Buffer.from(await r.arrayBuffer());
  const h = {};
  r.headers.forEach((v, k) => { if (!/^(content-encoding|transfer-encoding|connection|content-length)$/.test(k)) h[k] = v; });
  if (r.status >= 400) errors.push({ method: req.method(), url: decodeURIComponent(u.pathname + u.search), status: r.status, body: body.toString().slice(0, 400) });
  return route.fulfill({ status: r.status, headers: h, body });
}

async function open(o = {}) {
  const email = o.email || 'ruth@mukasa.test', app = o.app || 'manager';
  const srv = await serveRoot();
  const own = !o.browser;
  const browser = o.browser || await chromium.launch({ headless: !o.show });
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, serviceWorkers: 'block', hasTouch: !!o.touch });
  const errors = [];
  const sb = supabaseJs();
  // No signal is no signal: the routes below answer from Node, so setOffline alone would not stop them (F12).
  const net = { offline: false };
  const setOffline = context.setOffline.bind(context);
  context.setOffline = async (v) => { net.offline = !!v; return setOffline(v); };
  await context.route(STAGING + '/**', (r) => forward(r, errors, net));
  await context.route(SB_URL, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: sb }));
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push({ page: String(e && e.message || e) }));
  page.on('console', (m) => { if (m.type() === 'error') errors.push({ console: m.text().slice(0, 300) }); });
  const at = ['store', 'buyer', 'manager', 'sourcing', 'accounts', 'sales'].includes(app) ? `${app}.html` : `next/${app}.html`;
  await page.goto(`http://127.0.0.1:${srv.address().port}/${at}`, { waitUntil: 'domcontentloaded' });

  // Sign in through the app's own screen.
  const mail = page.locator('input[type=email], input[autocomplete=username], input[name=email]').first();
  await mail.waitFor({ timeout: 15000 });
  await mail.fill(email);
  await page.locator('input[type=password]').first().fill('test');
  await page.locator('input[type=password]').first().press('Enter');
  await page.waitForTimeout(o.wait || 4000);
  const close = async () => { if (own) await browser.close(); else await context.close(); srv.close(); };
  return { browser, context, page, errors, close, url: page.url() };
}

module.exports = { open, STAGING, DOOR };

if (require.main === module) {
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const email = flag('--email'), app = flag('--app');
  const show = args.includes('--show'), keep = args.includes('--keep');
  const shot = args.find((a) => !a.startsWith('--'));
  (async () => {
    const s = await open({ email: email || undefined, app: app || undefined, show });
    if (shot) await s.page.screenshot({ path: shot, fullPage: true });
    console.log(JSON.stringify({ url: s.url, errors: s.errors }, null, 2));
    if (!keep) await s.close();
  })().catch((e) => { console.error(e); process.exit(1); });
}
