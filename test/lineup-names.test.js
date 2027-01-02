#!/usr/bin/env node
'use strict';
/*
 * The line-up walks (docs/audit/cross-app/LINEUP.md), kept fixed:
 *   H1-1  two people with one first name never read the same in a list of people;
 *   C4-2  the Manager's price typed keeps the cost in sight.
 */
const path = require('path');
const fs = require('fs');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('line-up names and the price typed');
const N = require(path.join(ROOT, 'src/core/names.ts'));

const team = ['Akello Grace', 'Akello Byaruhanga', 'Nakato Mary', ''];
t.check(N.nameAmong('Nakato Mary', team) === 'Nakato', 'a first name nobody shares stays short');
t.check(N.nameAmong('Akello Grace', team) === 'Akello Grace' && N.nameAmong('Akello Byaruhanga', team) === 'Akello Byaruhanga', 'a shared first name is said in full, both rows');
t.check(N.nameAmong('akello grace', ['AKELLO B', 'akello grace']) === 'akello grace', 'the case of the letters does not hide a shared name');
const goals = fs.readFileSync(path.join(ROOT, 'src/apps/manager/team/Goals.tsx'), 'utf8');
t.check(/nameAmong\(x\.p\.name, rows\.map/.test(goals), 'Goals names each person through that one rule');
t.check(/name = nameAmong\(s\.name, p\.b\.team\.filter/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/team/Team.tsx'), 'utf8')), 'and so does the Team page');
const pad = fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/pricecard.tsx'), 'utf8');
t.check(/· cost \$\{money\(p\.floor\)\}/.test(pad), 'the price typed says the cost beside "Price, a kg"');

/* E-7-1: goods bought in for an order, packed and gone, are not "on shelf" in Sales until the bill takes them off the books */
{
  const R = require(path.join(ROOT, 'src/core/supabase/rows.ts'));
  const line = (o) => ({ itemId: 'P1', variantIdx: null, qty: 2, from: 'supplier', state: 'waiting', ...o });
  const order = (lines, o) => ({ invoiced: false, voided: false, cancelled: false, stage: 'delivered', lines, ...o });
  const held = (os) => [...R.heldOf(os).values()].reduce((a, b) => a + b, 0);
  t.check(held([order([line({ state: 'packed', came: true })])]) === 2, 'bought in, received, packed, delivered, not billed: still held (2)');
  t.check(held([order([line({ state: 'came', came: true })])]) === 2 && held([order([line({ from: 'shelf', state: 'packed' })])]) === 2, 'received and waiting to pack, or a shelf line: held, as before');
  t.check(held([order([line({ state: 'packed' })])]) === 0, 'a bought-in line never counted in holds nothing: it was never on the books');
  t.check(held([order([line({ came: true })], { invoiced: true })]) === 0 && held([order([line({ came: true })], { stage: 'checking' })]) === 0, 'billed, or still in Checking: nothing held');
  const pb = R.priceBookOf([{ id: 'P1', name: 'Anchor Bolts', category: 'Fasteners' }], [], [], [], {});
  t.check(R.lineOf({ productId: 'P1', supplierId: 'S1', qty: 2, receivedQty: 2, pickStatus: 'done' }, pb).came === true && !R.lineOf({ productId: 'P1', supplierId: 'S1', qty: 2 }, pb).came, 'a line says it came in from its receivedQty, packed or not');
}

/* C4-1: "No markup on this item" offers the way to the cause, Money · Markups, beside the price for this order */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/price.tsx'), 'utf8');
  t.check(/secondary: \{ label: 'Markups', on: \(\) => nav\.push\('money\/markups'\) \}/.test(src), 'the no-markup ask has a second button to Money · Markups');
  t.check(/'money\/markups'/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/shell/routes.ts'), 'utf8')), 'and that page exists');
}

/* Ma-2: a delivered order's own screen says it bills itself, and when */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/Order.tsx'), 'utf8');
  t.check(/right=\{toBillThemselves\(b\)\.some\(\(x\) => x\.id === o\.id\) \? `bills itself \$\{inWords\(billsIn\(o, now\.value\)\)\}`/.test(src), 'the Lines head of a delivered, unbilled order reads "bills itself in 6 h 05 m"');
  const W = require(path.join(ROOT, 'src/core/manager/watch.ts'));
  t.check(W.inWords(W.billsIn({ deliveredAt: 0 }, 0)) === 'in 24 h 00 m' && W.billsIn({ deliveredAt: null }, 5) === 0, 'the same clock To bill shows: 24 hours after delivery');
}

/* Ma-1: the stuck card previews a nudge only for someone else */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/OrderCard.tsx'), 'utf8');
  t.check(/const nudged = holder && holder\.id !== b\.me\.id && holder\.userId && p\.stuck \? holder : null;/.test(src), 'no "sees: … nudged you" for an order the Manager holds themself');
}

/* Ma-3: "Found" is the Buyer's word; a line past Buying does not carry it */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/Order.tsx'), 'utf8');
  t.check(/stale = !!p\.bought && k === 'found'/.test(src) && /\{f && !stale && <span class=\{'mg-orders-pill '/.test(src) && /bought=\{STAGES\.indexOf\(o\.stage\) > 1\}/.test(src), 'a line of an order in Packing or later shows no "Found" chip; "Price up", "Not found" and "Price coming" still show');
}

/* E-1-4: "Bill what went" keeps the Manager's price answer, so a delivered order does not ask for its price again */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/core/manager/supabase/write.ts'), 'utf8');
  t.check(/it\.qty = l\.picked; if \(it\.priceReview && it\.priceReview\.state\) it\.priceReview = \{ \.\.\.it\.priceReview, qty: l\.picked \};/.test(src), 'settling a short pick carries the price answer to the quantity that went');
}

/* G6-1: a closed day with nobody owing ends on "Back to Today", not "Send who owes" */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/accounts/cash/Closed.tsx'), 'utf8');
  t.check(/pic\.sent \|\| !pic\.ws\.length \? <button[^>]*onClick=\{nav\.home\}>Back to Today/.test(src), 'nobody owes: the Closed screen offers Back to Today');
}

/* So-6: a supplier with no phone is not a dead end in Sourcing */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/sourcing/decide/Ask.tsx'), 'utf8');
  t.check(/!canAsk && one/.test(src) && /nav\.replace\('decide\/price', \{ supplier: s\.id, ask: one\.id, add: 1 \}\)/.test(src) && />Type their price</.test(src), 'no phone: the ask sheet offers "Type their price" (the price sheet that exists)');
}

