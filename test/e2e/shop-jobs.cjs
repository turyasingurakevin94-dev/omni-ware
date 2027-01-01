'use strict';
/*
 * The five jobs Kevin kept (24 Dec 2026; spec data §2i W46–W49, W34) on the test shop's real books, each by
 * taps on Ruth's phone and checked by SQL (test/manager-testshop.test.js). Each is `async (t, k)`.
 *   details   Kato's phone changed (W46): the customer row, a customer.edit line, the seller told (W33)
 *   markup    Timber one step up on Markups (W40 set_product_markup): the item's markup, a markup.set line
 *   moveOn    #0574 (packed, let go on credit) moved on twice → Delivered (W48); #0572 in Checking is refused
 *             by the gate. The test shop has no #0549 (the demo's): #0574 is the order out of the yard here.
 *   giveTrip  a trip of Denis's given to Joy (W49). The shop's one trip (TR-1009) is done by now, so one is
 *             put in as the Buyer's app leaves it (a direct write, named here)
 *   opening   Mukono (no bill in these books; the fresh start's 450,000) gets its opening balance (W34). No
 *             tap reaches a customer who owes nothing (R4-2): the page is opened as its push opens it
 *             (payment.ask.decided → money/customer), by the stack the app restores on load
 */
const D = require('./shop-db.cjs');
const K = require('./shop-drive.cjs');

const strays = (ch, ok) => ch.filter((c) => !ok.some((a) => { const [tb, key] = a.split(':'); return c.table === tb && (!key || String(c.key).split('|').pop() === key); }));
const logOf = (ch, task) => ch.some((c) => c.table === 'decision_log' && c.op === 'insert' && c.row.task === task && c.row.by === D.U.ruth);

async function tab(k, id) { await k.p.locator(`nav a[href='#${id}']`).first().click(); await k.p.waitForTimeout(900); }
async function tap(k, sel, ms = 800) { const el = k.p.locator(sel).first(); await el.waitFor({ state: 'visible', timeout: 6000 }); await el.click(); await k.p.waitForTimeout(ms); }

async function details(t, k) {
  const before = D.snap();
  await tab(k, 'money');
  await k.p.getByText('Kato Construction', { exact: true }).first().click();
  await k.p.waitForTimeout(800);
  await tap(k, '.mg-mo-det .mg-mo-pill');
  await k.p.locator('.mg-dt-box input.mono').first().fill('0701 266 914');
  await k.p.waitForTimeout(300);
  await tap(k, '.mg-mo-sheet .mg-mo-dock .mg-mo-ans');
  await k.p.waitForTimeout(K.SENT_MS);
  const ch = D.diff(before, D.snap());
  const c = ch.find((x) => x.table === 'customers');
  t.check(c && c.row.phone === '0701 266 914' && c.cols.join() === 'phone', 'Details: Kato\'s phone is 0701 266 914, nothing else on the customer', D.say(ch));
  t.check(logOf(ch, 'customer.edit'), 'Details: a customer.edit line in the owner\'s log');
  // W33: the salesperson who took Kato's latest order hears of it (the twins: Faith's).
  const seller = D.sql("select payload->>'takenBy' from saved_quotes where payload->>'customerId' = 'C001' and payload->>'takenBy' is not null order by payload->>'createdAt' desc, id desc limit 1");
  t.check(seller && ch.some((x) => x.table === 'push_outbox' && x.row.kind === 'customer.changed' && x.row.to_user === seller && /New phone 0701 266 914/.test(x.row.body)), 'Details: the salesperson who sold to Kato last is told "New phone 0701 266 914"', D.say(ch.filter((x) => x.table === 'push_outbox')));
  const s = strays(ch, ['customers:C001', 'decision_log', 'push_outbox']);
  t.check(!s.length, 'Details: nothing else moved', D.say(s));
}

async function markup(t, k) {
  const before = D.snap();
  await tab(k, 'money');
  await tap(k, '.mg-mk-way');
  await tap(k, '.mg-mk-row:has-text("Timber") button[aria-label^="More"]', 400);
  await tap(k, '.mg-mo-dock .mg-mo-ans', 1500);
  await k.p.waitForTimeout(3000);
  const ch = D.diff(before, D.snap());
  const p = ch.find((x) => x.table === 'products' && String(x.key).split('|').pop() === 'P-TMB');
  const m = p && p.row ? p.row : {};
  t.check(p && Number(m.wholesale_markup_value) === 26 && m.wholesale_markup_type === 'percent' && p.cols.sort().join() === 'wholesale_markup_type,wholesale_markup_value', 'Markup: Timber 25% → 26% (set_product_markup)', D.say(ch));
  t.check(logOf(ch, 'markup.set'), 'Markup: a markup.set line in the owner\'s log');
  const s = strays(ch, ['products:P-TMB', 'decision_log', 'push_outbox']);
  t.check(!s.length, 'Markup: nothing else moved', D.say(s));
  await k.p.reload(); await k.p.waitForTimeout(3500);
}

