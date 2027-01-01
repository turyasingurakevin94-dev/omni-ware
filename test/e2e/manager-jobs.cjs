'use strict';
/*
 * The five jobs Kevin kept on 24 Dec 2026 (docs/canvas/manager/Added3.dc.html), end to end on
 * manager.html?demo by real taps: each as it goes, as it fails (&fail=<write>: "Not sent ·
 * Try again", the work kept), and with no signal (&offline: kept, "Waits"). Run from manager-flows.cjs:
 *
 *   node test/e2e/manager-flows.cjs details markups move-on give-trip opening
 */

const UNDO_S = 11000;

/** True when the element's text runs past its box (an ellipsis or a cut). */
const clipped = (k, sel) => k.p.locator(sel).first().evaluate((el) => [el, ...el.querySelectorAll('*')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow !== 'visible'));

/** Ggaba Stores' page (Money p4): Money → the debtor → OWES ›. */
async function ggaba(k) {
  await k.tab('money');
  await k.tap({ text: 'Ggaba Stores' }, 600);
  await k.tap({ sel: '.mg-mo-eye' }, 600);
}

async function openDetails(k) {
  await ggaba(k);
  await k.tap({ sel: '.mg-mo-det .mg-mo-pill' }, 600);
}

async function details(open) {
  let k = await open('');
  await openDetails(k);
  const dock = () => k.p.locator('.mg-mo-sheet .mg-mo-dock').innerText();
  k.check(/Nothing to save/.test(await dock()), 'Details: nothing changed → "Nothing to save"', await dock());
  await k.type('0701 266 914', { sel: '.mg-dt-box input.mono' });
  const d = await dock();
  k.check(/Grace sees/.test(d) && /Ggaba Stores changed/.test(d) && /Save · new phone/.test(d), 'the dock: Grace sees · Ggaba Stores changed · Save · new phone', d);
  k.check(/was\s*0772 418 330/.test(await k.all()), 'the old phone struck: was 0772 418 330 · changed');
  await k.tap({ sel: '.mg-mo-sheet .mg-mo-dock .mg-mo-ans' }, 900);
  const t = await k.toast(200);
  k.check(/Ggaba Stores changed/.test(t) && /Grace sees it/.test(t) && /Undo/.test(t), 'saved: "Ggaba Stores changed · Grace sees it" with Undo', t);
  k.check(/0701 266 914/.test(await k.text()), 'the customer page shows the new phone');
  k.check(!/Same phone/.test(await k.text()), 'a new phone: no longer "Same phone" as Gaba Stores');

  k = await open('&fail=editCustomer');
  await openDetails(k);
  await k.type('0701 266 914', { sel: '.mg-dt-box input.mono' });
  await k.tap({ sel: '.mg-mo-sheet .mg-mo-dock .mg-mo-ans' }, 900);
  let all = await k.all();
  k.check(/Not sent/.test(all) && /Try again/.test(all) && /0701 266 914/.test(await k.p.locator('.mg-dt-box input.mono').inputValue()), '&fail: "Not sent · Try again", the typing stays', all.slice(0, 300));
  await k.tap({ sel: '.mg-mo-errcard .mg-mo-pill' }, 900);
  k.check(/0701 266 914/.test(await k.text()) && !(await k.p.locator('.mg-dt-box').count()), 'Try again saves it: the sheet goes, the new phone shows');

  k = await open('&offline');
  await openDetails(k);
  await k.type('0701 266 914', { sel: '.mg-dt-box input.mono' });
  await k.tap({ sel: '.mg-mo-sheet .mg-mo-dock .mg-mo-ans' }, 900);
  all = await k.all();
  k.check(/Waits/.test(all) && /new phone 0701 266 914/.test(all), 'no signal: kept, the page says "new phone 0701 266 914 · Waits"', all.slice(0, 400));
}

async function openMarkups(k) {
  await k.tab('money');
  await k.tap({ sel: '.mg-mk-way' }, 600);
}

