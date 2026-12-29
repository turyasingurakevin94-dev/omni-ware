#!/usr/bin/env node
'use strict';
/*
 * The worker pick card -- what a picker reads while walking, one-handed,
 * often in warehouse glare.
 *
 * The design question here is physical rather than visual: which single
 * thing must be legible at arm's length without stopping? It is the
 * quantity. Picking 8 when the order says 3 is the error that costs money,
 * and the photo already answers "which item", so the number should carry
 * the weight the product name used to.
 *
 * Two real defects came out of reading this card properly:
 *
 *   - The quantity label was the literal string "Pack" regardless of what
 *     was shown. That was fixed to follow packUnit, and later again --
 *     see section 1 -- when it turned out the number was never a count of
 *     packs in the first place, so no card should ever have said "Pack".
 *   - The done badge used --accent. After the shared palette landed that
 *     is oxide, the action colour, so "already picked" and "press this"
 *     were the same colour. Done is verdigris.
 *
 * Run: node test/worker-pick-card.test.js   (or: npm test)
 */
const { read, extractFunction, compileScope, createReporter } = require('./_extract');

const t = createReporter('worker pick card');
const js = read('shared-worker.js');
const css = read('index.html');
const strip = (s) => s.split(/\r?\n/).map(l => l.replace(/(?<!:)\/\/.*$/, '')).join('\n');
const code = strip(js);

/* ---------- 1. the number is in the unit it is counted in ------------ */
/*
 * This section used to assert the opposite, and the earlier reading was
 * wrong about the data rather than about the design.
 *
 * it.qty is ALWAYS in base units. ipComputeQty multiplies a pack entry
 * out by packQty before the line is ever written, so choosing "2
 * cartons" of something sold by the dozen stores 12, not 2. Pairing that
 * number with packUnit printed "12 Ctn" for twelve dozen, and a picker
 * reading that pulls twelve cartons -- six times the order, on the one
 * card built specifically to stop that error. The buying list had always
 * shown it.unit for the same number, so the two screens disagreed about
 * what a line was.
 *
 * With the number always a count of units, "Pack" has nothing left to
 * mean here. Pack size is a purchasing fact; it belongs on the buying
 * list, next to what has to be fetched, not on the card of somebody
 * counting goods off a shelf.
 */
/*
 * And later again, the other way for ONE case: the admin can now choose
 * the pack in the picker, and a line chosen as "2 Ctn" says so on itself
 * (qtyIn 'pack', with its pack size). That line reads as 2 Ctn here, in
 * the same words as the packing list, the invoice and the client's
 * quotation. A line that does NOT say so is still a count of base units
 * -- the reading below is unchanged for it, because that is exactly the
 * data the twelve-dozen mistake came from.
 */
const pick = compileScope([extractFunction(js, 'pickLineCount', 'shared-worker.js')], {}, ['pickLineCount']);
{
  t.check(/const count = pickLineCount\(it, itemOrderedQty\(it\)\);\s*const qty = it\.qty!=null \? count\.n : '';\s*const unit = count\.unit;/.test(code),
    'the card reads the count and its unit through pickLineCount');
  const chosen = pick.pickLineCount({ unit: 'Pair', packUnit: 'Ctn', packQty: 100, qtyIn: 'pack', qty: 200 }, 200);
  t.check(chosen.n === '2' && chosen.unit === 'Ctn' && chosen.per === 100,
    `a line chosen as cartons reads 2 Ctn, stepped a carton at a time (${JSON.stringify(chosen)})`);
  const part = pick.pickLineCount({ unit: 'Pair', packUnit: 'Ctn', packQty: 100, qtyIn: 'pack', qty: 200 }, 150);
  t.check(part.n === '1.5', `and a part of it is a part of a carton (${part.n})`);
  const twelve = pick.pickLineCount({ packUnit: 'Ctn', packQty: 12, unit: 'Dozen', qty: 12 }, 12);
  t.check(twelve.n === '12' && twelve.unit === 'Dozen',
    'twelve of something sold by the dozen, on a line that never chose the carton, still reads as twelve dozen');
  t.check(/const badgeLabel = isShort \? `\$\{pickLineCount\(it, picked\)\.n\} of \$\{count\.n\}`/.test(code),
    'a short pick’s badge counts both numbers in the same unit');
  t.check(/const unit = count\.unit, per = count\.per;/.test(code)
    && /n \+ Number\(btn\.dataset\.step\) \* per/.test(code),
    'and "How many did you find?" steps in that unit too');
  t.check(/const qtyLabel = 'Quantity';/.test(code),
    'and calls it a quantity, because that is what the number is');
  t.check(/class="wv-carousel-qty-label">\$\{esc\(qtyLabel\)\}/.test(code),
    'still rendered through the variable rather than hard-coded into the markup');

  // The rule itself, on the case that was wrong.
  const unitFor = (it) => pick.pickLineCount(it, 12).unit;
  t.check(unitFor({ packUnit: 'Ctn', unit: 'Dozen' }) === 'Dozen',
    'twelve of something sold by the dozen reads as dozens, not as cartons');
  t.check(unitFor({ unit: 'pc' }) === 'pc', 'a loose item still shows its base unit');
  /* Nothing writes a line with only a packUnit -- ipAddToQuote takes
     `unit` from the price row alongside it -- but a row from an older
     save is better read as its pack than as nothing at all. */
  t.check(unitFor({ packUnit: 'Ctn' }) === 'Ctn', 'a line with only a pack unit falls back to it');
  t.check(unitFor({}) === '', 'and one with neither shows nothing rather than "undefined"');
}