/* Bu-8: after a trip is handed in, a new stop to buy opens the plan, not the old "Handed in" */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/buyer/trip/Trip.tsx'), 'utf8');
  t.check(/raw\.trip\.state === 'in' && planStops\(raw\)\.length === 0 \? <Done/.test(src), 'the handed-in trip shows only while nothing is left to plan');
}

/* G6-2: a write refused because the day is closed offers "Open again", not a retry that cannot work */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/accounts/shell/store.ts'), 'utf8');
  t.check(/is closed\\\./.test(src) && /retryWord: 'Open again', retry: \(\) => nav\.push\('cash\/closed'/.test(src), 'closed day: the toast opens the closed day');
  t.check(/p\.retryWord \|\| 'Try again'/.test(fs.readFileSync(path.join(ROOT, 'src/ui/toast.tsx'), 'utf8')), 'the toast\'s retry button can carry its own word');
}

/* Ac-4: cash given with no stop paid from it is still with the Buyer, never "is back" */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/apps/accounts/today/Rows.tsx'), 'utf8');
  t.check(/const unused = !t\.stops\.length;/.test(src) && /unused \? `With \$\{name\}` : `\$\{name\} is back`/.test(src) && /unused \? 'Take back' : x\.over \? 'Pay back' : 'Count'/.test(src), 'a trip not started reads "With Sam · Trip not started · Take back"');
}

/* Ow-1: the Owner app asks "Which shop?" when the sign-in opens more than one, with the one shared screen */
{
  const st = fs.readFileSync(path.join(ROOT, 'src/apps/owner/shell/store.ts'), 'utf8'), rd = fs.readFileSync(path.join(ROOT, 'src/core/owner/supabase/read.ts'), 'utf8');
  t.check(/s\.shops\.length > 1 && !s\.shops\.some\(\(x\) => x\.shopId === chosenShop\(\)\)/.test(st) && /'the Owner app', chosenShop\(\)\)/.test(rd), 'two shops and none chosen: the Owner app asks which');
  t.check(!fs.existsSync(path.join(ROOT, 'src/apps/sales/shell/whichshop.css')) && /ui\/WhichShop\.tsx/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/shell/WhichShop.tsx'), 'utf8')) && /ui\/WhichShop\.tsx/.test(fs.readFileSync(path.join(ROOT, 'src/apps/owner/shell/App.tsx'), 'utf8')), 'Sales and the Owner share one "Which shop?" screen');
}

/* C8-1: the money gate treats "no carrier" as not carried, so the ask at the gate goes through (0208) */
{
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0208_the_gate_lets_the_ask_through.sql'), 'utf8');
  t.check(/carried boolean := coalesce\(jsonb_typeof\(coalesce\(new\.payload, '\{\}'::jsonb\) -> 'carrier'\) = 'object', false\);/.test(sql) && /hint = 'OWCSH'/.test(sql), '0208: carried is never NULL, and the hold still raises OWCSH for goods that leave');
}

