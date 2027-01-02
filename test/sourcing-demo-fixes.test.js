#!/usr/bin/env node
'use strict';
/*
 * What clicking through the new Sourcing app's demo found (28 Dec 2026), each kept fixed: words that joined the
 * wrong ask, "Not this" that joined it all the same, a taught name the + did not know, an ask nobody sells that
 * could not be asked at all, a supplier's No that could not be said, one Back that did nothing.
 * The rules run in Node; the walk runs in a browser when Playwright is here (NODE_PATH), else it says so.
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('sourcing demo fixes');
const at = (f) => require(path.join(ROOT, 'src', f));
const M = at('core/sourcing/match.ts'), R = at('core/sourcing/rules.ts'), C = at('apps/sourcing/capture/rules.ts');
const { sourcingDemo } = at('core/sourcing/demo/index.ts');

const heard = (words, x = {}) => ({ words, qty: null, unit: '', how: 'client', customerId: null, client: null, rival: null, suppliers: [], ...x });

(async () => {
  /* one ask or two */
  const open = [{ name: 'Crane filler 20 L' }, { name: 'Butterfly hinge 4 in' }], joins = (w) => (M.sameAsk(open, w) || {}).name || null;
  t.check(joins('rawl plug') === null, '"rawl plug" is not Crane filler 20 L (it was, for the "l" of 20 L)');
  t.check(joins('butterfly hinge 3 in') === null && joins('butterfly hinge 4') === 'Butterfly hinge 4 in', 'two sizes are two asks');
  t.check(joins('crane filler') === 'Crane filler 20 L' && joins('butterfly hinges') === 'Butterfly hinge 4 in' && joins('crane filer') === 'Crane filler 20 L', 'the same words, a plural and one letter off still join');

  /* Not this: a new ask, whatever the words */
  let d = sourcingDemo('?demo&state=0930', { instant: true });
  const n0 = d.shop.asks.length;
  await d.capture(heard('crane filler', { join: null }));
  t.check(d.shop.asks.length === n0 + 1, '"Not this" starts a new ask');
  await d.capture(heard('crane filler', { join: 'SRC-CRANE' }));
  t.check(d.shop.asks.length === n0 + 1 && d.shop.asks.find((a) => a.id === 'SRC-CRANE').askers.length === 2, '"Ask for it" joins the ask chosen');

  /* a taught name */
  await d.missSame(['rawl plug 6'], 'x').catch(() => undefined);
  const wall = d.shop.items.find((p) => p.name === 'Wall plug 6 mm');
  t.check(!C.soldAsYouType(d.shop, 'rawl plug 6').length, 'before Same: we do not know rawl plug 6');
  await d.missSame(['rawl plug 6'], wall.id);
  t.check(C.soldAsYouType(d.shop, 'rawl plug 6')[0] === d.shop.items.find((p) => p.id === wall.id), 'after Same: rawl plug 6 is Wall plug 6 mm');

  /* a supplier's No */
  d = sourcingDemo('?demo&state=0930', { instant: true });
  const hinge = () => R.needsYou(d.shop, d.now()).find((r) => (r.ask && r.ask.id === 'SRC-HINGE') || (r.asks || []).some((a) => a.id === 'SRC-HINGE'));
  t.check(!hinge(), 'the hinge waits on Kiseka Steel, not on Moses');
  await d.notFound('s-kiseka', 'SRC-HINGE');
  t.check(hinge() && hinge().kind === 'ask' && hinge().supplierId === 's-katwe', 'Kiseka Steel has none: the next who sells like it is offered');
  await d.ask('s-katwe', ['SRC-HINGE']);
  t.check(!hinge(), 'asked: it waits on Katwe Fabricators');
  await d.notFound('s-katwe', 'SRC-HINGE');
  t.check(hinge() && hinge().kind === 'nobody', 'nobody left who sells like it: Moses picks who, or drops it');

  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); }
  if (pw) {
    const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 780 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.addInitScript(() => { window.opened = []; window.open = (u) => { window.opened.push(u); return null; }; });
    const page = 'file://' + path.join(ROOT, 'sourcing.html') /* reads the built sourcing.html */ + '?demo&state=0930';
    // The page's fonts come from the network; without it, it opens all the same.
    await p.route(/^https?:/, (r) => r.abort());
    const open1 = async () => { await p.goto('about:blank'); await p.goto(page, { waitUntil: 'domcontentloaded' }); await p.getByText('On the move').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(400); };
    const tap = async (name) => { await p.getByRole('button', { name }).or(p.getByRole('link', { name })).last().click(); await p.waitForTimeout(500); };
    const text = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    await open1();
// Today (Kevin, 30 Dec 2026): the tiles are the filter, one short line an ask, all the same height, nothing twice.
    t.check(!/Needs you|Waiting on others|Clean-up/.test(await text()), 'Today has no Needs you, Waiting on others or Clean-up');
    t.check((await p.locator('.ow-s-today-line').innerText()).startsWith('DO') && /Valley flashing/.test(await text()), 'it opens on the first stage that needs him');
    await tap(/^Looking:/);
    t.check(await p.evaluate(() => { const l = [...document.querySelectorAll('.ow-s-today-line')]; return l.length === 2 && l.every((e) => e.offsetHeight === 60 && e.scrollWidth <= e.clientWidth); }) && !/Valley flashing/.test(await text()), 'a tile shows its asks, each one line of the same height');
    await tap(/^Butterfly hinge 4 in/);
    const isOpen = () => p.locator('.ow-s-stage-ask-h').evaluateAll((xs) => xs.map((x) => x.getAttribute('aria-expanded')).join());
    t.check(await isOpen() === 'false,true', 'a line opens its own card on the stage page, the rest folded', await isOpen());
    await p.locator('.ow-s-stage-ask-h').first().click(); await p.locator('.ow-s-stage-ask-h').last().click(); await p.waitForTimeout(200);
    t.check(await isOpen() === 'true,false', 'a card folds and opens at its head', await isOpen());
    await p.waitForTimeout(450); // a finger's pace (src/ui/onetap.ts)
    await p.locator('.ow-s-stage-ask-h').last().click(); await p.waitForTimeout(450);
    // Two old prices of the same supplier: one line, their own popup, never confirmed unseen.
    await tap(/^Price: type what Kiseka/); await tap(/^Confirm today’s prices: 2/);
    await p.getByRole('radio', { name: 'New price' }).last().click(); await p.waitForTimeout(200);
    t.check(await p.getByRole('button', { name: 'Type the price' }).last().isDisabled(), 'New price waits for its figure');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    t.check(await p.getByRole('button', { name: /^Confirm today’s prices: 2/ }).count() === 1, 'Escape closes the popup alone: nothing confirmed');
    await tap(/^Confirm today’s prices: 2/); await tap('Save');
    t.check(/Confirm today’s prices Confirmed/.test(await text()), 'saved: the line says Confirmed');
    await tap('Close'); await tap('Back to Today');
    // Clean-up is reached from his own page.
    await tap(/^Moses, your page/); await tap(/^Clean-up/);
    t.check(await p.evaluate(() => { const w = [...document.querySelectorAll('.ow-s-stage-main.tidy .ow-s-today-pill')].map((e) => e.offsetWidth); return w.length === 5 && Math.max(...w) === Math.min(...w); }), 'Clean-up: five rows, every button the same width');
    await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (_e) { /* a file page may refuse */ } });
    await open1();
    await tap('What did you hear?');
    t.check(!(await p.locator('[role=dialog] input').count()), 'the + asks one thing first: a client asked, or seen at a shop');
    await tap('A client asked');
    await p.locator('[role=dialog] input').first().fill('angle grinder'); await p.waitForTimeout(400);
    t.check(!/A client asked/.test(await p.locator('[role=dialog]').innerText()), 'the answer is not repeated on the next screen');
    await tap('Back to what happened'); await tap('A client asked');
    t.check((await p.locator('[role=dialog] input').first().inputValue()) === 'angle grinder', 'the back arrow keeps what was typed');
    await tap('Start the ask'); await tap('Back to Today'); await tap(/^Angle grinder/); await tap(/^Ask for Angle grinder/);
    t.check(/Who to ask 7/.test(await text()), 'an ask nobody sells: Ask opens who to ask (it said "Nothing to do")');
    // The real sheet with a long list (the shop's 54 suppliers): the search keeps its height.
    t.check(await p.evaluate(() => { const b = document.querySelector('.ow-s-decide-body'), h = b.querySelector('.ow-s-capture-row'); const x = document.createElement('label'); x.className = 'ow-search light ow-s-capture-search'; b.insertBefore(x, h); const ok = x.getBoundingClientRect().height === 52; x.remove(); return ok; }), 'Who to ask: the supplier search is 52 px, not squashed');
    await tap('Ask Katwe Fabricators');
    await tap('Ask Katwe Fabricators on WhatsApp');
    t.check(/Angle%20grinder/.test((await p.evaluate(() => window.opened))[0] || ''), 'the message asks for it');
    await tap(/^Looking:/); if (await p.locator('.ow-s-stage-ask-h').last().getAttribute('aria-expanded') === 'false') await p.locator('.ow-s-stage-ask-h').last().click();
    await p.waitForTimeout(300); await tap(/^Price: type what Katwe/);
    await tap('Katwe Fabricators does not have Angle grinder'); await tap(/^Save/);
    t.check(/Not found · Katwe/.test(await text()), 'They don’t have it: one tap, with Undo');
    await tap('Back to Today');
    await tap(/^Moses, your page/); await tap('One more a day'); await tap('Back'); await p.waitForTimeout(700);
    await tap(/^Moses, your page/);
    t.check(/Prices a day\s*7/.test(await text()), 'Prices a day changed, then Back at once: kept');
    await tap('Back'); await p.waitForTimeout(700);
    await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (_e) { /* a file page may refuse */ } });
    await open1();
    await tap('What did you hear?'); await tap('A client asked'); await p.locator('[role=dialog] input').first().fill('angle grinder'); await p.waitForTimeout(400);
    await tap('Start the ask'); await tap('Back to Today');
    await p.goBack().catch(() => undefined); await p.waitForTimeout(800);
    t.check(p.url() === 'about:blank', 'after Back to Today, one Back leaves the app: none does nothing', p.url());
    // A price seen says what it is for: a piece, or a carton of so many (Kevin, 30 Dec 2026).
    await open1(); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Elephant King'); await p.waitForTimeout(300);
    const dock = () => p.locator('.ow-s-capture-btn').evaluate((e) => [e.innerText.trim(), e.disabled || e.getAttribute('aria-disabled') === 'true']);
    t.check((await dock())[0] === 'Start the ask', 'no price typed: no packing asked');
    await p.getByLabel('Which shop, optional').fill('Mukwano Hardware');
    await p.getByLabel('Their price, optional').fill('60000'); await p.waitForTimeout(200);
    t.check(JSON.stringify(await dock()) === '["Price for 1 what?",true]', 'a price alone cannot be saved', JSON.stringify(await dock()));
    const pack = async (what, n, inside) => { await p.getByLabel('The price is for one').fill(what); await p.getByLabel('How many in it, if any').fill(n); await p.getByLabel('Counted in').fill(inside); await p.waitForTimeout(200); };
    await pack('pcs', '24', '');
    t.check(JSON.stringify(await dock()) === '["1 pc of what?",true]', 'nor 1 pc of 24 pcs', JSON.stringify(await dock()));
    await pack('drum', '', '');
    t.check((await dock())[0] === 'Start the ask', 'any word may be typed, with nothing inside it');
    await pack('carton', '24', '');
    t.check(/Elephant King · new · 2,500 a pc · new supplier/.test(await text()) && (await dock())[0] === 'Start the ask', '60,000 for 1 carton of 24 = 2,500 a pc, on the dock line');
    t.check(await p.evaluate(() => { const e = document.querySelector('.ow-s-capture-for'); return e.offsetHeight <= 48 && e.scrollWidth <= e.clientWidth; }), 'the packing is one line at 360 px');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    // A photo, taken there (Kevin, 30 Dec 2026): chosen, seen large, kept with the ask.
    await tap('Photo of what you saw');
    t.check(await p.locator('input[type=file][capture=environment]').count() === 1 && await p.getByText('Choose a photo').count() === 1, 'the photo: take one, or choose one');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await p.locator('input[type=file]').last().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png }); await p.getByAltText(/^Photo of Elephant King/).waitFor();
    await tap('Use this photo');
    t.check(await p.getByRole('button', { name: 'Photo added: change it' }).locator('img').count() === 1, 'and its picture is on the row');
    await tap('Start the ask');
    t.check(/Elephant King/.test(await text()) && (await p.getByRole('button', { name: 'Back to Today' }).count()) > 0, 'and it is saved');
    await tap('Back to Today'); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Zebra hasp'); await p.waitForTimeout(300);
    t.check(await p.locator('#ow-s-shops option[value="Mukwano Hardware"]').count() === 1, 'the shop is a supplier now, offered the next time');
    t.check(!/We don.t sell it|We sell it/.test(await p.locator('[role=dialog]').innerText()), 'no card says what the box already does');
    await p.locator('[role=dialog] input').first().fill('wall pl'); await p.waitForTimeout(300);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '2.png') });
    await p.getByRole('option', { name: /Wall plug 6 mm/ }).click(); await p.waitForTimeout(300);
    t.check((await p.locator('[role=dialog] input').first().inputValue()) === 'Wall plug 6 mm' && !(await p.getByRole('option', { name: /Wall plug/ }).count()), 'an item we sell fills the box');
    // Seen, priced, then listed: the whole way (it offered only Drop).
    await tap('Close'); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Elephant Jin Li'); await p.getByLabel('Which shop, optional').fill('Kiseka Steel');
    await p.getByLabel('Their price, optional').fill('330000'); await p.waitForTimeout(200); await pack('ctn', '20', 'dozen');
    await tap('Start the ask');
    t.check(/List it/.test(await p.locator('[role=dialog]').innerText()), 'the end says what is next: List it');
    await tap('Back to Today'); await tap(/^Priced:/); await tap(/^Elephant Jin Li/);
    const row = p.getByRole('button', { name: 'List Elephant Jin Li: opens the List sheet' });
    t.check(await row.count() === 1 && await p.getByRole('button', { name: /^Drop Elephant Jin Li/ }).count() === 1, 'a seen item with a price: List it, or Drop');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '3.png') });
    await row.click(); await p.waitForTimeout(500);
    await p.getByRole('radio', { name: 'Electrical' }).click(); await p.waitForTimeout(300);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '4.png') });
    const sl = await p.locator('.ow-s-decide-navy').last().evaluate((e) => { const k = e.querySelector('[role=slider], .ow-slide button, .ow-slide'); const r = (k || e).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    await p.mouse.move(sl[0] + 24, sl[1] + sl[3] / 2); await p.mouse.down(); for (let x = 24; x < 330; x += 15) await p.mouse.move(sl[0] + x, sl[1] + sl[3] / 2); await p.mouse.up(); await p.waitForTimeout(1000);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '6.png') });
    t.check(/Listed/.test(await text()) && !/List it ·/.test(await text()), 'and it lists', (await text()).slice(-200));
    /* Sizes and packing at every price (Kevin, 30 Dec 2026): a client's sizes go on the ask; a supplier's answer is typed size by size. */
    await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (_e) { /* a file page may refuse */ } });
    await open1();
    await tap('What did you hear?'); await tap('A client asked');
    await p.locator('[role=dialog] input').first().fill('Gate valve'); await p.waitForTimeout(300);
    await p.getByLabel('Sizes or colours they asked for, optional').pressSequentially('1/2 in, 3/4 in,1 in'); await p.waitForTimeout(200);
    t.check(/Gate valve · new · 3 sizes/.test(await text()), 'a client asked: three sizes typed, "1/2 in" keeps its space', (await text()).slice(-160));
    await tap('Start the ask'); await tap('Back to Today');
    await tap(/^Gate valve/); await p.getByRole('button', { name: /^Ask Owino/ }).last().click(); await p.waitForTimeout(500);
    await tap(/^Looking:/); await p.locator('.ow-s-stage-ask-h', { hasText: 'Gate valve' }).click(); await p.waitForTimeout(300); await p.getByText('Price', { exact: true }).last().click(); await p.waitForTimeout(400);
    const sheet = () => p.locator('[role=dialog]').innerText().then((x) => x.replace(/\s+/g, ' '));
    const save = () => p.locator('.ow-s-decide-pill').evaluate((e) => [e.innerText.trim(), e.disabled || e.getAttribute('aria-disabled') === 'true']);
    t.check(/Gate valve 1\/2 in .*3\/4 in Price UGX 1 in Price UGX They don.t have it/.test(await sheet()) && !/a pc/.test(await sheet()), 'the Price sheet lists the sizes the ask came with, and assumes no "a pc"', await sheet());
    await p.getByRole('button', { name: '3/4 in: type their price' }).click(); await p.keyboard.type('96000'); await p.waitForTimeout(200);
    t.check(JSON.stringify(await save()) === '["Price for 1 what?",true]' && !/They don.t have it/.test(await sheet()), 'a supplier’s price alone cannot be saved', JSON.stringify(await save()));
    await p.getByLabel('The price is for one').fill('box'); await p.getByLabel('How many in it, if any').fill('12'); await p.waitForTimeout(200);
    t.check(/1 Box = 12 Pcs 8,000 a pc/.test(await sheet()) && (await save())[0] === 'Save', '96,000 for 1 box of 12 = 8,000 a pc', await sheet());
    await p.getByRole('button', { name: '1 in: type their price' }).click(); await p.keyboard.type('144000'); await p.waitForTimeout(200);
    t.check((await p.getByLabel('The price is for one').inputValue()) === 'box' && /12,000 a pc/.test(await sheet()) && /2 sizes/.test(await sheet()), 'the next size takes the packing above; a size left empty is one they do not have', await sheet());
    t.check(await p.evaluate(() => [...document.querySelectorAll('.ow-s-capture-sizes .pair, .ow-s-capture-for')].every((e) => e.scrollWidth <= e.clientWidth && e.offsetHeight <= 52)), 'the rows fit 360 px');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '5.png') });
    await tap('Save'); await p.waitForTimeout(600);
    await tap(/^Priced:/);
    t.check(/Gate valve/.test(await text()), 'saved: Gate valve is Priced', (await text()).slice(0, 300));
    // + Supplier on an ask not listed yet: pick who else has it, type the price in hand, see it against the others.
    await p.evaluate(() => sessionStorage.clear()); await open1(); await tap(/^Priced:/); await tap(/^Door closer/); await tap('Add a supplier for Door closer medium');
    const sheet2 = () => p.locator('[role=dialog]').last().innerText();
    t.check(/Who else has it\?/.test(await sheet2()) && !/Katwe Fabricators\n|Kiseka Steel\n/.test(await sheet2()), '+ Supplier: the list leaves out who is on it already', (await sheet2()).slice(0, 160));
    await p.locator('[role=dialog] .ow-s-capture-row').first().click(); await p.waitForTimeout(500);
    t.check(await p.getByRole('radio', { name: 'I have their price' }).getAttribute('aria-checked') === 'true' && await p.getByRole('radio', { name: 'Ask on WhatsApp' }).count() === 1, '+ Supplier: ask them, or type the price in hand');
    await p.getByLabel('Their price, optional').fill('80000'); await p.getByLabel('The price is for one').fill('Pcs'); await p.waitForTimeout(300);
    t.check(/5,000 less/.test(await sheet2()) && /Katwe Fabricators\s*85,000/.test(await sheet2()), '+ Supplier: the price typed is set against the others', (await sheet2()).slice(0, 300));
    await tap(/^Save/); await p.waitForTimeout(400);
    t.check(/Kiseka Steels\s*Best\s*80,000/.test(await p.locator('.ow-s-today-decide').first().innerText()) && !(await p.locator('.ow-s-today-bar > i').count()), '+ Supplier: back on the card, three suppliers, the cheapest tagged Best, no bars', await p.locator('.ow-s-today-decide').first().innerText());
    // Seen at a shop, an item we already sell: that shop's price for it, against what we pay now.
    await p.evaluate(() => sessionStorage.clear()); await open1(); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('cemen'); await p.waitForTimeout(300);
    await p.getByRole('option').first().click(); await p.waitForTimeout(300);
    const sold = () => p.locator('[role=dialog]').last().innerText(), btn = () => p.locator('.ow-s-capture-btn').innerText();
    t.check(/We sell it/.test(await sold()) && (await btn()).trim() === 'Which shop?', 'sold: the item is tagged, and a price needs its shop', await btn());
    await p.getByLabel('Which shop').fill('Katwe Fabricators'); await p.getByLabel('Their price').fill('30500'); await p.waitForTimeout(300);
    t.check(/Katwe Fabricators\s*3,500 less\s*30,500/.test(await sold()) && /Nakawa Cement Depot · we pay now\s*34,000/.test(await sold()), 'sold: the price is set against what we pay now', await sold());
    t.check((await p.getByLabel('The price is for one').inputValue()) === 'Pcs', 'sold: the packing the item is bought in is filled in');
    await tap('Save the price'); await p.waitForTimeout(500);
    t.check(/Price saved/.test(await sold()) && /Katwe Fabricators\s*Best\s*30,500\s*Nakawa Cement Depot\s*34,000/.test(await sold()), 'sold: saved, the cheapest tagged Best', await sold());
    // The same supplier again, dearer: Price up, and the Manager hears.
    await tap('Back to Today'); await tap('What did you hear?'); await tap('Seen at a shop');
    await p.locator('[role=dialog] input').first().fill('Cement 50 kg'); await p.getByLabel('Which shop').fill('nakawa cement depot'); await p.getByLabel('Their price').fill('35000'); await p.waitForTimeout(300);
    t.check(/Price up \+1,000/.test(await sold()) && /Cost up/.test(await sold()), 'sold: their own price up says so, and who hears', await sold());
    t.check(!errors.length, `no page errors ${errors.join('; ')}`);
    await b.close();
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