async function markups(open) {
  let k = await open('&state=markup');
  await k.tab('money');
  const row = await k.p.locator('.mg-mk-way').innerText();
  k.check(/Markups/.test(row) && /shop 25% · 1 to set/.test(row), 'Money\'s last row: Markups · shop 25% · 1 to set', row);
  await k.tap({ sel: '.mg-mk-way' }, 600);
  let all = await k.all();
  k.check(/SHOP'S MARKUP/.test(all) && /PVC pipe 4 in/.test(all) && /Shop's 25%\s*· 6/.test(all), 'the hero: the shop\'s 25%, 6 on it; To set: PVC pipe 4 in', all.slice(0, 300));
  k.check((await k.p.locator('.mg-mk-row').count()) === 6, 'Each item: six items with a stepper');
  await k.tap({ sel: '.mg-mk-rungs [role=radio] >> nth=2' }, 300);
  k.check(/Markup 30% ·\s*36,400/.test(await k.p.locator('.mg-mk-go').innerText()), 'a rung picks 30% · 36,400');
  await k.tap({ sel: '.mg-mk-rungs [role=radio] >> nth=1' }, 300);
  await k.tap({ sel: '.mg-mk-go' }, 500);
  k.check(/Undo/.test(await k.p.locator('.mg-mk-set').innerText()), 'Markup 25% · 35,000: the strip with Undo');
  await k.p.waitForTimeout(UNDO_S);
  all = await k.all();
  k.check(/Every item has a markup/.test(all) && (await k.p.locator('.mg-mk-row').count()) === 7, 'sent: To set is empty, PVC pipe joins Each item', all.slice(0, 300));
  await k.tap({ sel: '.mg-mk-row:has-text("Timber") button[aria-label^="More"]' }, 300);
  const d = await k.p.locator('.mg-mo-dock').innerText();
  k.check(/26\s*%/.test(await k.p.locator('.mg-mk-row:has-text("Timber")').innerText()) && /owner's log/.test(d) && /Save · 1 markup/.test(d), 'a step: 26%, the dock "Goes in the owner\'s log · Save · 1 markup"', d);
  await k.tap({ sel: '.mg-mo-dock .mg-mo-ans' }, 900);
  let t = await k.toast(200);
  k.check(/Saved\s+·\s+1\s+markup/.test(t) && !(await k.p.locator('.mg-mo-dock').count()), 'saved: "Saved · 1 markup", the dock goes', t);

  k = await open('&fail=defaultMarkup');
  await openMarkups(k);
  await k.tap({ label: 'Shop markup up' }, 300);
  k.check(/26%/.test(await k.p.locator('.mg-mk-hero').innerText()), 'the shop\'s markup steps to 26%');
  await k.tap({ sel: '.mg-mo-dock .mg-mo-ans' }, 900);
  all = await k.all();
  k.check(/Not saved/.test(all) && /Try again/.test(all), '&fail: "Not saved · Try again", the step stays', all.slice(0, 300));
  await k.tap({ sel: '.mg-mo-errcard .mg-mo-pill' }, 900);
  t = await k.toast(200);
  k.check(/Saved\s+·\s+1\s+markup/.test(t), 'Try again saves it', t);

  k = await open('&offline');
  await openMarkups(k);
  await k.tap({ sel: '.mg-mk-row:has-text("Cement") button[aria-label^="More"]' }, 300);
  await k.tap({ sel: '.mg-mo-dock .mg-mo-ans' }, 900);
  k.check(/Waits for signal/.test(await k.toast(200)), 'no signal: kept, "Waits for signal"');
  const crow = await k.p.locator('.mg-mk-row:has-text("Cement")').innerText();
  k.check(/26\s*%/.test(crow) && /42,840/.test(crow) && /Waits/.test(crow), 'R4-4: the kept step stays on its row, 26% · 42,840, with "Waits"', crow);
  k.check(!(await clipped(k, '.mg-mk-row:has-text("Cement") .t')), 'the Waits mark is not cut');
}

/** An order's own page by its route, as a push opens it (the list opens a late order's Stuck page). */
async function orderPage(k, id) {
  await k.p.evaluate((n) => sessionStorage.setItem('ow-manager-view', JSON.stringify({ at: Date.now(), stack: [{ id: 'orders', params: {} }, { id: 'orders/order', params: { id: n } }] })), id);
  await k.p.reload({ waitUntil: 'load' });
  await k.p.waitForTimeout(1500);
}

async function moveOn(open) {
  let k = await open('');
  await k.tab('orders');
  await k.tap({ text: '#0549' }, 700);
  let all = await k.all();
  k.check(/Ssali drives it/.test(all) && /not marked delivered/.test(all) && /Bills itself 24 h after delivery/.test(all) && /Brian sees: Delivered/.test(all), '#0549: Ssali drives it · Bills itself 24 h after delivery · Brian sees: Delivered', all.slice(0, 400));
  await k.tap({ sel: '.mg-mv-go' }, 500);
  const strip = await k.p.locator('.mg-orders-strip').innerText().catch(() => '');
  k.check(/#0549 · Delivered/.test(strip) && /Brian sees it/.test(strip) && /Undo/.test(strip), 'Move it on: "#0549 · Delivered · Brian sees it" with Undo', strip);
  await k.p.waitForTimeout(UNDO_S);
  all = await k.text();
  k.check(!(await k.p.locator('.mg-mv-go').count()) && !/Not sent/.test(all), 'sent: #0549 is delivered, nothing left to move');

  k = await open('');
  await k.tab('orders');
  // #0554 from the list: an order's page shows that order alone (LINEUP Ma-24).
  await k.tap({ text: '#0549' }, 700);
  k.check(!/#0554/.test(await k.all()), '#0549\'s page names no other order');
  k = await open('');
  await orderPage(k, 554);
  const off = k.p.locator('.mg-mv-go.off');
  k.check((await off.count()) === 1 && /Waits on Ndeeba's yes/.test(await off.innerText()) && (await off.isDisabled()), '#0554: the gate waits → "Waits on Ndeeba\'s yes", off');

  k = await open('&state=gate');
  await orderPage(k, 554);
  await k.tap({ sel: '.mg-mv-go' }, 400);
  await k.p.waitForTimeout(UNDO_S);
  all = await k.all();
  k.check(/Kept in Checking/.test(all) && /Ndeeba's yes/.test(all) && /Nudge Denis/.test(all), 'the gate keeps it anyway (the race): "Kept in Checking · Ndeeba\'s yes · Nudge Denis"', all.slice(0, 400));
  k.check(!/Not sent/.test(all), 'a refusal is said by its card, not as Not sent');

  k = await open('&fail=moveOn');
  await k.tab('orders');
  await k.tap({ text: '#0549' }, 700);
  await k.tap({ sel: '.mg-mv-go' }, 400);
  await k.p.waitForTimeout(UNDO_S);
  all = await k.all();
  k.check(/Not sent/.test(all) && /Try again/.test(all), '&fail: "Not sent · #0549 · Try again"', all.slice(0, 300));
  await k.tap({ sel: '.mg-orders-err .mg-orders-btn' }, 400);
  k.check(/Undo/.test(await k.p.locator('.mg-orders-strip').innerText().catch(() => '')), 'Try again sends the same move (held 10 s again)');

  k = await open('&offline');
  await k.tab('orders');
  await k.tap({ text: '#0549' }, 700);
  await k.tap({ sel: '.mg-mv-go' }, 400);
  await k.p.waitForTimeout(UNDO_S);
  all = await k.text();
  k.check(/Waits/.test(all) && !/Moving/.test(all), 'no signal: the move is kept, "Waits", never a spinner', all.slice(0, 400));

  // R4-6: the restock list's row after Not yet keeps its words whole.
  k = await open('');
  await k.tab('orders');
  await k.tap({ sel: 'button:has-text("Denis\'s list")' }, 400);
  await k.tap({ sel: '.mg-orders-stockrow' }, 700);
  await k.tap({ sel: '.mg-stk-row:has-text("Cement") .mg-stk-hold' }, 500);
  k.check(!(await clipped(k, '.mg-stk-row:has-text("Cement") .mg-stk-t .s')), 'R4-6: after Not yet, "1,360,000 · 6 weeks left" is not cut');
}

async function denisGive(k) {
  await k.tab('team');
  await k.tap({ text: 'Denis' }, 700);
  await k.tap({ sel: '.mg-tn-seg [role=radio] >> nth=1' }, 400);
}

async function giveTrip(open) {
  let k = await open('');
  await denisGive(k);
  let all = await k.all();
  k.check(/Trip · 11:30/.test(all) && /3 suppliers/.test(all) && /Namanve Sheets/.test(all) && /not out yet/.test(all), 'the trip: 11:30 · 3 suppliers · not out yet', all.slice(0, 400));
  const riders = await k.p.locator('.mg-tt-riders').innerText();
  k.check(/Joy Namata/.test(riders) && /may ride a trip/.test(riders) && /has it now/.test(riders) && !/Moses/.test(riders), 'who rides it: Joy (Store, may ride a trip), Denis has it now; never Sourcing', riders);
  k.check(/A trip is yours now/.test(all) && /A round, starting at Namanve Sheets/.test(all), 'Joy gets the trip.sent words');
  const d = await k.p.locator('.mg-ts-dock').innerText();
  k.check(/Joy · Denis see/.test(d) && /Given to Joy/.test(d) && /Give it to Joy/.test(d), 'the dock: Joy · Denis see · Given to Joy · Give it to Joy', d);
  await k.tap({ sel: '.mg-ts-dock .mg-ts-ans' }, 500);
  const held = await k.p.locator('.mg-ts-strip').innerText();
  k.check(/Given to Joy · trip 11:30/.test(held) && /Joy · Denis see it/.test(held) && /Undo/.test(held), 'Give it to Joy: "Given to Joy · trip 11:30 · Joy · Denis see it" with Undo', held);
  k.check(!(await clipped(k, '.mg-ts-strip')), 'R4-5: the strip is not cut');
  await k.p.waitForTimeout(UNDO_S);
  all = await k.p.locator('.mg-ts').innerText();
  k.check(!/Not sent/.test(all), 'sent');
  k.check(/Joy Namata[\s\S]*has it now/.test(all) && /Given to Joy/.test(all) && !/only Denis/.test(all) && (await k.p.locator('.mg-tt-card').count()) === 1, 'R4-5: after the Undo, the sheet shows Joy has it now; no wrong reason', all.slice(0, 400));

  k = await open('&fail=giveTrip');
  await denisGive(k);
  await k.tap({ sel: '.mg-ts-dock .mg-ts-ans' }, 500);
  await k.p.waitForTimeout(UNDO_S);
  all = await k.all();
  k.check(/Not sent · Try again/.test(all), '&fail: "Not sent · Try again"', all.slice(0, 300));
  await k.tap({ sel: '.mg-ts-dock .mg-ts-ans' }, 1200);
  // Given: Denis has no trip now, so the sheet is his nudge again.
  k.check(/Joy Namata[\s\S]*has it now/.test(await k.p.locator('.mg-tt-riders').innerText()) && !/Not sent/.test(await k.p.locator('.mg-ts-dock').innerText()), 'Try again gives it: the trip is Joy\'s now');

  k = await open('&offline');
  await denisGive(k);
  await k.tap({ sel: '.mg-ts-dock .mg-ts-ans' }, 500);
  await k.p.waitForTimeout(UNDO_S);
  k.check(/Waits/.test(await k.p.locator('.mg-ts-dock').innerText()), 'no signal: kept, "Waits"');
}

async function nansana(k) {
  await k.p.waitForTimeout(700);
  // No tap reaches a customer who owes nothing (Added3 draws no way in: R4-2, for Kevin); the push opens it.
  k.check(!(await clipped(k, '.mg-mo-det')), 'R4-2: the Details card is not cut');
  await k.tap({ sel: '.mg-mo-old .mg-mo-pill' }, 600);
}

async function opening(open) {
  let k = await open('&push=payment.ask.decided:customerId=nansana');
  await nansana(k);
  let all = await k.all();
  k.check(/180,000/.test(all) && /Another amount/.test(all) && /Another day/.test(all), 'Nansana (no bill yet): 180,000 · Another amount · Another day', all.slice(0, 300));
  await k.tap({ text: 'Another amount' }, 300);
  for (const key of ['1', '5', '000', '0']) await k.tap({ sel: `.ow-key:text-is("${key}")` }, 120);
  const typed = await k.p.locator('.mg-ob-type').innerText();
  k.check(/150,000/.test(typed) && /since 1 Oct/.test(typed) && /owes 0 → 150,000/.test(typed), 'the keypad: 150,000 · since 1 Oct · owes 0 → 150,000', typed);
  k.check(/Opening balance · 150,000/.test(await k.slideSays()), 'the slide: Opening balance · 150,000');
  await k.tap({ text: 'Another day' }, 300);
  await k.tap({ sel: '.mg-mo-day >> nth=3' }, 300);
  k.check(/since 14 Oct/.test(await k.p.locator('.mg-mo-sh-t').innerText()), 'Another day: since Wed 14');
  const fig = await k.p.locator('.mg-mo-obfig').innerText();
  k.check(/150,000/.test(fig) && /14 Oct/.test(fig) && !/1 Oct\s*$/.test(fig), 'R4-3: the big card shows what the slide saves: 150,000 since 14 Oct', fig);
  await k.slide('.mg-mo-sheet .mg-mo-dock .ow-knob');
  const ot = await k.toast(300);
  k.check(/Opening balance\s+·\s+150,000/.test(ot), 'slid: Opening balance · 150,000', ot);

  k = await open('&push=payment.ask.decided:customerId=ggaba');
  await nansana(k);
  k.check(!/Another amount/.test(await k.all()), 'Ggaba has traded: no other amount or day (0148)');

  k = await open('&fail=opening&push=payment.ask.decided:customerId=nansana');
  await nansana(k);
  await k.slide('.mg-mo-sheet .mg-mo-dock .ow-knob');
  all = await k.all();
  k.check(/Not sent · Try again/.test(all), '&fail: "Not sent · Try again"', all.slice(0, 300));

  k = await open('&offline&push=payment.ask.decided:customerId=nansana');
  await nansana(k);
  k.check(/Waits for signal/.test(await k.slideSays()), 'no signal: the slide waits for signal (a slide never queues)');
}

module.exports = { details, markups, 'move-on': moveOn, 'give-trip': giveTrip, opening };