/* C8-3, C8-4: the gate says where the ask stands; a pickup is not a truck */
{
  const g = fs.readFileSync(path.join(ROOT, 'src/apps/store/out/GateHeld.tsx'), 'utf8');
  t.check(/asked · <i>\{clock\(ask\.at\)\} · waiting<\/i>/.test(g) && /ans\.decision === 'cash' \? 'money first' : 'let it go'/.test(g) && /r && !o\.letGoAsk \? \[/.test(g), 'the gate shows "asked · waiting" then the answer, and does not offer to ask twice');
  t.check(!/0772000101/.test(g), 'no phone number is written in the gate code');
  t.check(/'Waits at the gate'/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/storecredit.tsx'), 'utf8')), 'a pickup with no carrier reads "Waits at the gate", not "Truck waits"');
}

/* D5-1: money waiting at the gate is a job on Sales' Today */
{
  const d = fs.readFileSync(path.join(ROOT, 'src/apps/sales/today/data.ts'), 'utf8'), v = fs.readFileSync(path.join(ROOT, 'src/apps/sales/today/Today.tsx'), 'utf8');
  t.check(/return mine\(b\)\.filter\(\(o\) => readyToCollect\(o\) && !o\.invoiced && !o\.cancelled && !o\.voided && !o\.qa && orderOwes\(o\) > 0 && !leavesUnpaid\(b, o\)/.test(d) && /&& !o\.shortWaits\);/.test(d) && /take\.length \+ gate\.length/.test(d), 'needs() counts orders ready to collect that still owe');
const c = fs.readFileSync(path.join(ROOT, 'src/apps/sales/today/ToCollect.tsx'), 'utf8');
  t.check((v.match(/kind="take" title="Take payment"/g) || []).length === 1 && /go\('customers\/pay', \{ customer: nd\.gate\[0\]\.customerId \|\| '', order: nd\.gate\[0\]\.id \}\)/.test(v), 'one Take payment row; a single order at the gate opens its payment');
  t.check(/gate\.map\(\(o\) => <GateRow/.test(c) && /go\('customers\/pay', \{ customer: o\.customerId \|\| '', order: o\.id \}\)/.test(c), 'more than one: To collect has a Take on each (Sa-22)');
}

/* E-9-1: the pack card packs only what came; C8-5: let go on credit is not "Paid" */
{
  const P = require(path.join(ROOT, 'src/core/store/pack.ts'));
  t.check(P.cameShort({ supplierId: 'S1', receivedAt: 1, receivedQty: 1, qty: 2 }) === 1 && P.cameShort({ supplierId: 'S1', receivedAt: 1, receivedQty: 2, qty: 2 }) === null && P.cameShort({ supplierId: '__stock__', receivedAt: null, receivedQty: null, qty: 2 }) === null, 'cameShort: 1 of 2 came → 1; all came or a shelf line → null');
  const c = fs.readFileSync(path.join(ROOT, 'src/apps/store/pack/FullLine.tsx'), 'utf8');
  t.check(/came != null && !failed \? <button type="button" class="fl-btn amber"/.test(c) && /of \$\{l\.qty\} came/.test(c), 'fewer came: no red "Packed · 2", an amber "Pack short · 1 of 2" and "1 of 2 came"');
  t.check(/goWord\(o\)/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/out/Gate.tsx'), 'utf8')), 'the gate says "On credit" for an order let go unpaid');
}

/* Ma-12: the Manager can invoice a delivered order now, from the order (spec 04-screens-manager row 8) */
{
  const o = fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/Order.tsx'), 'utf8'), bn = fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/BillNow.tsx'), 'utf8');
  t.check(/toBillThemselves\(b\)\.some\(\(x\) => x\.id === o\.id\) && <BillNow/.test(o) && /act\('invoiceNow', p\.id\)/.test(bn), 'a delivered order that bills itself carries "Invoice now"; invoice_order is the writer');
}

/* Ma-13: an invoiced order says so on its head; G6-4: a closed day's dock is Back to Today */
{
  t.check(/o\.invoiced \? ' · billed' : ''/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/orders/Order.tsx'), 'utf8')), 'the Manager\'s order head reads "· billed" once invoiced');
  const c = fs.readFileSync(path.join(ROOT, 'src/apps/accounts/cash/Closed.tsx'), 'utf8');
  t.check(/opening \? <OpenAgain day=\{c\.day\} \/> : pic \? <SendDock pic=\{pic\} \/> : <button[^>]*onClick=\{nav\.home\}>Back to Today/.test(c) && /useState\(!!p\.again\)/.test(c), 'a past closed day opens on Back to Today; the slide to open it again comes only after asking');
}

/* Bu-9: a found line whose order still waits for the Manager's price is held on the plan, not a stop */
{
  const R = require(path.join(ROOT, 'src/core/buyer/rules.ts'));
  const line = { key: 'l1', ruthDecides: true }, order = { id: 1, status: 'draft', lines: [line] };
  t.check(R.waitsPrice({ state: 'found', order, line }) === true && R.waitsPrice({ state: 'found', order: { ...order, status: 'awaiting_goods' }, line }) === false && R.waitsPrice({ state: 'asked', order, line }) === false, 'waitsPrice: found, still in Checking, a price to decide');
  t.check(/\|\| waitsPrice\(r\)\);/.test(fs.readFileSync(path.join(ROOT, 'src/core/buyer/rules.ts'), 'utf8')), 'tripPlan holds it');
}

/* St-9: a person's first name comes from the one name rule in every app, so "The owner" never reads "The" */
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []);
  const bad = walk(path.join(ROOT, 'src/apps')).filter((f) => /\b(ruth|denis|moses|joseph|who|driver|me|asker)\.name\.split\(' '\)\[0\]/.test(fs.readFileSync(f, 'utf8')));
  t.check(bad.length === 0, 'no app cuts a person\'s name by hand');
  t.check(/`Supplier \$\{firstWord\(s\.name\)\} owes us`/.test(fs.readFileSync(path.join(ROOT, 'src/apps/accounts/today/Rows.tsx'), 'utf8')), 'Accounts says it is a supplier who owes us (Ac-8)');
}

