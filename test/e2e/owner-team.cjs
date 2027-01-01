#!/usr/bin/env node
'use strict';
/*
 * The Owner app's Team & rules end to end, on owner.html?demo, by real taps (a slide is a real drag), at 360 × 800,
 * with zero console errors. The runner and the guards are Sales' (runner.cjs, lib.cjs).
 *
 *   npm run build:owner && node test/e2e/owner-team.cjs [flow …]
 *
 * Flows (the board: docs/canvas/owner-agent/Team.dc.html, phones 1 to 8; WhatsApp is answered here, never the network):
 *   switch   Void off: the askers now come to the owner; Undo puts it back and nothing is sent; left alone, it goes once
 *   number   Prices a day 6 to 8 in its row: Undo, then set, only Moses hears; the hold off; Close
 *   goal     November's goal: a tile, then typed; the button says the figure; the server gets that month
 *   this-month  the ring on Today opens October's goal, and changes it
 *   weekly   someone paid by the week stays so, and is said so
 *   person   Joy: pay typed and saved, a wrong phone put right, off today and back, made Buyer; a new sign-in link
 *   hire     what is missing on the button; then hired, the link in WhatsApp's own window; the same phone twice is refused
 *   setup    the words at the foot, mobile payments, an aisle added and renamed; one with items in it keeps its name
 *   copy     Save a copy: a file, and "Copy saved"
 *   delete   an item: found, looked at, the slide naming it, gone; a tap on the slide deletes nothing
 *   cannot   a customer who owes, an item on its way: said before the slide, no slide to drag
 *   offline  a number, a job and a hire are kept; delete and the copy need signal
 *   refused  each says so where it was done, with Try again, and what was typed is still there
 *   empty    a new shop with nothing set: nobody yet, No goal yet, no aisles, payments without keys
 */
const R = require('./runner.cjs');

function keepDemo(change) {
  let v;
  const f = change ? new Function('b', change) : null;
  Object.defineProperty(window, 'owOwnerDemo', { configurable: true, get: () => v, set: (x) => { v = { ...x, ownerDemo: (...a) => { const d = x.ownerDemo(...a); if (f) f(d.shop); return (window.__owner = d); } }; } });
}
const PHONE = { init: [keepDemo] };
/** What reached the server so far. */
const got = (k) => k.p.evaluate(() => window.__owner.got.map((x) => JSON.parse(JSON.stringify(x.say || x))));
const shop = (k, f) => k.p.evaluate(`(${f})(window.__owner.shop)`);
const dos = async (k) => (await got(k)).map((s) => s.do);
const says = async (k, re, m) => { const t = await k.all(); k.check(re.test(t), m, t); };
/** Until the 10 seconds of Undo are over and it has gone. */
const HOLD = 11200;
const press = (k, role, name, settle = 350) => k.p.getByRole(role, { name }).last().tap().then(() => k.p.waitForTimeout(settle)).then(() => k.look(String(name)));

async function team(open, flags = '', opts) {
  const k = await open('&state=1905' + flags, opts);
  await press(k, 'button', /^Team & rules$/);
  k.check(/a month/.test(await k.text()) || /empty/.test(flags), 'Team & rules opens');
  return k;
}

async function switchOff(open) {
  const k = await team(open);
  await press(k, 'button', 'Ruth Nakato');
  const sw = () => k.p.getByRole('switch', { name: 'Void' }).getAttribute('aria-checked');
  await press(k, 'switch', 'Void');
  k.check((await sw()) === 'false', 'the switch turns at once');
  await says(k, /Only you can now/, 'nobody else can: it says so');
  await says(k, /Ruth hears in \d+ s/, 'Ruth has not heard yet');
  await press(k, 'button', 'Undo');
  k.check((await sw()) === 'true', 'Undo turns it back');
  await k.p.waitForTimeout(HOLD);
  k.check(!(await got(k)).length, 'after Undo nothing is sent', JSON.stringify(await got(k)));
  await press(k, 'switch', 'Void');
  await k.p.waitForTimeout(HOLD);
  k.check((await dos(k)).join() === 'setTask', 'left alone it goes, once', await dos(k));
  await says(k, /Void · off/, 'then: who heard, and what');
}

