#!/usr/bin/env node
'use strict';
/*
 * Console, part 1 (the whole-project review, step 7): the screens a phone app fully covers are switched off
 * in the console, so each of those jobs has one home and one way to write. Switched off, not yet deleted.
 *
 * What stays, because no phone app does it yet (docs/spec/08-what-we-leave-behind.md): Payroll & rent (a rent
 * agreement is set up only there), Assets & loans (an asset thrown away or stolen), Staff (signed-in devices).
 *
 * Run: node test/console-retired-screens.test.js   (or: npm test)
 */
const { read, extractFunction, extractDeclaration, compileScope, createReporter } = require('./_extract');
const t = createReporter('console retired screens');
const src = read('index.html');

const said = [];
const s = compileScope([
  extractDeclaration(src, 'RETIRED_TABS', 'index.html'),
  extractFunction(src, 'tabRetired', 'index.html'),
  'function __tabs(){ return Object.assign({}, RETIRED_TABS); }',
], {}, ['tabRetired', '__tabs']);
const tabs = s.__tabs();
t.check(JSON.stringify(Object.keys(tabs).sort()) === JSON.stringify(['cashbook', 'consignment', 'prices', 'quote', 'sourcing', 'suppliers', 'worker']), `seven screens are retired (${Object.keys(tabs).join(', ')})`);
t.check(tabs.quote === 'Sales' && tabs.cashbook === 'Accounts' && tabs.consignment === 'Accounts' && tabs.worker === 'Store' && ['sourcing', 'suppliers', 'prices'].every((k) => tabs[k] === 'Sourcing'), 'each names the app that does the job now');
// Products came back on 30 Dec 2026 (Kevin): a new shop's starting catalogue is loaded there in bulk.
for (const keep of ['products', 'dashboard', 'payroll', 'assets', 'staff', 'statements', 'manager', 'forecasts', 'presets']) t.check(!s.tabRetired(keep), `${keep} stays`);
t.check(!s.tabRetired('toString') && !s.tabRetired('constructor'), 'a tab is retired only by name, never by accident');
// Every retired screen still has its section, so nothing that draws into it throws.
for (const k of Object.keys(tabs)) t.check(new RegExp(`<section[^>]*id="tab-${k}"`).test(src), `tab-${k} is still in the page (switched off, not deleted)`);

const go = extractFunction(src, 'goToTab', 'index.html');
t.check(go.indexOf('tab = resolveTab(tab);') < go.indexOf('tabRetired(tab)') && go.indexOf('tabRetired(tab)') < go.indexOf('currentActiveTab = tab;'), 'the one door every other door leads through refuses a retired screen, after old names are resolved');
t.check(/toast\(`That is done in the \$\{RETIRED_TABS\[tab\]\} app now`/.test(go) && /: 'dashboard';/.test(go), 'it says where the job lives and stays put, or opens the Dashboard');
const apply = extractFunction(src, 'applyRetiredTabs', 'index.html');
t.check(/#sidebar nav button\[data-tab\], #mobileBottomnav \.mbn-btn\[data-tab\]/.test(apply) && /NAV_INDEX = NAV_INDEX\.filter\(e=> !tabRetired\(e\.tab\)\)/.test(apply), 'the rail, the phone\'s bar and the search all lose them');
t.check(/\n  applyRetiredTabs\(\);\n/.test(src), 'and it runs at start, for every login');

// The sales desk and the Worker view: a second way to do a phone app's work.
const boot = extractFunction(src, 'boot', 'index.html');
t.check(/if\(currentMemberRole === 'sales'\)\{ location\.replace\('\/sales\.html'\); return; \}/.test(boot), 'a Sales login is sent to the Sales app');
t.check(/if\(currentMemberRole === 'staff' \|\| currentMemberRole === 'store'\)\{ location\.replace\('\/store\.html'\); return; \}/.test(boot), 'a yard login is sent to the Store app');
t.check(boot.indexOf("location.replace('/sales.html')") < boot.indexOf('loadData(currentShopId)'), 'before any of the shop\'s data is read');
t.check(/sales: \['Sales', '\/sales\.html'\]/.test(read('staff-link.html')) && /redirectTo: isSales \? SALES_APP_URL :/.test(read('supabase/functions/invite-worker/index.ts')), 'a Sales sign-in link and invite land on the Sales app');
t.check(/K2/.test(read('docs/spec/08-what-we-leave-behind.md')), 'chapter 08 lists what the console keeps');

process.exit(t.done() ? 1 : 0);
