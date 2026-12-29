#!/usr/bin/env node
'use strict';
/*
 * worker.html after the Worker app was retired for the Store app (29 Dec 2026, docs/rebuild.md): only a door.
 *
 *   1. An old link or bookmark goes straight on to store.html.
 *   2. A yard worker's invite signs them in without a password, so they choose one here first, or they could never
 *      sign in again; then the Store opens, signed in under its own key.
 *   3. A link that has run out says so, and leads to the Store's sign-in.
 *   4. The apps that name where a packer or a driver works name the Store.
 *
 * Run: node test/worker-door.test.js   (or: npm test). The browser half skips without Playwright.
 */
const http = require('http');
const { read, createReporter } = require('./_extract');

const t = createReporter('worker.html, the door to the Store');
const page = read('worker.html');

t.check(page.split('\n').length < 200, 'worker.html is a door, not an app');
t.check(new RegExp(`storageKey: '${/STORE_AUTH_KEY = '([^']+)'/.exec(read('src/core/store/supabase/index.ts'))[1]}'`).test(page), 'it signs in under the Store\'s own key');
t.check((read('owner.html').match(/label: '(Packers|Drivers)'[^\n]*app: 'store\.html'/g) || []).length === 2, 'the Owner app says packers and drivers work in the Store');
t.check(!/(opens|on|to) the worker app/.test(read('index.html').replace(/\/\*[\s\S]*?\*\//g, '')), 'the console sends nobody to the worker app');

(async () => {
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log('skip   - Playwright is not installed here, so the page is not opened'); return; }
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url.startsWith('/worker.html') ? page : '<title>the Store</title>'); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${srv.address().port}`, browser = await pw.chromium.launch();
  /** A phone whose supabase-js is a stand-in: signed in or not; the password it is given is kept. */
  const phone = async (signedIn) => {
    const p = await browser.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
    await p.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'text/javascript', body: `window.supabase = { createClient: (u, k, o) => ({ auth: {
      getSession: async () => ({ data: { session: ${signedIn ? '{}' : 'null'} } }),
      updateUser: async (x) => { sessionStorage.setItem('set', o.auth.storageKey + ' ' + x.password); return { error: null }; } } }) };` }));
    return p;
  };
  try {
    let p = await phone(true);
    await p.goto(at + '/worker.html'); await p.waitForURL('**/store.html');
    t.check(true, 'an old link opens the Store');

    await p.goto(at + '/worker.html#access_token=x&type=invite');
    await p.getByText('Set your password').waitFor();
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    t.check(await p.evaluate(() => document.documentElement.scrollWidth <= 360), 'an invite asks for a password, nothing wider than the phone');
    await p.getByLabel('New password').fill('abc'); await p.getByText('Save password').click();
    t.check(/6 letters or numbers/.test(await p.locator('#err').innerText()), 'too short is said');
    await p.getByLabel('New password').fill('yard-2026'); await p.getByLabel('Same password again').fill('yard-2027'); await p.getByText('Save password').click();
    t.check(/not the same/.test(await p.locator('#err').innerText()), 'two that differ are said');
    await p.getByLabel('Same password again').fill('yard-2026'); await p.getByText('Save password').click();
    await p.waitForURL('**/store.html');
    t.check(await p.evaluate(() => sessionStorage.getItem('set')) === 'ow-store-auth yard-2026', 'the password is saved, then the Store opens');

    p = await phone(false);
    await p.goto(at + '/worker.html#access_token=x&type=invite');
    await p.getByText('ask for a new invite').waitFor();
    t.check(await p.getByLabel('New password').isHidden(), 'a link that did not sign in says so, and asks for no password');
    await p.getByText('Open the Store').click(); await p.waitForURL('**/store.html');
    t.check(true, 'and leads to the Store');
  } catch (e) { t.check(false, 'stopped: ' + e.message.split('\n')[0]); }
  await browser.close(); srv.close();
})().then(() => process.exit(t.done() ? 1 : 0));