async function number(open) {
  const k = await team(open);
  await press(k, 'button', /^Prices a day/);
  await says(k, /8\s+10\s+Another value\s+Moses\s+Prices a day/, 'only Sourcing hears');
  await press(k, 'radio', '8');
  await press(k, 'button', 'Undo');
  k.check((await k.p.getByRole('radio', { name: '6' }).getAttribute('aria-checked')) === 'true', 'Undo: 6 again');
  await press(k, 'radio', '10');
  await press(k, 'radio', '8');
  await press(k, 'button', 'Close Prices a day');
  await press(k, 'button', /^Hold credit after/);
  await press(k, 'radio', 'Off');
  await k.p.waitForTimeout(HOLD);
  const g = await got(k);
  k.check(g.length === 2 && g.some((s) => s.do === 'setNumber' && s.value.perDay === 8) && g.some((s) => s.do === 'setHold' && s.value.on === false), 'the last value of each goes, once', JSON.stringify(g));
  k.check((await shop(k, (b) => b.numbers.prices)) === 8, 'the shop has 8');
}

async function goal(open) {
  const k = await team(open);
  await press(k, 'button', /^Shop’s goal/);
  await says(k, /Set 110,000,000 for November/, 'November, 5M up, is ready');
  await press(k, 'radio', /Same/);
  await says(k, /Set 105,000,000 for November/, 'the button follows the tile');
  await press(k, 'button', /Type it/);
  for (let i = 0; i < 9; i++) await k.p.locator('.ow-u-team-goal .body button').last().tap();
  for (const d of ['1', '2', '0', '000', '000']) await k.p.locator('.ow-u-team-goal .body').getByText(d, { exact: true }).tap();
  await press(k, 'button', 'Set 120,000,000 for November', 1500);
  const s = (await got(k))[0] || {};
  k.check(s.do === 'setGoal' && s.amount === 120000000 && /^\d{4}-11/.test(s.month), 'November gets 120,000,000', JSON.stringify(s));
  k.check(!(await k.p.locator('.ow-u-team-goal').count()), 'and the page closes');
}

async function thisMonth(open) {
  const k = await open('&state=1905');
  await press(k, 'button', /^October’s goal/, 600);
  await says(k, /Goal for October/, 'the ring on Today opens this month’s goal');
  await press(k, 'radio', /\+5M/);
  await press(k, 'button', 'Set 110,000,000 for October', 1500);
  k.check((await shop(k, (b) => b.numbers.goals['2026-10'])) === 110000000, 'October has it');
  await says(k, /of 110,000,000/, 'and Today says so');
}

async function weekly(open) {
  const k = await team(open, '', { init: [keepDemo, "Object.assign(b.people.find((p) => p.id === 'JN'), { pay: 140000, per: 'weekly' });"] });
  await says(k, /9,100,000/, 'a week’s pay counts as a month of it');
  await press(k, 'button', 'Joy Namata');
  await press(k, 'button', /^Pay a week/);
  await k.type('150000', { sel: '.pay input' });
  await says(k, /Pay · Joy · 150,000 a week/, 'Esther reads a week');
  await press(k, 'button', 'Save', 1200);
  k.check(await shop(k, (b) => { const p = b.people.find((x) => x.id === 'JN'); return p.pay === 150000 && p.per === 'weekly'; }), 'and it stays by the week');
}

/** WhatsApp's page, answered here. */
const whatsapp = (k) => k.ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp</title>' }));