/* E-4-4: a bill a credit note has emptied reads "Credit note · nothing to pay" in Sales, never "Not paid yet 0" */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/view.ts'), 'utf8');
  t.check(/credited > 0 && total <= 0\) right = \{ k: 'Credit note', v: credited, tone: 'good', note: 'nothing to pay' \}/.test(v) && /left\.note = `\$\{credited\.toLocaleString\('en-US'\)\} credited`/.test(v), 'the credit note shows on the order\'s money tiles');
}

/* E-4-2: a return worth more than the customer owes reads "kept as a deposit" on the Manager's card, never a minus debt */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/return.tsx'), 'utf8');
  t.check(/now=\{Math\.max\(0, m\.owesAfter\)\}/.test(v) && /Deposit held/.test(v), 'no minus debt on the return card');
}

/* St-10: the gate's return: with no photo yet, its one button takes it, and a damaged hose is not "torn bags" */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/store/in/Return.tsx'), 'utf8');
  t.check(/wantsPhoto \? shoot\(\) : send\(\)/.test(v) && !/'torn bags'/.test(v), 'with no photo yet, the button at the gate takes it');
}

/* E-4-7: the Store's Coming in tile counts a return at the gate */
{
  t.check(/count: coming\.length \+ backs/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/today/parts.tsx'), 'utf8')), 'returns are counted on the tile');
}

/* E-4-8: a return page reopened after the answer, with nothing left to come back, says so and asks for nothing */
{
  t.check(/r\.lines\.every\(\(l\) => l\.left <= 0\)\) return <Screen[^\n]*Nothing left to come back\./.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/in/Return.tsx'), 'utf8')), 'no dead return form');
}

/* A1-10: an order sold again after a full return is not "Taken twice?" */
{
  const W = require(path.join(ROOT, 'src/core/manager/watch.ts'));
  const o = (id, at, more) => ({ id, customerId: 'c1', stage: 'completed', createdAt: at, lines: [{ name: 'Hose', qty: 1 }], total: 47700, invoiced: false, heldCode: null, twinOk: [], ...more });
  t.check(W.twins({ orders: [o(1, 0, { invoiced: true, total: 0 }), o(2, 3600e3)] }).length === 0 && W.twins({ orders: [o(1, 0), o(2, 3600e3)] }).length === 1, 'a fully returned bill is no twin; two live ones still are');
  t.check(W.toBillThemselves({ orders: [o(1, 0, { invoiced: true, total: 0 }), o(2, 3600e3)] }).some((x) => x.id === 2), 'so the second one bills itself');
  /* A1-14: two orders each paid in full are real: nobody is asked */
  t.check(W.twins({ orders: [o(1, 0, { paid: 47700 }), o(2, 3600e3, { paid: 47700 })] }).length === 0 && W.twins({ orders: [o(1, 0, { paid: 47700 }), o(2, 3600e3, { paid: 0 })] }).length === 1, 'paid twice is real; an unpaid copy is still asked');
  t.check(W.takenTwice({ orders: [o(1, 0), o(2, 3600e3)] }).length === 0 && W.takenTwice({ orders: [o(1, 0), o(2, 3600e3, { stage: 'preparing' })] }).length === 1 && W.toBillThemselves({ orders: [o(1, 0), o(2, 3600e3)] }).length === 2, 'both handed over: both real, both bill themselves; a copy still in the yard is asked about');
}

/* E-1-9: paid in full, then packed short: every phone says where the rest goes */
{
  const M = require(path.join(ROOT, 'src/core/money.ts'));
  t.check(M.overSay(34980, 17490, true) === '17,490 is a deposit' && M.overSay(34980, 17490, false) === '17,490 to give back' && M.overSay(17490, 17490, true) === '', 'paid more than it comes to: a deposit, or handed back to a walk-in');
  const uses = ['src/apps/sales/orders/view.ts', 'src/apps/manager/decide/kinds/short.tsx'].every((f) => /overSay\(/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  t.check(uses && /then it can go/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/pack/Packed.tsx'), 'utf8')), 'Sales and the Manager say it; the yard is not told to wait for money already paid');
}

/* A1-9: "Not paid yet · Take payment" on Placed opens the payment */
{
  t.check(/<button type="button" class="sl-step2 pay" onClick=\{\(\) => nav\.replace\('customers\/pay', \{ customer: o\.customerId \|\| '', order: o\.id \}\)\}>/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Placed.tsx'), 'utf8')), 'the row that says Take payment takes it');
}

/* E-8-2: a count sent is not kept on the phone, so the next ten starts blind */
{
  const r = fs.readFileSync(path.join(ROOT, 'src/apps/store/shelf/Round.tsx'), 'utf8'), c = fs.readFileSync(path.join(ROOT, 'src/apps/store/shelf/counting.ts'), 'utf8');
  t.check(/keepDraft\(aisle, s\.phase === 'sent' \|\| s\.phase === 'kept' \? null : d\)/.test(r), 'the kept count goes when it is sent');
  t.check(/k\.day === new Date\(\)\.toDateString\(\)/.test(c), 'a count kept on another day is not carried over');
}

/* E-8-3: the Store shelf says "6 rolls": a unit outside its own table goes through the one unit rule */
{
  t.check(/: unitsOf\(n, u\)\);/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/shelf/parts.tsx'), 'utf8')) && /unit=\{unitWord\(l\.unit, 2\)\}/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/shelf/panels.tsx'), 'utf8')), 'plural units on the count');
}

/* A1-11: a kept order reads the shelf again when it is resumed */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/model.ts'), 'utf8');
  t.check(/cur\.value = \{ \.\.\.x, lines: joined\(x\.lines\)\.map\(shelfNow\) \}/.test(v) && /l\.from === 'none' && !l\.supplierId && has\) return \{ \.\.\.l, from: 'shelf', supplierId: '__stock__' \}/.test(v), 'a resumed line is sourced from today\'s shelf');
}

