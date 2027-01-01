#!/usr/bin/env node
'use strict';
/*
 * The Sales app on real books: the test shop (tools/test-shop/README.md), as Grace at 360 px, by taps, each write
 * read back by SQL.
 *
 *   bash tools/test-shop/setup.sh      (once, to start the shop; this test runs it again first)
 *   npm run build:sales && node test/sales-testshop.test.js
 *
 * Skips (exit 0, one "skip" line) unless the test shop answers. It holds what the demo could not show (28 Dec 2026):
 *   place     on a slow line, "Placed" shows the order from its own row, not after the whole shop is read again
 *   pay       an order not billed yet, by a customer who owes nothing: a typed amount pays that order (it was all
 *             "change", and nothing was recorded); by one who owes old bills: the order's, never the old bill's
 *   counter   the shop's own aisles and best sellers; a sale takes the stock and the cash
 *   return    the credit shown is the server's (with its share of the credit charge); one ask at a time
 */
const D = require('./e2e/shop-db.cjs');

const TAG = 'sales on the test shop';
const SLOW = 800;

(async () => {
  const why = await D.down();
  if (why) { console.log(`skip: ${TAG}: ${why} (bash tools/test-shop/setup.sh starts it)`); return 0; }
  let pw;
  try { pw = require('playwright'); } catch (_e) { console.log(`skip: ${TAG}: Playwright is not installed here`); return 0; }
  const { open } = require('../tools/test-shop/open.cjs'), L = require('./e2e/lib.cjs');
  if (process.env.SHOP_NO_SETUP) D.sql('select 1'); else { console.log(`${TAG}: setting up the shop (tools/test-shop/setup.sh)`); D.setup(); }

  const browser = await pw.chromium.launch(), rec = L.newRecord(TAG);
  const s = await open({ browser, app: 'sales', email: 'grace@mukasa.test', touch: true, wait: 4000 }), p = s.page, k = L.toolkit(p, rec);
  let slow = false;
  await p.route(/\/rest\/v1\//, async (r) => { if (slow) await new Promise((z) => setTimeout(z, SLOW)); await r.fallback(); });
  const home = async () => { await p.goto(p.url().split('#')[0]); await p.waitForTimeout(3000); };
  const start = async (name, item) => {
    await k.tap({ sel: 'a.ow-plus' });
    await k.type(name, 'Customer name, phone or place');
    await k.tap(`New order for ${name}`);
    await k.type(item, 'Add an item: type its name');
    await k.press('Enter');
  };
  const cashOf = (id) => D.rows(`select amount::numeric::bigint as amount, account from cash_txns where quote_id = ${id} order by id`);
  const lastOrder = () => Number(D.sql('select max(id) from saved_quotes'));
  const payOpen = async () => { await k.tap({ sel: '[aria-label^="Open #"]' }); await p.waitForTimeout(600); await k.tap({ sel: 'button:has-text("Take payment")' }); await p.waitForTimeout(400); };
  const typeAmount = async (n) => { await k.type(String(n), { sel: 'input[aria-label^="Amount"]' }); };

  try {
    /* place, on a slow line */
    await start('Mukono', '2 cement');
    slow = true;
    const t0 = Date.now();
    await k.slide('.ow-knob', 30);
    await p.getByText('What happens next', { exact: false }).first().waitFor({ timeout: 20000 });
    const took = Date.now() - t0;
    slow = false;
    const a = lastOrder();
    k.check(took < SLOW * 5, `place: on a slow line "Placed" shows the order in under ${SLOW * 5} ms`, took);
    k.check(new RegExp(`#0${a}`).test(await k.text()) && /88,400/.test(await k.text()), 'place: with its number and its 88,400', await k.text());

    /* pay it, more than it comes to, by a customer who owes nothing */
    await p.waitForTimeout(1500);
    await payOpen();
    k.check((await p.locator('input[aria-label^="Amount"]').inputValue()) === '88,400' && /Pays all of it/.test(await k.text()), 'pay: what there is to pay is the order, not "owes 0"', await k.text());
    await typeAmount(100000);
    k.check(/Give back 11,600/.test((await k.text()).replace(/\s+/g, ' ')) && /record 88,400/.test((await k.text()).replace(/\s+/g, ' ')), 'pay: 100,000 typed pays the 88,400, 11,600 change', await k.text());
    await k.slide();
    await k.wait('They gave 100,000').catch(() => undefined);
    await p.waitForTimeout(1500);
    k.check(JSON.stringify(cashOf(a)) === JSON.stringify([{ amount: 88400, account: 'cash' }]), 'pay: 88,400 cash is in the books on that order', JSON.stringify(cashOf(a)));

    /* part of an order, by a customer with an old bill */
    await home();
    await start('Kato', '5 cement');
    await k.slide('.ow-knob', 30);
    await k.wait('Placed');
    await p.waitForTimeout(1500);
    const c = lastOrder(), old = JSON.stringify(cashOf(540));
    await payOpen();
    await typeAmount(50000);
    await k.slide();
    await p.waitForTimeout(2000);
    k.check(JSON.stringify(cashOf(c)) === JSON.stringify([{ amount: 50000, account: 'cash' }]) && JSON.stringify(cashOf(540)) === old, 'pay: 50,000 typed for the order goes on the order, not on the old bill', JSON.stringify(cashOf(c)));

    /* the counter */
    await home();
    await k.tap({ sel: 'a.ow-plus' });
    await k.tap('Counter sale');
    const shelf = await k.text();
    k.check(/Sold most this month/.test(shelf) && /Plumbing/.test(shelf) && !/Sanitary|Doors & locks|Paint/.test(shelf), 'counter: best sellers and this shop\'s own aisles', shelf);
    const had = Number(D.sql("select qty from stock where key = 'P-CEM'"));
    await k.tap({ sel: '[aria-label^="Add one Cement"]' });
    await k.slide('.ow-knob', 30);
    await p.getByText('Sold', { exact: true }).first().waitFor({ timeout: 10000 });
    await p.waitForTimeout(1000);
    k.check(Number(D.sql("select qty from stock where key = 'P-CEM'")) === had - 1 && cashOf(lastOrder())[0].amount === 44200, 'counter: one bag off the shelf, 44,200 in');

    /* a return on a bill with a 2% credit charge */
    await home();
    await k.tap({ sel: '[aria-label^="Find a chat"]' });
    await k.type('0542', { sel: 'input' });
    await k.tap({ sel: 'a:has-text("#0542")' });
    await p.waitForTimeout(500);
    await k.tap({ sel: 'button:has-text("Fix it")' });
    await k.tap({ sel: 'button:has-text("Items coming back")' });
    await k.tap({ sel: '[role=dialog] button:has-text("Iron sheet")' });
    k.check(/48,450/.test(await k.all()), 'return: one 47,500 sheet gives back 48,450, its share of the charge with it', await k.text());
    await k.tap({ text: 'Damaged' });
    await k.tap({ text: 'Ask Ruth for the credit note' });
    await p.waitForTimeout(2000);
    k.check(/48,450/.test(D.sql("select body from push_outbox where kind = 'invoice.ask' order by id desc limit 1")), 'return: the same figure in the Manager\'s push');
    await k.tap({ sel: '[aria-label^="Something wrong"], button:has-text("Fix it")' });
    k.check(await p.locator('.or-rsn.off', { hasText: 'Items coming back' }).count() === 1, 'return: a second ask waits for the first');
  } catch (e) { rec.failures.push('stopped: ' + String(e.message).slice(0, 300)); console.log((await k.text()).slice(0, 800)); }
  await browser.close();
  rec.checks.forEach((x) => console.log(`  ${x.ok ? 'ok   ' : 'FAIL '} ${x.m}`));
  rec.failures.forEach((x) => console.log('  FAIL  ' + x));
  console.log(`${TAG}: ${rec.checks.filter((x) => x.ok).length} passed, ${rec.failures.length} failed`);
  return rec.failures.length ? 1 : 0;
})().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