/* ---------- 2. the unit does not steal weight from the digits -------- */
{
  t.check(/\$\{esc\(qty\)\}\$\{unit \? ` <span class="u">\$\{esc\(unit\)\}<\/span>` : ''\}/.test(code),
    'the unit is its own element so it can be set smaller than the number');
  // A real space, not only the flex gap. The gap separates them on screen
  // but leaves the text node reading "8pc", which is what a screen reader
  // announces. Whitespace-only nodes collapse in a flex container, so the
  // space costs nothing visually.
  t.check(/\? ` <span class="u">/.test(code),
    'with a real space between the number and the unit, not just a gap');
  t.check(!/wv-carousel-qty">\$\{esc\(qty\)\} \$\{esc\(unit\)\}/.test(code),
    'the old single-string quantity is gone');
}

/* ---------- 4. green means done, and only done ----------------------- */
{
  t.check(/\.wv-carousel-badge\.done\{background:var\(--good\)/.test(css),
    'the done badge is verdigris');
  t.check(!/\.wv-carousel-badge\.done\{background:var\(--accent\)/.test(css),
    'not the action colour it used to share');
}

/* ---------- 7b. the variant appears once ---------------------------- */
/*
 * Both writers of an order line bake the variant into productName -- the
 * admin's quote builder through productVariantLabel(), and
 * agent-submit-order the same way -- because every surface in the admin
 * prints that string and none of them resolve the variant themselves.
 *
 * This card is the exception: pickItemVariantLabel() resolves it, on its
 * own line under the name. Printing the stored name as well gave every
 * variable item its variant twice, on the one screen where a picker is
 * deciding which of two similar things to take off the shelf:
 *
 *     Cabinet Hinge — Brass
 *     Brass
 */
/*
 * ...but splitting them means the card only says the variant if the
 * variants column reached it, and this app is fed by two different hosts.
 * The standalone one selected 'id, name, image', so pickItemVariantLabel
 * had nothing to resolve against and returned '' -- and a brass hinge read
 * as plain "Cabinet Hinge", with nothing on the card naming the finish at
 * all. Saying it twice is untidy; not saying it sends someone to the wrong
 * shelf. So the heading falls back to the stored name, which always carries
 * the variant, whenever the variant cannot be named any other way.
 */
{
  const sw = read('shared-worker.js');
  t.check(/const canNameVariant = it\.variantIdx==null \|\| it\.variantIdx==='' \|\| !!variant;/.test(sw),
    'the card works out whether the variant can be named at all');
  t.check(/const heading = \(!canNameVariant && it\.productName\)\s*\r?\n?\s*\? it\.productName/.test(sw),
    'and keeps the stored name as the heading when it cannot');
  t.check(/<div class="wv-carousel-name">\$\{esc\(heading\)\}<\/div>/.test(sw),
    'which is what the heading renders from');
  t.check(/\$\{variant \? `<div class="wv-carousel-variant">\$\{esc\(variant\)\}<\/div>` : ''\}/.test(sw),
    'the variant line still renders, and only when there is one');

  // The rule itself, over every shape the two hosts produce. Built from the
  // real pickItemVariantLabel rather than a second copy of its logic --
  // hand-copying it here is what let the heading change slip past.
  const label = compileScope(
    [extractFunction(sw, 'pickItemVariantLabel', 'shared-worker.js')], {}, ['pickItemVariantLabel'],
  ).pickItemVariantLabel;
  const card = (it, product) => {
    const variant = label(it, product);
    const canNameVariant = it.variantIdx == null || it.variantIdx === '' || !!variant;
    const heading = (!canNameVariant && it.productName)
      ? it.productName
      : ((product && product.name) || it.productName || 'Item');
    return `${heading}${variant ? ` / ${variant}` : ''}`;
  };

  const HINGE = { id: 'P900', name: 'Cabinet Hinge', variants: [{ combo: { Finish: 'Brass' } }, { combo: { Finish: 'Steel' } }] };
  const BARE = { id: 'P900', name: 'Cabinet Hinge' };            // no variants column
  const adminLine = { productId: 'P900', variantIdx: 0, productName: 'Cabinet Hinge — Brass' };
  const agentLine = { productId: 'P900', variantIdx: 1, productName: 'Cabinet Hinge — Steel' };

  t.check(card(adminLine, HINGE) === 'Cabinet Hinge / Brass',
    'an admin-built line heads with the product and names the variant once');
  t.check(card(agentLine, HINGE) === 'Cabinet Hinge / Steel',
    'and so does an agent-submitted one');

  // The case the standalone app was actually in.
  t.check(card(adminLine, BARE) === 'Cabinet Hinge — Brass',
    'with no variants to resolve against, the heading still names the finish');
  t.check(card(adminLine, { id: 'P900', name: 'Cabinet Hinge', variants: [] }) === 'Cabinet Hinge — Brass',
    'and the same for an empty variants array');
  t.check(card({ ...adminLine, variantIdx: 7 }, HINGE) === 'Cabinet Hinge — Brass',
    'and for a variant index that is not there any more');

  // Everything that was already right.
  t.check(card({ productId: 'P900', variantIdx: null, productName: 'Cement' }, { id: 'P900', name: 'Cement' }) === 'Cement',
    'a product with no variant is named once and plainly');
  t.check(card({ productId: 'GONE', variantIdx: 0, productName: 'Deleted Thing — Red' }, null) === 'Deleted Thing — Red',
    'a product deleted out from under an order keeps the name the line remembers');
  t.check(card({ productId: 'GONE' }, null) === 'Item', 'and a line with neither still says something');

  // The property that matters, over all of it: a picker is never shown a
  // card that fails to say which one to take.
  const EVERY = [[adminLine, HINGE], [agentLine, HINGE], [adminLine, BARE],
    [adminLine, { id: 'P900', name: 'Cabinet Hinge', variants: [] }],
    [{ ...adminLine, variantIdx: 7 }, HINGE], [adminLine, null]];
  const silent = EVERY.filter(([it, p]) => !/Brass|Steel/.test(card(it, p)));
  t.check(silent.length === 0,
    silent.length
      ? `${silent.length} shape(s) show a variable item without naming its variant`
      : `every shape of a variable line names its variant somewhere on the card (${EVERY.length} checked)`);
}

/* ---------- 7c. looking at the photo is not picking the item ---------- */
/*
 * The card's photo carries .img-zoomable, and worker.html opens a lightbox
 * from a document-level listener on it. While the whole focused card was
 * the toggle, tapping the photo TO LOOK AT IT also marked the line picked --
 * the same reported bug as 0769797, reached by the one gesture a picker has
 * most reason to make: the photo is there to be examined.
 *
 * The two handlers coexist. The card's now claims only its two controls, so
 * the photo tap reaches the lightbox and nothing else.
 */
{
  const host = read('index.html');
  t.check(/const zoomEl = e\.target\.closest\('\.img-zoomable'\);/.test(host),
    'the lightbox opens from its own document-level listener');
  t.check(/class="q-stage-thumb img-zoomable"/.test(read('shared-worker.js')),
    "and the pick card's photo is marked zoomable");

  // The card handler must not claim it. Both controls are matched by
  // closest(); the photo is neither.
  const sw = read('shared-worker.js');
  const handler = sw.slice(sw.indexOf("querySelectorAll('.wv-carousel-card-inner')"), sw.indexOf('scrollend'));
  t.check(!/img-zoomable|carousel-photo/.test(handler),
    'the card handler does not mention the photo at all');
  t.check(!/else toggleItemPickedAt/.test(handler),
    'and has no catch-all branch that would take it anyway');

  // Only a real photo is zoomable -- an unphotographed line renders a
  // placeholder div, which carries no such class and opens nothing.
  t.check(/<div class="q-stage-thumb-placeholder">/.test(sw),
    'a line with no photo renders a placeholder');
  const ph = sw.slice(sw.indexOf('q-stage-thumb-placeholder'), sw.indexOf('q-stage-thumb-placeholder') + 200);
  t.check(!/img-zoomable/.test(ph), 'which is not zoomable, so tapping it opens nothing');
}

process.exit(t.done() ? 1 : 0);