/* E-6-7: a cancelled order's lines wait on nobody */
{
  t.check(/if \(o\.cancelled \|\| o\.voided\) return null;\n    if \(l\.state === 'nosupplier'\)/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/view.ts'), 'utf8')), 'no buyer words on a cancelled order');
}

/* A4-3: the change tiles add up: what is under the smallest note shows as coins */
{
}

/* A1-12: Placed does not leave by itself while its own "Take payment" waits */
{
  t.check(/const stay = !!b && !!o && o\.stage === 'packing' && o\.paid < orderTotal\(o\) && !leavesUnpaid\(b, o\);/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Placed.tsx'), 'utf8')) && /if \(!here \|\| stay\) return undefined;/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Placed.tsx'), 'utf8')), 'the unpaid Placed screen stays');
}

/* A4-4: on the counter's Sold screen the + starts a new, empty sale: "New sale", since "Sell again" means an old order's items (GLOSSARY) */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/sales/counter/Sold.tsx'), 'utf8');
  t.check(/label: 'New sale'/.test(v) && !/label: 'Sell again'/.test(v), 'one word per concept on the counter');
}

/* E-4-9: the Manager's return card says why the goods come back */
{
  t.check(/\[c\.a\.reason, said\]\.filter\(Boolean\)\.join\(' · '\)/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/return.tsx'), 'utf8')), 'the reason is on the card');
}

/* E-4-10: a return on a delivered, unbilled order: the Manager's slide bills it first, then raises the credit note */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/core/manager/supabase/write.ts'), 'utf8');
  t.check(/if \(row && row\.status === 'completed' && !row\.invoiced\) await call\(sb, 'invoice_order', \{ p_shop_id: s\.shopId, p_quote_id: orderId \}\);\n      await call\(sb, 'raise_credit_note'/.test(v), 'bill, then credit note, each by its own writer');
}

/* 0210 · a deposit counts as payment: the one rule in Sales (depositCovers) and in the database (ow_money_hold) */
{
  const W = require(path.join(ROOT, 'src/core/owing.ts'));
  const line = { qty: 1, price: 47700, state: null }, o = (id, more) => ({ id, customerId: 'c1', stage: 'packing', lines: [line], charges: [], discount: 0, credit: null, credited: 0, paid: 0, payments: [], invoiced: false, voided: false, cancelled: false, ...more });
  const b = (owes, orders) => ({ customers: [{ id: 'c1', owes }], orders });
  const a = o(1);
  t.check(W.depositCovers(b(-50000, [a]), a) === true, 'a 50,000 deposit covers a 47,700 order');
  t.check(W.depositCovers(b(-40000, [a]), a) === false && W.depositCovers(b(0, [a]), a) === false && W.depositCovers(b(120000, [a]), a) === false, 'too small a deposit, none, or a debt does not');
  const out = o(2, { stage: 'delivered' });
  t.check(W.depositCovers(b(-50000, [a, out]), a) === false && W.depositCovers(b(-95400, [a, out]), a) === true, 'another unbilled order already out leans on the deposit first');
  t.check(W.depositCovers(b(-50000, [a]), o(1, { paid: 47700 })) === false, 'a paid order needs no deposit');
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0210_a_deposit_counts_at_the_gate.sql'), 'utf8');
  t.check(/dep := greatest\(0, -coalesce\(c\.debt, 0\)\);/.test(sql) && /if dep - others >= owed then return null; end if;/.test(sql) && /q\.status in \('pending_delivery', 'completed'\)/.test(sql), 'the database rule reads the same');
  t.check(/depositCovers\(b, o\)\) right = \{ k: 'Deposit'/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/view.ts'), 'utf8')) && /owes > 0 && !depositCovers\(b, o\)/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/Order.tsx'), 'utf8')) && /title: 'Deposit covers it'/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Placed.tsx'), 'utf8')), 'Sales shows the deposit and does not ask for the money again');
}

