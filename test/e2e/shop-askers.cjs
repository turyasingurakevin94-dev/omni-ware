'use strict';
/*
 * The askers' side on screen, after the twenty answers (test/manager-testshop.test.js): each asker app that is
 * built and signs in on the test shop the same way (tools/test-shop/open.cjs), opened as the asker at 360 px.
 *   store.html as Musa       Today's "Done today" rows for what Ruth decided (the return, the count, the loss,
 *                            the check-in) and #0556 To load (its short settled)
 *   sales.html as Grace Orders: #0552 and #0556 out of Checking at the billed figure; #0558 gone (cancelled)
 *   sales.html as Faith Orders: #0570 packing (On credit); #0572 Not paid yet (Cash first, the race)
 * The Buyer (buyer.html, Denis) draws no word for a check-in taken or a carton answered: its pushes are checked
 * in push_outbox only. Where an asker app says the answer in its own words, not the agreed one (handover §5,
 * the Store), the check is "known".
 */
const K = require('./shop-drive.cjs');

async function orders(k) {
  await k.p.locator("nav a[href='#orders']").first().click();
  await k.p.waitForTimeout(1200);
  for (let i = 0; i < 6; i++) {
    const more = k.p.locator('button.ow-more').filter({ hasText: /Show \d+ more/ });
    if (!(await more.count())) break;
    await more.first().click(); await k.p.waitForTimeout(400);
  }
  return K.all(k);
}

/** The words of one order's row in Sales' Orders ("#0556 · Store packing 1,583,550"). */
async function orderRow(k, no) {
  const r = k.p.locator('.ow-orow', { hasText: no });
  return (await r.count()) ? (await r.first().innerText()).replace(/\s+/g, ' ') : '';
}

async function store(t, browser) {
  const k = await K.phone({ browser, email: 'musa@mukasa.test', app: 'store', wait: 6000 });
  try {
    const a = (await K.all(k)).replace(/\n/g, ' · ');
    // Today keeps the last three (Kevin, 1 Jan 2027); the rest are under See all.
    await k.p.getByText(/^See all/).first().click(); await k.p.waitForTimeout(1200);
    const done = (await K.all(k)).replace(/\n/g, ' · ');
    t.check(/Return · #0540 · [\d:]+ · RN · Ruth decided/.test(done), 'Store (Musa): Done today · Return #0540 · Ruth decided', done.slice(0, 400));
    t.check(/Counted · Aisle B[^·]* · [\d:]+ · RN · Accepted/.test(done), 'Store (Musa): Done today · Counted Aisle B · Accepted', done.slice(0, 400));
    t.check(/Reported · Cement[^·]* · [\d:]+ · RN · Ruth decided/.test(done) && /Reported · Padlock/.test(done), 'Store (Musa): Done today · both reports · Ruth decided');
    t.check(/Checked in · trip/.test(done), 'Store (Musa): Done today · Checked in · trip');
    t.check(/To load · #0556/.test(a), 'Store (Musa): #0556 (packed short, Bill what went) is To load');
    t.known(/Credit note raised/.test(done), 'Store (Musa) shows the agreed word "Credit note raised" for #0540', 'the Store says "Ruth decided" (handover §5 Store; store.html is not this build\'s)');
    t.known(/Count taken/.test(done), 'Store (Musa) shows the agreed word "Count taken"', 'the Store says "Accepted" (src/apps/store/today/parts.tsx:136)');
    t.known(/Written off/.test(done), 'Store (Musa) shows the agreed word "Written off"', 'the Store says "Ruth decided" (parts.tsx:137)');
  } finally { await k.close(); }
}

async function grace(t, browser) {
  const k = await K.phone({ browser, email: 'grace@mukasa.test', app: 'sales', wait: 5000 });
  try {
    await orders(k);
    const r556 = await orderRow(k, '#0556'), r552 = await orderRow(k, '#0552');
    t.check(/Store packing/.test(r556) && /1,583,550/.test(r556), 'Sales (Grace): #0556 packing at what went, 1,583,550', r556);
    t.check(/Store packing/.test(r552), 'Sales (Grace): #0552 out of Checking (Approved)', r552);
    t.check(!(await orderRow(k, '#0558')), 'Sales (Grace): #0558 is gone from her live orders (Cancelled)');
  } finally { await k.close(); }
}

async function faith(t, browser) {
  const k = await K.phone({ browser, email: 'faith@mukasa.test', app: 'sales', wait: 5000 });
  try {
    await orders(k);
    const r570 = await orderRow(k, '#0570'), r572 = await orderRow(k, '#0572');
    t.check(/Store packing/.test(r570), 'Sales (Faith): #0570 packing (On credit)', r570);
    t.check(/Not paid yet/.test(r572) && /540,000/.test(r572), 'Sales (Faith): #0572 "Not paid yet · 540,000" (Cash first)', r572);
  } finally { await k.close(); }
}

module.exports = { store, grace, faith };