async function person(open) {
  const k = await team(open);
  await whatsapp(k);
  await press(k, 'button', 'Joy Namata');
  await press(k, 'button', /^Pay a month/);
  k.check(await k.p.getByRole('button', { name: 'Save' }).isDisabled(), 'nothing typed: Save is off');
  await k.type('650000', { sel: '.pay input' });
  k.check((await k.p.locator('.pay input').inputValue()) === '650,000', 'commas as it is typed');
  await says(k, /Pay · Joy · 650,000 a month/, 'what Esther will read');
  await press(k, 'button', 'Save', 1200);
  await press(k, 'radio', 'Off today');
  await says(k, /hears? in \d+ s/, 'a day off can be undone first');
  await k.p.waitForTimeout(HOLD);
  k.check(await shop(k, (b) => b.people.some((p) => /Joy/.test(p.name) && p.off && p.pay === 650000)), 'paid 650,000 and off today', JSON.stringify([await got(k), await shop(k, (b) => b.people.find((p) => /Joy/.test(p.name)))]));
  await press(k, 'radio', 'At work', 1200);
  await press(k, 'button', /^Phone/);
  await k.type('0772 000 111', 'Joy’s phone');
  await says(k, /Musa has that phone/, 'a phone in the team already is refused');
  await k.type('0772', 'Joy’s phone');
  await says(k, /That phone number does not look right/, 'and one that is not a number');
  await k.type('0700000043', 'Joy’s phone');
  await press(k, 'button', 'Save', 1300);
  k.check(await shop(k, (b) => b.people.some((p) => /Joy/.test(p.name) && p.phone === '0700000043')), 'the phone is put right');
  await press(k, 'button', /^Role/);
  await press(k, 'radio', 'Buyer');
  await press(k, 'button', 'Make Joy Buyer', 1200);
  k.check(await shop(k, (b) => b.people.some((p) => /Joy/.test(p.name) && !p.off && p.role === 'buyer')), 'at work again, and a Buyer');
  const pop = k.ctx.waitForEvent('page');
  await press(k, 'button', 'Send Joy a sign-in link', 1500);
  const w = await pop; await w.waitForURL(/wa\.me/, { timeout: 5000 }).catch(() => {});
  k.check(/wa\.me/.test(w.url()) && /Buyer%20app/.test(w.url()), 'WhatsApp opens with their link', w.url());
  await k.p.bringToFront();
  await says(k, /Link sent/, 'and it says so');
}

async function hire(open) {
  const k = await team(open);
  await whatsapp(k);
  await press(k, 'button', 'Hire');
  const cta = () => k.p.locator('.own-wide').innerText();
  k.check((await cta()) === 'Add a name', 'says what is missing: a name');
  await k.type('Allan Mugisha', 'Name');
  k.check((await cta()) === 'Add a phone', 'then a phone');
  const joys = await shop(k, (b) => b.people.find((p) => /Joy/.test(p.name)).phone);
  await k.type(joys, 'Phone');
  k.check(/Joy has that phone/.test(await cta()), 'a phone already in the team is refused', await cta());
  await k.type('0700000042', 'Phone');
  k.check((await cta()) === 'Pick a role', 'then a role');
  await press(k, 'radio', 'Store');
  await says(k, /9,100,000[\s\S]*9,700,000/, 'pay is filled in, and the wages after it');
  const pop = k.ctx.waitForEvent('page');
  await press(k, 'button', 'Send link', 2200);
  const w = await pop; await w.waitForURL(/wa\.me/, { timeout: 5000 }).catch(() => {});
  k.check(/wa\.me\/256700000042/.test(w.url()), 'WhatsApp opens to their number', w.url());
  await k.p.bringToFront();
  await says(k, /Link sent/, 'the link is said to be sent');
  k.check((await dos(k)).join() === 'savePerson', 'hired once', await dos(k));
  await press(k, 'button', 'Done', 700);
  await says(k, /12 people/, 'twelve people');
}

