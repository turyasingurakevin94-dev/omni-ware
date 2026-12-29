#!/usr/bin/env node
'use strict';
/*
 * Console, part 2 (the whole-project review, step 8; Kevin, 29 Dec 2026: "reports only"). Order tracking,
 * Invoices, Customers, Debtors, Creditors and Inventory are read in the console and changed in the phone apps.
 * A save made from one of them that would change the books is refused whole, said, and the books read back.
 *
 * Whole, never in part: one action there writes several tables, and half of it in the database is worse
 * than none. That is also why tables are not held back one by one on the screens the console keeps.
 *
 * Run: node test/console-report-screens.test.js   (or: npm test)
 */
const { read, extractFunction, extractDeclaration, compileScope, createReporter } = require('./_extract');
const t = createReporter('console report screens');
const src = read('index.html');

function scope(tab) {
  const said = [], polls = [], timers = [];
  const s = compileScope([
    extractDeclaration(src, 'REPORT_TABS', 'index.html'), extractDeclaration(src, 'BOOKS_KEYS', 'index.html'),
    extractFunction(src, 'reportOnlyTab', 'index.html'), extractDeclaration(src, 'reportHoldReading', 'index.html'), extractFunction(src, 'reportOnlyHolds', 'index.html'),
    `var currentActiveTab = ${JSON.stringify(tab)};`,
    'function __go(tab){ currentActiveTab = tab; } function __reading(){ return reportHoldReading; } function __tabs(){ return Object.keys(REPORT_TABS); } function __keys(){ return BOOKS_KEYS.slice(); }',
  ], { toast: (m) => said.push(m), setTimeout: (f) => { timers.push(f); return 0; }, pollForUpdatesNow: (o) => { polls.push(o); return Promise.resolve(); }, Promise },
  ['reportOnlyHolds', 'reportOnlyTab', '__go', '__reading', '__tabs', '__keys']);
  return { s, said, polls, timers };
}
const ops = (...keys) => keys.map((key) => ({ key, run() {}, commit() {} }));