/* Ac-10: Accounts sends a bill only while it still owes */
{
  t.check(/&& orderTotal\(o\) - o\.paid > 0\)/.test(fs.readFileSync(path.join(ROOT, 'src/core/accounts/needs.ts'), 'utf8')), 'a paid or emptied bill is not a job');
}

/* No quantity drawn as shapes (Kevin, 31 Dec): the five goods bars found on 1 Jan are gone from Sales and the Buyer */
{
  const gone = [['src/apps/sales/sell/Lines.tsx', /sl-short-bar|sl-split-bar/], ['src/apps/sales/counter/Picked.tsx', /kc-short-bar/], ['src/apps/buyer/trip/HandIn.tsx', /ow-b-hi-bar/], ['src/apps/buyer/trip/StopCard.tsx', /ow-b-on-lbar/]];
  t.check(gone.every(([f, re]) => !re.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))), 'no bar sized by a count of goods');
}

/* Ma-9: an app picked up again later opens on Today: a kept screen is reopened for 15 minutes only (one rule, src/ui/stack.ts; the Store's own stack reads it) */
{
  const st = fs.readFileSync(path.join(ROOT, 'src/ui/stack.ts'), 'utf8'), sn = fs.readFileSync(path.join(ROOT, 'src/apps/store/shell/nav.ts'), 'utf8');
  t.check(/export const RESUME_MS = 15 \* 60 \* 1000;/.test(st) && /Date\.now\(\) - Number\(k\.at\) < RESUME_MS/.test(st) && /Date\.now\(\) - Number\(k\.at\) < RESUME_MS/.test(sn) && /import \{ RESUME_MS \} from '..\/..\/..\/ui\/stack.ts';/.test(sn), 'a kept screen has an age');
}

/* A2-5: one hunted line keeps the whole order in Buying (the same rule on both sides) */
{
  const S = require(path.join(ROOT, 'src/core/supabase/stage.ts'));
  const shelf = { supplierId: '__stock__' }, hunt = { supplierId: '', clientWaits: { via: 'sourcing' } };
  t.check(S.awaitsGoods({ items: [shelf, hunt] }) === true && S.awaitsGoods({ items: [shelf] }) === false, 'part shelf, part hunted: it waits');
}

/* E-6-8: the Manager's cancel card says why Sales asks (spec row 20: the reason quote) */
{
  t.check(/\[c\.a\.why, c\.a\.note\]\.filter\(Boolean\)\.join\(' · '\)/.test(fs.readFileSync(path.join(ROOT, 'src/apps/manager/decide/kinds/cancel.tsx'), 'utf8')), 'the reason is on the cancel card');
}

