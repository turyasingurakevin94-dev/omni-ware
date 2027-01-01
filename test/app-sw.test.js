#!/usr/bin/env node
'use strict';
/* app-sw.js: the six one-page apps open with no signal from the phone's copy, and never from an old one while there is signal (spec 06 Q14). */
const fs = require('fs'), http = require('http'), path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('the page kept on the phone');
const APPS = ['store', 'buyer', 'manager', 'accounts', 'sourcing', 'owner'];
for (const a of APPS) t.check(/keepPage\(\);/.test(fs.readFileSync(path.join(ROOT, `src/apps/${a}/main.tsx`), 'utf8')) && fs.readFileSync(path.join(ROOT, `${a}.html`), 'utf8').includes('app-sw.js'), `${a}: the built page registers it`);
(async () => {
  const pw = (() => { try { return require('playwright'); } catch (_e) { try { return require('playwright-core'); } catch (_f) { return null; } } })();
  const exe = ['/opt/pw-browsers'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^chromium-/.test(x)).flatMap((x) => ['chrome-linux/chrome', 'chrome-linux64/chrome'].map((y) => path.join(d, x, y))) : [])).find((p) => fs.existsSync(p));
  if (!pw) { console.log('skip: no playwright'); return t.done(); }
  let word = 'one', up = true;
  const srv = http.createServer((q, r) => {
    if (!up) { q.socket.destroy(); return; }
    const p = new URL(q.url, 'http://x').pathname;
    if (p === '/app-sw.js') { r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(path.join(ROOT, 'app-sw.js'))); return; }
    if (p === '/store.html') { r.setHeader('content-type', 'text/html'); r.end(`<p>${word}</p><script>navigator.serviceWorker.register('app-sw.js', { scope: location.pathname })</script><script src="store-pack.js"></script>`); return; }
    if (p === '/store-pack.js') { r.setHeader('content-type', 'text/javascript'); r.end(`window.pack=${JSON.stringify(word)}`); return; }
    r.statusCode = 404; r.end();
  });
  await new Promise((d) => srv.listen(0, '127.0.0.1', d));
  const url = `http://127.0.0.1:${srv.address().port}/store.html`, b = await pw.chromium.launch(exe ? { executablePath: exe } : {}), p = await b.newPage();
  const says = () => p.evaluate(() => `${document.querySelector('p').textContent}/${window.pack || '-'}`);
  await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(300);
  t.check(await says() === 'one/one', 'with signal: the page and its tab file', await says());
  up = false; await p.goto(`${url}?push=x`); t.check(await says() === 'one/one', 'no signal, opened from a push: the copy, tab file too', await says());
  up = true; word = 'two'; await p.goto(url); await p.waitForTimeout(400); t.check(await says() === 'two/two', 'signal back: the new page, never the old', await says());
  up = false; await p.goto(url); t.check(await says() === 'two/two', 'no signal again: the newest it had', await says());
  await b.close(); srv.close(); t.done();
})().catch((e) => { console.error(e); process.exit(1); });