async function moveOnce(k, no) {
  await tab(k, 'orders');
  const row = () => k.p.getByText(no, { exact: true });
  // The order's row, folded groups opened ("Show 2 more").
  for (let i = 0; i < 6 && !(await row().count()); i++) {
    const more = k.p.locator('button').filter({ hasText: /Show \d+ more/ });
    if (!(await more.count())) break;
    await more.first().click(); await k.p.waitForTimeout(400);
  }
  await row().first().click();
  await k.p.waitForTimeout(900);
}

async function moveOn(t, k) {
  let before = D.snap();
  await moveOnce(k, '#0574');
  const go = await k.p.locator('.mg-mv-go').first().innerText().catch(() => '');
  t.check(/On the road/.test(go), '#0574: Move it on · On the road', go);
  await tap(k, '.mg-mv-go', 500);
  await k.p.waitForTimeout(K.SENT_MS);
  let q = D.rows("select status, payload->>'deliveredAt' d from saved_quotes where id = 574")[0];
  t.check(q.status === 'pending_delivery', '#0574 → On the road (pending_delivery)', q.status);
  await k.p.evaluate(() => sessionStorage.removeItem('ow-manager-view'));
  await k.p.reload(); await k.p.waitForTimeout(3500);
  await moveOnce(k, '#0574');
  const go2 = await k.p.locator('.mg-mv-go').first().innerText().catch(() => '');
  t.check(/Delivered/.test(go2), '#0574: then Move it on · Delivered', go2);
  await tap(k, '.mg-mv-go', 500);
  await k.p.waitForTimeout(K.SENT_MS);
  q = D.rows("select status, payload->>'deliveredAt' d, invoiced from saved_quotes where id = 574")[0];
  t.check(q.status === 'completed' && !!q.d && !q.invoiced, '#0574 → Delivered: deliveredAt stamped, not billed (it bills itself in 24 h)', JSON.stringify(q));
  let ch = D.diff(before, D.snap());
  t.check(ch.filter((c) => c.table === 'decision_log' && c.row.task === 'order.move').length === 2, 'Move it on: two order.move lines in the owner\'s log', D.say(ch));
  let s = strays(ch, ['saved_quotes:574', 'decision_log', 'push_outbox']);
  t.check(!s.length, 'Move it on: nothing else moved', D.say(s));
  await k.p.evaluate(() => sessionStorage.removeItem('ow-manager-view'));
  await k.p.reload(); await k.p.waitForTimeout(3500);

  // The gate: #0572 waits in Checking (Cash first and not paid; Owino not asked).
  before = D.snap();
  await moveOnce(k, '#0572');
  const off = k.p.locator('.mg-mv-go');
  const offWords = (await off.count()) ? (await off.first().innerText()).replace(/\s+/g, ' ') : '';
  if ((await off.count()) && !(await off.first().isDisabled())) {
    await off.first().click();
    await k.p.waitForTimeout(K.SENT_MS);
  }
  const a = await K.all(k);
  const said = (/Kept in Checking[^\n]*|Waits on [^\n]*/.exec(a) || [''])[0];
  t.check(!!said, `#0572: the gate refuses: "${said}"`, offWords || a.slice(0, 200));
  q = D.rows('select status from saved_quotes where id = 572')[0];
  t.check(q.status === 'draft', '#0572 stays in Checking', q.status);
  ch = D.diff(before, D.snap());
  s = strays(ch, ['saved_quotes:572']);
  t.check(!s.length && !ch.some((c) => c.table === 'saved_quotes' && c.cols.some((x) => x !== 'payload.gateHeldMove')), 'the gate: nothing moved (a held move at most)', D.say(ch));
  await k.p.reload(); await k.p.waitForTimeout(3500);
}