async function setup(open) {
  const k = await team(open);
  await press(k, 'button', 'Set-up');
  await press(k, 'button', /^Words at the foot/);
  await k.type('Thank you', 'Words at the foot');
  await press(k, 'button', 'Save', 1300);
  await says(k, /Receipt saved/, 'the receipt is saved');
  await press(k, 'switch', 'Mobile payments', 1300);
  k.check((await shop(k, (b) => b.setup.mobile)) === false, 'mobile payments off');
  await says(k, /Agents\s+Mobile payments · off/, 'and who sees it');
  await press(k, 'button', 'Roofing');
  await says(k, /Roofing\s*\d+ items are in it, so its name stays/, 'an aisle with items keeps its name, and says why');
  k.check(!(await k.p.getByLabel('Aisle name').count()), 'nothing to type');
  await press(k, 'button', 'Add an aisle');
  await k.type('Steel', 'Aisle name');
  k.check(await k.p.locator('.aisles .own-pill').first().isDisabled(), 'a name already there can’t be saved');
  await k.type('Tools', 'Aisle name');
  await press(k, 'button', 'Save', 1300);
  await press(k, 'button', 'Tools');
  await k.type('Paint', 'Aisle name');
  await press(k, 'button', 'Save', 1300);
  await says(k, /Tools is now Paint/, 'an empty one is renamed');
  const l = await shop(k, (b) => b.setup.categories.map((c) => c.name));
  k.check(l.includes('Roofing') && !l.includes('Tools') && l.includes('Paint'), 'the aisles are right', l);
  k.check((await shop(k, (b) => b.setup.receiptFooter)) === 'Thank you', 'and the receipt’s words');
}

async function copy(open) {
  const k = await team(open);
  await press(k, 'button', 'Save a copy', 1800);
  await says(k, /Copy saved[\s\S]*Just now, 19:05/, 'the copy is saved, and when');
}

async function del(open) {
  const k = await team(open);
  await press(k, 'button', 'Delete or restore');
  k.check((await k.p.getByText('On the desk').count()) === 2 && !(await k.p.locator('.ever.desk button, button.ever.desk').count()), 'Restore and Clear are on the desk, nothing to tap');
  await press(k, 'button', /^Delete for good/);
  await k.type('fla', 'Item’s name');
  await press(k, 'button', /^Flashing/, 900);
  await says(k, /None on the shelf[\s\S]*Can’t be put back[\s\S]*Grace, Brian, Faith, Moses/, 'what was looked at, no Undo, and who sees it');
  k.check((await k.slideSays()) === 'Delete Flashing 2.4 m', 'the slide names it in full', await k.slideSays());
  await k.p.locator('.ow-knob').tap({ force: true }); await k.p.waitForTimeout(500);
  k.check(await shop(k, (b) => b.items.some((x) => x.id === 'p-flashing')), 'a tap deletes nothing');
  await k.slide('.ow-knob', 1500);
  await says(k, /Flashing 2\.4 m deleted/, 'deleted, said once it has gone');
  k.check(!(await shop(k, (b) => b.items.some((x) => x.id === 'p-flashing'))), 'and it has');
  await press(k, 'button', 'Done', 700);
  await says(k, /Delete or restore/, 'back where it began');
}

async function cannot(open) {
  const k = await team(open);
  await press(k, 'button', 'Delete or restore');
  await press(k, 'button', /^Delete for good/);
  await press(k, 'radio', 'Customer');
  await k.type('gga', 'Customer’s name');
  await press(k, 'button', /^Ggaba Stores/, 900);
  await says(k, /Still owes\s*1,615,000[\s\S]*Collects it[\s\S]*Call Esther[\s\S]*Paid first, then delete/, 'still owes: how much, who collects it, before any slide');
  k.check(!(await k.p.locator('.ow-knob').count()), 'nothing to slide');
  await press(k, 'button', 'Back to the list');
  await press(k, 'radio', 'Item');
  await k.type('wal', 'Item’s name');
  await press(k, 'button', /^Wall plugs/, 900);
  await says(k, /200 packs bought/, 'on its way: how many');
  k.check(!(await k.p.locator('.ow-knob').count()), 'nothing to slide');
}

