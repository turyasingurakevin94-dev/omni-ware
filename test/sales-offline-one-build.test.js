/* The Sales offline copy is one build, whole, or it is not taken (live, 1 Jan 2027: an old page beside new tab files shut Orders). */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../sales-sw.js'), 'utf8');
// reads the built sales.html
const build = fs.readFileSync(path.join(__dirname, '../sales.html'), 'utf8').match(/owSalesBuild="([0-9a-f]+)"/)[1];
const ORIGIN = 'https://shop.test/';
async function install(stale) {
  const on = {}, kept = new Map(); let took = false;
  const caches = { open: async () => ({ put: async (u, r) => { kept.set(String(u.url || u).replace(ORIGIN, ''), await r.text()); }, match: async () => undefined }), keys: async () => [], delete: async () => true };
  const fetch = async (q) => { const f = q.url.replace(ORIGIN, ''); return new Response(f === stale ? 'build "000000000000"' : fs.readFileSync(path.join(__dirname, '..', f), 'utf8')); };
  const self = { location: new URL(ORIGIN + 'sales-sw.js'), registration: { scope: ORIGIN + 'sales.html' }, clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: async () => { took = true; }, addEventListener: (k, fn) => { on[k] = fn; } };
  vm.runInNewContext(src, { self, caches, fetch, URL, Request, Response, Set, Promise, console });
  let p; on.install({ waitUntil: (x) => { p = x; } });
  const error = await p.then(() => null, (e) => e);
  return { error, kept, took };
}
(async () => {
  const good = await install(null);
  assert.ok(!good.error && good.took, 'a whole release is taken: ' + (good.error && good.error.message));
  assert.ok(good.kept.size >= 6 && [...good.kept.values()].every((t) => t.includes(build)), 'the page and every tab file are kept, all of this build');
  for (const f of ['sales.html', 'sales-orders.js']) {
    const bad = await install(f);
    assert.ok(bad.error && /another build/.test(bad.error.message), `an old ${f} is refused`);
    assert.ok(bad.kept.size === 0 && !bad.took, 'nothing of the mix is kept, and the phone stays on the build it has');
  }
  console.log('sales-offline-one-build: ok');
})().catch((e) => { console.error(e); process.exit(1); });