(async () => {
  let x = scope('invoices');
  t.check(JSON.stringify(x.s.__tabs().sort()) === JSON.stringify(['analytics-creditors', 'analytics-debtors', 'customers', 'inventory', 'invoices', 'quote-saved']), 'six screens are reports');
  for (const k of ['savedQuotes', 'customers', 'debtLog', 'cashTxns', 'stock', 'stockLots', 'stockLog', 'purchaseInvoices', 'prices']) t.check(x.s.__keys().includes(k), `${k} is the books`);
  for (const k of ['settings', 'media', 'mediaFolders', 'staff', 'followUps', 'productLinks', 'places']) t.check(!x.s.__keys().includes(k), `${k} is not`);

  /* ---- a books change from a report screen: refused whole ---- */
  let o = ops('cashTxns', 'debtLog', 'customers', 'settings', 'media');
  t.check(x.s.reportOnlyHolds(o) === true && o.length === 0, 'a payment typed on Invoices: every op is dropped, the settings and the photo with it');
  t.check(x.said.length === 1 && /Not saved — this screen is a report now\. Do it in the Manager or Accounts app\./.test(x.said[0]), 'it is said once, with the app that does the job');
  t.check(x.s.__reading() === true && x.timers.length === 1, 'and the books are to be read back');
  // The read-back saves before it reads: what was refused must not go out by that door, on any screen.
  x.s.__go('assets');
  o = ops('cashTxns');
  t.check(x.s.reportOnlyHolds(o) === true && o.length === 0 && x.said.length === 2 && /Try once more/.test(x.said[1]), 'while the books are read again nothing is sent, and a save caught then is named');
  x.timers[0](); await new Promise((r) => setImmediate(r));
  t.check(x.polls.length === 1 && x.polls[0].force === true && x.s.__reading() === false, 'the read-back is forced once, and then saving is as before');
  o = ops('cashTxns', 'fixedAssets');
  t.check(x.s.reportOnlyHolds(o) === false && o.length === 2, 'Assets & loans, which the console keeps, saves as before');

  /* ---- what is not the books goes through, even from a report screen ---- */
  x = scope('customers');
  o = ops('settings');
  t.check(x.s.reportOnlyHolds(o) === false && o.length === 1 && x.said.length === 0, 'a settings save from a report screen goes through');
  o = ops('media', 'mediaFolders');
  t.check(x.s.reportOnlyHolds(o) === false && o.length === 2, 'and a photo\'s fingerprint, hashed in the background');
  o = ops();
  t.check(x.s.reportOnlyHolds(o) === false && x.said.length === 0, 'nothing to save: nothing said');

  /* ---- the doors taken off the screen ---- */
  const acts = extractDeclaration(src, 'REPORT_ACTIONS', 'index.html');
  for (const sel of ['#c_add_btn', '.deb-receive', '#inv_count_btn', '#inv_receive_btn']) t.check(acts.includes(sel), `${sel} is taken off its report screen`);
  t.check(/st\.textContent = REPORT_ACTIONS\.join\(','\) \+ '\{display:none !important;\}';/.test(extractFunction(src, 'hideReportActions', 'index.html')) && /\n  hideReportActions\(\);\n/.test(src), 'by one rule, set at start, so a redraw cannot bring one back');
  for (const id of ['c_add_btn', 'inv_count_btn', 'inv_receive_btn']) t.check(new RegExp(`id="${id}"`).test(src), `${id} is still what the screen draws`);

  for (const sel of ['.inv-doc-receive', '.inv-doc-unbill', '#invDocModal [data-ed-act="undo"]', '#invDocModal [data-ed-act="void"]', '#invDocModal [data-ed-act="save"]', '#invDocModal [data-ed-act="saveprint"]', '#invDocModal [data-ed-act="receive"]']) t.check(acts.includes(sel), `a bill loses ${sel}`);
  t.check(!acts.includes('[data-ed-act="print"]') && !acts.includes('[data-ed-act="close"]') && !acts.includes('[data-ed-act="receipt"]'), 'and keeps Print, the receipt and Close');

  /* ---- the order board moves nothing by itself ---- */
  const tickAt = src.indexOf("if (typeof reportOnlyTab === 'function' && reportOnlyTab('quote-saved')) return;");
  t.check(tickAt > 0 && tickAt < src.indexOf('if (!this.state.auto || !ofBoardVisible()) return;') && src.indexOf('if (!this.state.auto || !ofBoardVisible()) return;') - tickAt < 200, 'Autopilot\'s tick stops first thing while Order tracking is a report: no move every 4 seconds for the save to refuse');
  t.check(acts.includes('#tab-quote-saved .of-auto'), 'and its switch is off the screen');
  for (const sel of ['.of-card .of-btn', '.of-pickup .of-btn', '.of-cashplan .of-btn-accent', '.of-head .of-btn-ghost', '.of-drawer .of-btn:not([aria-label="Close order"])', '.of-drawer > div:nth-child(3)']) t.check(acts.includes('#tab-quote-saved ' + sel), `the board loses ${sel}`);
  t.check(/aria-label=\\?"Close order\\?"/.test(src) || /'aria-label': 'Close order'/.test(src) || /Close order/.test(src), 'an order\'s page keeps its Close');

  /* ---- the day's cash record is Accounts': this page sends none ---- */
  {
    const d = compileScope([extractFunction(src, 'dropCashDays', 'index.html')], {}, ['dropCashDays']);
    const o2 = ops('cashTxns', 'cashDays', 'fixedAssets', 'cashDays');
    d.dropCashDays(o2);
    t.check(o2.map((x) => x.key).join() === 'cashTxns,fixedAssets', 'a cash day made by reading a day is never sent; the rest of the save goes');
    const sync2 = extractFunction(src, 'syncDataToServer', 'index.html');
    t.check(sync2.indexOf('dropCashDays(ops);') > sync2.lastIndexOf("addDiffOps(ops, '") && sync2.indexOf('dropCashDays(ops);') < sync2.indexOf('reportOnlyHolds(ops)) return true;'), 'dropped once every op is built, before anything else looks at them');
  }

  /* ---- where it sits ---- */
  const sync = extractFunction(src, 'syncDataToServer', 'index.html');
  const at = sync.indexOf('reportOnlyHolds(ops)) return true;');
  t.check(at > sync.lastIndexOf("addDiffOps(ops, '") && at < sync.indexOf('addSettingsDiffOp(ops, shopId, rows.settings);') && at < sync.indexOf('ops.map(op=> op.run())'), 'after every table\'s op is built, before the settings op, the stock merge and any run: refused, nothing at all is sent');
  t.check(/\*\*Reports only\*\*/.test(read('docs/spec/08-what-we-leave-behind.md')), 'chapter 08 says which screens are reports');
  process.exit(t.done() ? 1 : 0);
})();