async function offline(open) {
  const k = await team(open, '&offline=1');
  k.check(await k.p.getByRole('button', { name: 'Save a copy' }).isDisabled(), 'a copy needs signal');
  await press(k, 'button', /^Prices a day/);
  await press(k, 'radio', '8');
  await k.p.waitForTimeout(HOLD);
  await says(k, /Not sent yet/, 'the number is kept');
  await press(k, 'button', 'Hire');
  await k.type('Allan Mugisha', 'Name'); await k.type('0700000042', 'Phone');
  await press(k, 'radio', 'Store');
  await press(k, 'button', 'Hire Allan', 1500);
  await says(k, /12 people/, 'the hire is kept, and counted');
  k.check(k.ctx.pages().length === 1, 'no empty WhatsApp window');
  await press(k, 'button', 'Delete or restore');
  await press(k, 'button', /^Delete for good/);
  await k.type('fla', 'Item’s name');
  await press(k, 'button', /^Flashing/, 900);
  await says(k, /Needs signal/, 'delete is never kept: it needs signal');
  k.check(!(await k.p.locator('.ow-knob').count()), 'nothing to slide');
  k.check(!(await got(k)).length, 'nothing reached the server');
}

async function refused(open) {
  const k = await team(open, '&refuse=1');
  await press(k, 'button', /^Prices a day/);
  await press(k, 'radio', '8');
  await k.p.waitForTimeout(HOLD);
  await says(k, /Not saved · still 6/, 'the number says what it still is');
  await press(k, 'button', 'Close Prices a day');
  await press(k, 'button', 'Set-up');
  await press(k, 'button', /^Words at the foot/);
  await k.type('Thank you', 'Words at the foot');
  await press(k, 'button', 'Save', 1300);
  await says(k, /Try again[\s\S]*Not saved/, 'the receipt says so in its line');
  k.check((await k.p.getByLabel('Words at the foot').inputValue()) === 'Thank you', 'what was typed is kept');
  await press(k, 'button', /^Team & rules$/);
  await press(k, 'button', 'Hire');
  await k.type('Allan Mugisha', 'Name'); await k.type('0700000042', 'Phone');
  await press(k, 'radio', 'Store');
  await press(k, 'button', 'Send link', 1800);
  await says(k, /Not saved[\s\S]*Try again/, 'the hire says so');
  k.check((await k.p.getByLabel('Name').inputValue()) === 'Allan Mugisha', 'the form is kept');
  k.check(k.ctx.pages().length === 1, 'and the empty window is closed');
}

async function empty(open) {
  const k = await open('&state=1905', { init: [keepDemo, "b.people = b.people.filter((p) => p.role === 'owner'); b.numbers.goals = {}; b.sales.sellers = []; b.setup.mobile = null; b.setup.categories = [];"] });
  await press(k, 'button', /^Team & rules$/);
  await says(k, /Only you so far/, 'nobody yet');
  await says(k, /No goal yet/, 'no goal yet');
  await press(k, 'button', /^Set$/, 600);
  await says(k, /Goal for October[\s\S]*Type a goal/, 'this month’s goal, typed');
  await press(k, 'button', 'Close', 600);
  await press(k, 'button', 'Set-up');
  k.check(await k.p.getByRole('switch', { name: 'Mobile payments' }).isDisabled(), 'no keys: the switch is off');
  await says(k, /Add the keys on the desk/, 'and says where they go');
  await says(k, /No aisles yet/, 'no aisles yet');
}

R.main({ app: 'owner', flows: { switch: switchOff, number, goal, 'this-month': thisMonth, person, weekly, hire, setup, copy, delete: del, cannot, offline, refused, empty }, phone: PHONE });