/* So-9: Sourcing stops hunting for a line whose order was cancelled */
{
  t.check(/const off = \(r: Row\): boolean => r\.orderId != null && raw\.quotes\.some\(/.test(fs.readFileSync(path.join(ROOT, 'src/core/sourcing/supabase/rows.ts'), 'utf8')), 'a cancelled order asks for nothing');
}

/* Su-9: the supplier reads what was really paid, on the row and on each line */
{
  const { pickupSums } = require(path.join(ROOT, 'src/core/supplier/rules.ts'));
  t.check(pickupSums({ paid: { amount: 280000 }, lines: [{ asked: 6, collected: 6, price: 46667 }] })[0] === 280000, 'paid 280,000 for 6 rolls is 280,000, never 280,002');
  t.check(pickupSums({ lines: [{ asked: 6, ready: 5, price: 45000 }] })[0] === 225000, 'not paid yet: how many at the price');
}

/* Ma-30: an order nobody has picked up is the job of whoever does its stage, in the Manager's Watch as in the Owner's app */
{
  const { handOf } = require(path.join(ROOT, 'src/core/stuck.ts')), { watchTiles } = require(path.join(ROOT, 'src/core/manager/today.ts'));
  const team = [{ id: 'G', userId: 'g', role: 'sales', name: 'Grace', off: false }, { id: 'J', userId: 'j', role: 'store', name: 'Joy', off: true }, { id: 'M', userId: 'm', role: 'store', name: 'Musa', off: false }];
  t.check(handOf(null, ['store'], team).id === 'M' && handOf('j', ['store'], team).id === 'J' && handOf(null, ['buyer'], team) === null, 'the one named, else the one at work in that role');
  const o = { id: 642, stage: 'preparing', stageAt: 0, holderId: null, sellerId: 'G', customerName: 'Kato' };
  t.check(watchTiles({ orders: [o], shop: { stageLimits: {}, holdDays: 21 }, team, customers: [] }, 864e5)[0].staff.id === 'M', 'the packer is nudged about an order to pack, not the salesperson');
}

/* X-8: a job the owner switched off is told by its refusal, and no other refusal is taken for one */
{
  const src = fs.readFileSync(path.join(ROOT, 'src/core/datasource.ts'), 'utf8'), re = new RegExp(/&& \/(\(\^.*?)\/\.test\(message\)/.exec(src)[1]);
  t.check(['Setting a limit is not on for this login (credit.set)', 'Booking a short or over needs variance.book.', 'A credit note is the Manager\'s to raise (credit_note.raise).'].every((m) => re.test(m)), 'a switched-off job is known by its name in the refusal');
  t.check(['Only the chat\'s salesperson hands it on; the Manager moves any chat.', 'Not a member of this shop.', 'That day is closed. Reopen it from Days first.'].every((m) => !re.test(m)), 'another refusal is not "Off for you"');
}

/* Ow-3, Ow-6: all of "As usual" opens the list, not only the arrow */
{
  const day = fs.readFileSync(path.join(ROOT, 'src/apps/owner/log/day.tsx'), 'utf8'), card = day.slice(day.indexOf('ow-u-log-usual'), day.indexOf('</Card>'));
  t.check((card.match(/<button/g) || []).length === 1 && /aria-expanded=\{open\.value\}[^\n]*<b>As usual<\/b>/.test(card), 'the label is the control, and the only one (Ow-6)');
}

/* A2-6: a line asked for more than the shelf holds shows "9 short" when closed, and is placed as shelf part + order in */
{
  const m = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/model.ts'), 'utf8'), l = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Lines.tsx'), 'utf8');
  t.check(/const rest = restOf\(x, l\) \|\| shortOf\(books\.value, l, x\);/.test(m) && /shortOf\(p\.b, l\) > 0 \? <span class="sl-chip warn">/.test(l), 'short is shown and never placed as shelf');
}

/* Sa-21: an order kept for later keeps the seller's own lines: one item never comes back as two rows */
{
  const m = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/model.ts'), 'utf8');
  t.check(/\{ \.\.\.toDraft\(x\), lines: x\.lines \}/.test(m), 'kept as written by the seller, not as the books take it');
  const src = /function joined\(lines: Line\[\]\): Line\[\] \{([\s\S]*?)\n\}/.exec(m)[1].replace(/: Line(?=[,)])/g, '');
  const joined = new Function('lines', src), L = (id, q, from, sup, item = 'H') => ({ lineId: id, itemId: item, variantIdx: null, price: 100, qty: q, from, supplierId: sup });
  const j = joined([L(1, 2, 'shelf', '__stock__'), L(2, 5, 'shelf', '__stock__', 'C'), L(3, 2, 'none', '')]);
  t.check(j.length === 2 && j[0].qty === 4 && j[1].qty === 5, 'a line the books split is one line of 4 again', JSON.stringify(j));
  t.check(joined([L(1, 2, 'shelf', '__stock__'), L(2, 2, 'market', 'S1')]).length === 2, 'a line with a supplier the seller chose stays its own');
}

/* The check-in's number tiles: only the number tapped is lit (no tile per unit drawn), and a step of 1 reads "Tap how many you see" */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/store/in/CheckLines.tsx'), 'utf8');
  t.check(!/'under'/.test(v) && /Tap how many you see/.test(v), 'the count tiles are numbers, not a picture of the count');
}

