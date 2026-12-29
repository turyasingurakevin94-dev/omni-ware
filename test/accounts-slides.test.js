#!/usr/bin/env node
'use strict';
/*
 * A slide answers when the server does (ACC-002, 28 Dec 2026): it used to hold "Sending" for the whole read after it,
 * 2.5 to 9.6 s on the live shop. The Accounts store runs here over the demo's books with a slow read.
 */
const os = require('os');
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const esbuild = require('esbuild');
const { accountsDemo } = require(path.join(ROOT, 'src/core/accounts/demo/index.ts'));
const { ahead, unsaved } = require(path.join(ROOT, 'src/core/accounts/ops/index.ts'));
const t = createReporter('accounts slides');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acc-')), out = path.join(dir, 'store.cjs');
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/apps/accounts/shell/store.ts')], bundle: true, format: 'cjs', platform: 'node', outfile: out, jsx: 'automatic', jsxImportSource: 'preact', loader: { '.css': 'empty' }, logLevel: 'error' });
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.location = { search: '', pathname: '/accounts.html', hash: '' };
globalThis.history = { pushState() {}, replaceState() {}, back() {}, state: null };
globalThis.document = { addEventListener() {}, visibilityState: 'visible', createElement: () => ({ style: {} }), documentElement: { style: {} }, body: {} };
const real = globalThis.setInterval; globalThis.setInterval = () => 0;
const S = require(out);
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
const soon = () => new Promise((r) => setTimeout(r, 20));

(async () => {
  const d = accountsDemo('?demo&state=1645', { instant: true });
  let slow = null, reads = 0;
  const src = { ...d, books: async () => { reads += 1; const b = await d.books(), g = slow; if (g) await g.p; return b; } };
  Object.keys(d).forEach((k) => { if (typeof d[k] === 'function' && k !== 'books') src[k] = d[k].bind(d); });
  await S.start(async () => src);
  t.check(S.phase.value === 'ready' && !!S.books.value, 'the store is ready');
  const cash = () => S.books.value.lines.filter((l) => l.account === 'cash').reduce((s, l) => s + l.amount, 0), was = cash(), n = S.books.value.lines.length;

  slow = gate();
  const first = await Promise.race([S.slideNow('plus', 'book', 'income', 5000, 'cash', null, { note: 'one' }).then(() => 'answered'), new Promise((r) => setTimeout(() => r('held'), 400))]);
  t.check(first === 'answered', 'the slide answers while the read after it is still going');
  t.check(cash() === was + 5000, 'and its money shows at once');
  const mine = S.books.value.lines.find((l) => l.note === 'one');
  t.check(!!mine && mine.id < 0, 'under an id no real line can have');

  const old = slow; slow = gate();
  await S.slideNow('plus', 'book', 'income', 7000, 'cash', null, { note: 'two' });
  t.check(cash() === was + 12000, 'a second slide counts on the first');
  old.open(); await soon();
  t.check(cash() === was + 12000, 'the read begun before it never takes it back off');
  slow.open(); slow = null; await soon();
  t.check(cash() === was + 12000 && S.books.value.lines.length === n + 2 && S.books.value.lines.every((l) => l.id > 0), 'the last read brings both, once, with their own ids');

  let no = null;
  try { await S.act('correct', { paymentId: mine.id, orderId: null, account: 'bank' }); } catch (e) { no = e; }
  t.check(!!no && /Still saving/.test(no.message) && cash() === was + 12000, 'a line with no id yet is not sent to the server');

  slow = gate(); no = null;
  const t0 = Date.now();
  try { await S.slideNow('plus', 'book', 'cost', 999999999, 'cash', null, { category: 'Fuel' }); } catch (e) { no = e; }
  t.check(!!no && Date.now() - t0 < 300 && cash() === was + 12000, 'a refusal is said at once, and nothing moves');
  slow.open(); slow = null; await soon();

  const b = await d.books(), c = b.customers.find((x) => x.owes > 0);
  const p = ahead(b, d.now(), 'takePayment', [{ customerId: c.id, bills: [], amount: 1000, account: 'cash', ref: '' }]);
  if (p) {
    const l = p.lines.find((x) => x.id < 0);
    t.check(!!l && p.customers.flatMap((x) => x.debtLog).filter((x) => x.id < 0).every((x) => x.paymentId === l.id), 'a previewed payment and its debt line stay tied');
  }
  t.check(unsaved([{ paymentId: -3 }]) && !unsaved([{ paymentId: 3, note: 'new: 5 pipes' }, null, -5]), 'only an unsaved id is held back, never a note or a figure');
  globalThis.setInterval = real; fs.rmSync(dir, { recursive: true, force: true });
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