async function giveTrip(t, k) {
  // The Buyer's app leaves a trip so (src/core/buyer/supabase/trip.ts): Denis's, assigned, not out yet.
  D.sql(`insert into collection_trips(id, shop_id, supplier_id, status, assigned_worker_id, assigned_at, lines)
         values ('TR-1010', '${D.SHOP}', 'S02', 'assigned', 'W04', now(), '[{"productId":"P-CEM","productName":"Cement 50 kg","unit":"bag","qty":100,"expectedPrice":34000}]')`);
  await k.p.reload(); await k.p.waitForTimeout(3500);
  const before = D.snap();
  await tab(k, 'team');
  // Denis holds a trip and no late order: his tile opens Nudge · Give it to (Team p4).
  await k.p.locator('.mg-team-tile', { hasText: 'Denis' }).first().click();
  await k.p.waitForTimeout(800);
  await tap(k, '.mg-tn-seg [role=radio] >> nth=1', 600);
  const dock = (await k.p.locator('.mg-ts-dock').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const m = /Give it to (\w+)/.exec(dock);
  t.check(!!m, 'Give a trip: the dock offers "Give it to …"', dock);
  await tap(k, '.mg-ts-dock .mg-ts-ans', 500);
  await k.p.waitForTimeout(K.SENT_MS);
  const ch = D.diff(before, D.snap());
  const tr = ch.find((c) => c.table === 'collection_trips');
  const rider = m ? D.rows(`select id, user_id from staff where name ilike '${m[1]}%'`)[0] : null;
  t.check(tr && rider && tr.row.assigned_worker_id === rider.id && tr.row.status === 'assigned', `Give a trip: TR-1010 is ${m ? m[1] : '?'}'s now`, D.say(ch));
  t.check(rider && ch.some((c) => c.table === 'push_outbox' && c.row.kind === 'trip.sent' && c.row.to_user === rider.user_id && /A trip is yours now/.test(c.row.title)), `Give a trip: ${m ? m[1] : '?'} gets "A trip is yours now"`);
  t.check(ch.some((c) => c.table === 'push_outbox' && c.row.kind === 'trip.taken' && c.row.to_user === D.U.denis), 'Give a trip: Denis is told it is taken');
  const s = strays(ch, ['collection_trips:TR-1010', 'push_outbox', 'decision_log']);
  t.check(!s.length, 'Give a trip: nothing else moved', D.say(s));
}

async function opening(t, k) {
  const before = D.snap();
  await k.p.evaluate(() => sessionStorage.setItem('ow-manager-view', JSON.stringify([{ id: 'money', params: {} }, { id: 'money/customer', params: { customer: 'C003' } }])));
  await k.p.reload(); await k.p.waitForTimeout(3500);
  await tap(k, '.mg-mo-old .mg-mo-pill', 900);
  const said = await K.slide(k, '.mg-mo-sheet .mg-mo-dock .ow-knob');
  t.check(/Opening balance · 450,000/.test(said), 'Opening: the slide says "Opening balance · 450,000"', said);
  await k.p.waitForTimeout(2500);
  const ch = D.diff(before, D.snap());
  const c = D.rows("select debt from customers where id = 'C003'")[0];
  const l = D.rows("select type, amount, note from customer_debt_log where customer_id = 'C003'");
  t.check(Number(c.debt) === 450000 && l.length === 1 && l[0].type === 'charge' && Number(l[0].amount) === 450000 && l[0].note === 'Opening balance', 'Opening: Mukono owes 450,000, one "Opening balance" charge', JSON.stringify({ c, l }));
  t.check(ch.some((x) => x.table === 'decision_log' && x.row.task === 'debt.open'), 'Opening: a debt.open line in the owner\'s log', D.say(ch));
  const s = strays(ch, ['customers:C003', 'customer_debt_log', 'fresh_starts', 'entity_id_counters', 'decision_log', 'push_outbox']);
  t.check(!s.length, 'Opening: nothing else moved', D.say(s));
}

/**
 * Every setting the Manager keeps, saved and then read back twice: from the books, and on the same screen without
 * a reload (live, 28 Dec 2026: goals always ended in an error on the counter's row, and a saved markup went back
 * to the old figure on screen).
 */
async function settings(t, k) {
  const e0 = k.errors.length;
  const goal = (uid, from) => Number(D.sql(`select coalesce(max((body->>'aim')::numeric), 0) from manager_notes where kind = 'target' and status = 'open' and body->>'who' = '${uid}' and body->>'from' = '${from}'`));
  const [first, next] = D.rows("select to_char(date_trunc('month', (now() at time zone 'Africa/Kampala')), 'YYYY-MM-DD') a, to_char(date_trunc('month', (now() at time zone 'Africa/Kampala')) + interval '1 month', 'YYYY-MM-DD') b").map((r) => [r.a, r.b])[0];
  const text = async (sel) => (await k.p.locator(sel).first().innerText()).replace(/\s+/g, ' ');

  // Goals: one person one million up, saved; the counter's row, which the books cannot keep, does not stop it.
  await tab(k, 'team');
  await tap(k, '.mg-team-sold');
  const was = goal(D.U.grace, first), brian = goal(D.U.brian, first);
  const row = '.mg-tg-person:has-text("Grace")';
  await tap(k, `${row} button[aria-label^="More"]`, 300);
  await tap(k, '.mg-tg-save', 4500);
  const to = Math.round(was / 1e6) * 1e6 + 1e6;
  t.check(goal(D.U.grace, first) === to, `Goals: Grace ${was} → ${to}`, String(goal(D.U.grace, first)));
  t.check(goal(D.U.brian, first) === brian && Number(D.sql(`select count(*) from manager_notes where kind = 'target' and body->>'who' = '${D.U.brian}'`)) === 1, 'Goals: Brian\'s is not written again');
  t.check((await text(row)).replace(/ /g, '').includes(`${to / 1e6}M`) && /Nothing to save/.test(await text('.mg-tg-save')) && !/aim above zero|no login/.test(await K.all(k)), 'Goals: the page says the new goal and no error', await text(row));
  // Next month, one tap: every person with a goal, the counter left out.
  await tap(k, '.mg-tg-next .mg-team-pill', 500);
  await k.p.waitForTimeout(K.SENT_MS + 1500);
  t.check(goal(D.U.grace, next) === to && goal(D.U.brian, next) > 0 && goal(D.U.faith, next) > 0, 'Goals: next month is set for Grace, Brian and Faith');

  // A stage limit and the hold line, together.
  const lim = await text('.mg-tg-tile');
  await tap(k, '.mg-tg-tile', 300);
  await tap(k, '.mg-tg-hold button[aria-label^="More"]', 300);
  const want = await text('.mg-tg-tile');
  await tap(k, '.mg-tg-save', 4500);
  const pre = JSON.parse(D.sql('select presets from app_settings limit 1'));
  t.check(want !== lim && (await text('.mg-tg-tile')) === want && Number((pre.orderStageLimits || {}).draft) > 0, `Stage limit: ${lim} → ${want}, in the books and on screen`, JSON.stringify(pre.orderStageLimits));
  t.check(Number((pre.creditHold || {}).days) === 22 && /22/.test(await text('.mg-tg-hold .ow-stepper')), 'Hold line: 22 days, in the books and on screen', JSON.stringify(pre.creditHold));

  // An amount markup (most of the live shop's) made a percent, then Undo: the amount is back, and the screen says each.
  D.sql("update products set wholesale_markup_type = 'fixed', wholesale_markup_value = 9000 where id = 'P-CEM'");
  await k.p.evaluate(() => sessionStorage.removeItem('ow-manager-view'));
  await k.p.reload(); await k.p.waitForTimeout(3500);
  await tab(k, 'money');
  await tap(k, '.mg-mk-way');
  const cem = '.mg-mk-row:has-text("Cement")';
  const mk = () => D.sql("select wholesale_markup_type || ' ' || wholesale_markup_value from products where id = 'P-CEM'");
  t.check((await text(cem)).includes('+9,000'), 'Markups: an amount is shown as the amount', await text(cem));
  await tap(k, `${cem} .mg-mk-fix`, 400);
  const pct = (/(\d+) ?%/.exec(await text(`${cem} .ow-stepper`)) || [])[1];
  await tap(k, '.mg-mo-dock .mg-mo-ans', 3500);
  t.check(mk() === `percent ${pct}` && (await text(cem)).replace(/ /g, '').includes(`${pct}%`) && !(await text(cem)).includes('+9,000'), `Markups: saved as ${pct}%, and the row says it`, `${mk()} · ${await text(cem)}`);
  await k.p.getByRole('button', { name: /^Undo/ }).first().click(); await k.p.waitForTimeout(3500);
  t.check(mk() === 'fixed 9000' && (await text(cem)).includes('+9,000'), 'Markups: Undo puts the amount back, and the row says it', `${mk()} · ${await text(cem)}`);
  await tap(k, 'button[aria-label="Shop markup up"]', 300);
  await tap(k, '.mg-mo-dock .mg-mo-ans', 3500);
  const dm = JSON.parse(D.sql('select presets from app_settings limit 1')).defaultMarkup || {};
  t.check(Number(dm.wholesaleValue) === 26 && (await text('.mg-mk-hero .fig')).includes('26%'), 'Markups: the shop\'s 26%, in the books and on screen', JSON.stringify(dm));

  // A promise: on the debtor's page as soon as it is saved.
  await tab(k, 'money').catch(() => undefined);
  if (await k.p.locator('[aria-label="Back to Money"]').count()) await tap(k, '[aria-label="Back to Money"]');
  const n = Number(D.sql('select count(*) from payment_promises'));
  await k.p.getByText('Kyaligonza', { exact: false }).first().click(); await k.p.waitForTimeout(900);
  await tap(k, '.mg-mo-dock button:has-text("Promise")', 900);
  await tap(k, '[role=dialog] .mg-mo-ans.white', 500);
  await k.p.waitForTimeout(K.SENT_MS + 1500);
  t.check(Number(D.sql('select count(*) from payment_promises')) === n + 1 && /Promises/.test(await K.all(k)), 'Promise: kept in the books, and on their page', (await K.all(k)).slice(0, 300));
  const bad = k.errors.slice(e0).filter((e) => e.status >= 400 || e.page);
  t.check(!bad.length, 'Settings: nothing refused', JSON.stringify(bad));
}

module.exports = { details, markup, moveOn, giveTrip, opening, settings };