/* Sa-3: no drawing of a shop and gate on the ready-to-collect pages (it said nothing and hid Take payment) */
{
  t.check(!/<svg width="328" height="124"/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/OrderParts.tsx'), 'utf8').split('export function MapCard')[0].split('export function GateCard')[1] || '') && !/<svg width="328"/.test(fs.readFileSync(path.join(ROOT, 'src/apps/store/out/Gate.tsx'), 'utf8')), 'the gate card is a line, not a picture');
}

/* Bu-11: the running trip is on the Buyer's Today; Bu-12: one Hand in slide, on the Hand in page */
{
  const td = fs.readFileSync(path.join(ROOT, 'src/apps/buyer/today/Today.tsx'), 'utf8'), on = fs.readFileSync(path.join(ROOT, 'src/apps/buyer/trip/On.tsx'), 'utf8');
  t.check(/<RunningTrip b=\{b\} \/>/.test(td) && /!ready && !tripRunning\(b\) && \(/.test(td), 'Today shows the trip that is running');
  t.check(!/onCommit=\{\(\) => handInNow\(\)\}/.test(on), 'no second live Hand in slide on the trip screen');
}

/* St-12: a count built from a stack and loose ones is judged only at That is all */
{
  const cl = fs.readFileSync(path.join(ROOT, 'src/apps/store/in/CheckLines.tsx'), 'utf8');
  t.check(/differs\(l, c\) && p\.why !== 'I miscounted' && sure\)/.test(cl) && /That is all · \$\{unitWord\(c\)\}/.test(cl), 'a stack count waits for That is all before it is judged');
}

/* F1-1: the Store's ask reaches the Buyer; a shelf buy is the books' restock line, read as order 0 "Shelf" */
{
  const rd = fs.readFileSync(path.join(ROOT, 'src/core/buyer/supabase/read.ts'), 'utf8'), tp = fs.readFileSync(path.join(ROOT, 'src/core/buyer/supabase/trip.ts'), 'utf8');
  const N = require(path.join(ROOT, 'src/core/names.ts'));
  t.check(/from\('store_asks'\)/.test(rd) && /withShelf\(quotes, restock, products\)/.test(rd), 'the Buyer reads the Store\'s asks and the shelf buys');
  t.check(/l\.q\.id === RESTOCK/.test(tp) && /status: 'on_trip', trip_id: rows\[i\]\.id/.test(tp), 'a shelf buy goes on the trip as the books expect');
  t.check(N.orderNo(0) === 'Shelf' && N.orderNo(7) === '#0007', 'order 0 reads Shelf');
}

/* Ma-13: an end-of-flow screen is not resumed */
{
  const st = fs.readFileSync(path.join(ROOT, 'src/ui/stack.ts'), 'utf8');
  t.check(/while \(w\.length && \/\\\/done\$\/\.test/.test(st), 'a reload drops a kept /done screen');
}

/* Sa-5: sold this month shows with no goal set */
{
  const td = fs.readFileSync(path.join(ROOT, 'src/apps/sales/today/Today.tsx'), 'utf8');
  t.check(/const soldNow = goal \? goal\.sold : soldThisMonth\(b, n\)/.test(td) && !/goal \? goal\.sold : 0/.test(td), 'the hero never reads 0 sold for want of a goal');
}

/* E-1-7: a short pick where nothing went ends the order */
{
  const wr = fs.readFileSync(path.join(ROOT, 'src/core/manager/supabase/write.ts'), 'utf8');
  t.check(/went === 0 && !\(Number\(row\.amount_paid\) > 0\)/.test(wr) && /p_why: 'Nothing to pack'/.test(wr), 'settlePick cancels an order of which nothing went');
}

/* Su-2: an invite link wins over the supplier signed in */
{
  const po = fs.readFileSync(path.join(ROOT, 'src/core/supplier/portal.ts'), 'utf8');
  t.check(/if \(code && get\(K\.token\)\) \{ put\(K\.token, ''\)/.test(po), 'an invite code signs the other supplier out on this phone');
}

/* Sa-7, C5-4: who checks an order, and no red "Take payment" on credit */
{
  const v = fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/view.ts'), 'utf8'), o = fs.readFileSync(path.join(ROOT, 'src/apps/sales/orders/Order.tsx'), 'utf8');
  t.check(!/· checking`/.test(v) && /\$\{dn\} \$\{o\.lines\.some\(\(l\) => l\.from === 'none'\) \? 'finds a supplier' : 'asks the suppliers'\}/.test(v), 'an order in Checking names the Buyer, who finds or asks, never the Manager');
  t.check(/kind=\{onCredit\(b, o\) \? 'ghost' : 'red'\} icon="cash" class="or-take"/.test(o), 'on credit, Take payment is the quiet choice');
}

/* Sa-6: no button that cannot work */
{
  const paid = fs.readFileSync(path.join(ROOT, 'src/apps/sales/customers/Paid.tsx'), 'utf8');
  t.check(/\{!noChat && <button[^\n]*Try again on WhatsApp/.test(paid) && /const noChat = !!chats\.value && p\.receipt\.chatId == null;/.test(paid), 'Sa-6: no "Try again on WhatsApp" for a customer with no chat to send to');
}

process.exit(t.done() ? 1 : 0);
