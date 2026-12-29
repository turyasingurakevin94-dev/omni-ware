#!/usr/bin/env node
'use strict';
/*
 * A picker finds three of the five bags.
 *
 * Until now there was nothing to record that with, and both ways out were
 * wrong:
 *
 *   tap "Pick"     toggleItemPickedAt set pickedQty = qty unconditionally, so
 *                  the order recorded five picked when five were not, went
 *                  out short, and the board showed it cleanly prepared.
 *
 *   leave it       "Mark as finished" only rendered when every item was
 *                  'done', so the order could not be completed at all. It
 *                  stayed in_progress on that worker -- and since 0f31c2c
 *                  made one open pick the rule, they could not accept
 *                  anything else either. The only way out was an admin
 *                  stepping the order back to Draft, which nothing told them
 *                  was needed.
 *
 * pickedQty had been written since the first version of this screen and read
 * by nothing. So the fix is in two halves, and the seam between them is the
 * point: the worker records what was on the shelf, the admin decides what it
 * means. That split is not stylistic -- the worker app saves from a snapshot
 * that can be hours old and is deliberately not allowed to write item
 * quantities (WORKER_OWNED_KEYS in worker.html), so it cannot be the one to
 * amend the order.
 *
 * The half that matters most is the gate. savedQuoteTotal() bills for qty and
 * applyQuoteStockDeduction() takes qty off the shelf; neither reads pickedQty
 * and neither should have to. So an unsettled shortfall must not be
 * invoiceable, or the shop bills a customer for goods that never left it.
 *
 * Run: node test/worker-short-pick.test.js   (or: npm test)
 */
const { read, extractFunction, extractDeclaration, compileScope, createReporter } = require('./_extract');

const t = createReporter('worker short pick');
const indexHtml = read('index.html');
const sharedJs = read('shared-worker.js');

// The pick-state model, shared by both apps and by every section below.
const MODEL = [
  extractDeclaration(sharedJs, 'PICK_ANSWERED', 'shared-worker.js'),
  extractFunction(sharedJs, 'itemPickAnswered', 'shared-worker.js'),
  extractFunction(sharedJs, 'itemOrderedQty', 'shared-worker.js'),
  extractFunction(sharedJs, 'itemPickedQty', 'shared-worker.js'),
  extractFunction(sharedJs, 'pickShortfallLines', 'shared-worker.js'),
  extractFunction(sharedJs, 'orderHasPickShortfall', 'shared-worker.js'),
];
const MODEL_NAMES = ['itemPickAnswered', 'itemOrderedQty', 'itemPickedQty',
  'pickShortfallLines', 'orderHasPickShortfall'];

/* ---------- 1. what a pick resolved to -------------------------------- */
{
  const m = compileScope(MODEL, {}, MODEL_NAMES);

  t.check(m.itemPickAnswered({ pickStatus: 'done' }) && m.itemPickAnswered({ pickStatus: 'short' }),
    'both a full pick and a short one count as answered');
  t.check(!m.itemPickAnswered({ pickStatus: 'pending' }) && !m.itemPickAnswered({}) && !m.itemPickAnswered(null),
    'pending, unset and missing do not');

  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'short', pickedQty: 3 }) === 3,
    'a short pick reports what was found');
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'short', pickedQty: 0 }) === 0,
    'nothing on the shelf is zero, not "unanswered"');
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'pending' }) === null,
    'an item nobody has walked to yet reports null, which is not the same as zero');

  // The compatibility case, and the one that would have been ugly to get
  // wrong. resetPickingProgress() nulls pickedQty and acceptOrderAssignment
  // does not refill it, so every order picked before this field was read
  // carries ticks with no number behind them. Reading those as zero would
  // have reported a shop-wide shortfall that never happened -- on live rows,
  // the day this shipped.
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'done', pickedQty: null }) === 5,
    'a tick with no number behind it is the full quantity, not zero');
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'done', pickedQty: 2 }) === 5,
    'and "done" outranks a stale number, because done means done');

  // Nothing downstream should ever see a picked count above what was ordered
  // -- that would have the shop billing for goods nobody asked for.
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'short', pickedQty: 9 }) === 5,
    'a picked count above the order is clamped to it');
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'short', pickedQty: -2 }) === 0,
    'and a negative one to zero');
  t.check(m.itemPickedQty({ qty: 5, pickStatus: 'short', pickedQty: 'x' }) === 0,
    'as is a value that is not a number at all');

  const q = {
    items: [
      { productName: 'Cement', qty: 5, pickStatus: 'short', pickedQty: 3 },
      { productName: 'Nails', qty: 2, pickStatus: 'done', pickedQty: 2 },
      { productName: 'Wire', qty: 4, pickStatus: 'short', pickedQty: 0 },
    ],
  };
  const lines = m.pickShortfallLines(q);
  t.check(lines.length === 2, `only the lines that came up short are reported (${lines.length})`);
  t.check(lines[0].ordered === 5 && lines[0].picked === 3 && lines[0].idx === 0,
    'each carries both numbers and where it sits on the order');
  t.check(lines[1].picked === 0, 'an item with none found is a shortfall, not an omission');

  t.check(m.orderHasPickShortfall(q), 'so the order has one');
  t.check(!m.orderHasPickShortfall({ items: [{ qty: 2, pickStatus: 'done', pickedQty: 2 }] }),
    'a clean pick does not');
  t.check(!m.orderHasPickShortfall({ items: [{ qty: 2, pickStatus: 'pending' }] }),
    'nor does a pick still in progress -- nothing has been reported yet');
  t.check(!m.orderHasPickShortfall(null) && !m.orderHasPickShortfall({}),
    'and a missing order, or one with no items, is not a shortfall either');
}

/* ---------- 2. the stranding itself ----------------------------------- */
/*
 * The finish button is the whole bug. Gating it on all-done is what left a
 * picker holding an order they could neither complete nor put down.
 */
{
  let html = '';
  const finishEl = { set innerHTML(v) { html = v; }, get innerHTML() { return html; } };
  const scope = compileScope([
    ...MODEL,
    extractFunction(sharedJs, 'renderWorkerFinishButton', 'shared-worker.js'),
  ], {
    document: {
      getElementById: (id) => (id === 'wv_finishWrap' ? finishEl : { addEventListener: () => {} }),
    },
    finishPreparingOrder: () => {},
  }, [...MODEL_NAMES, 'renderWorkerFinishButton']);

  const render = (items) => { html = ''; scope.renderWorkerFinishButton({ id: 1, items }); return html; };

  const short = render([
    { qty: 5, pickStatus: 'short', pickedQty: 3 },
    { qty: 2, pickStatus: 'done', pickedQty: 2 },
  ]);
  t.check(/wv_finish_btn/.test(short),
    'an order with a recorded shortfall can be finished -- this is the stranding, and it is gone');
  t.check(/1 item Short/.test(short),
    'and the button says so, because finishing one that is going out incomplete should not look identical to finishing one that is not');

  const twoShort = render([
    { qty: 5, pickStatus: 'short', pickedQty: 3 },
    { qty: 4, pickStatus: 'short', pickedQty: 0 },
  ]);
  t.check(/2 items Short/.test(twoShort), 'pluralised over the count of short lines');

  const clean = render([{ qty: 2, pickStatus: 'done', pickedQty: 2 }]);
  t.check(/wv_finish_btn/.test(clean) && /Mark as finished/.test(clean) && !/short/.test(clean),
    'a clean pick still finishes exactly as it always did');

  t.check(render([{ qty: 2, pickStatus: 'pending' }]) === '',
    'an item nobody has answered for still blocks the finish -- unanswered is not the same as short');

  // An order with no lines answers vacuously, and used to render no button
  // at all. Accepting one left the picker holding an order with nothing to
  // pick and no way to put it down -- and since one open pick became the
  // rule (0f31c2c), no way to take on anything else either. Only an admin
  // stepping it back got them out.
  //
  // finishPreparingOrder's own guard has always allowed it: `items.length &&
  // items.some(...)` short-circuits on an empty array, so the function would
  // have completed such an order the moment anything called it. The button
  // was the half that disagreed.
  const empty = render([]);
  t.check(/wv_finish_btn/.test(empty) && /Mark as finished/.test(empty),
    'an order with no lines can be finished, rather than stranding whoever accepted it');

  const fin = extractFunction(read('shared-worker.js'), 'finishPreparingOrder', 'shared-worker.js');
  t.check(/if\(items\.length && items\.some\(row=>!itemPickAnswered\(row\)\)\) return;/.test(fin),
    'and the function it calls agrees, as it always did');

  // The gate is only half of it: the stepper returns early for an empty
  // order, so it has to put the wrap on the page and call this itself or
  // the button has nowhere to render.
  const stepper = extractFunction(read('shared-worker.js'), 'renderWorkerPickStepper', 'shared-worker.js');
  const emptyBranch = stepper.slice(stepper.indexOf('if(!items.length)'), stepper.indexOf('const cursor'));
  t.check(/id="wv_finishWrap"/.test(emptyBranch),
    'the empty-order branch renders somewhere for the button to go');
  t.check(/renderWorkerFinishButton\(q\);/.test(emptyBranch),
    'and asks for it, rather than returning before the call at the foot of the function');
}

/* ---------- 3. finishing actually goes through ------------------------ */
/*
 * The render is only half of it. finishPreparingOrder carries its own guard,
 * and left reading pickStatus!=='done' it would have bounced the very click
 * the button above now offers -- a button that does nothing, which is worse
 * than no button.
 */
{
  const data = { savedQuotes: [], staff: [] };
  const scope = compileScope([
    ...MODEL,
    extractFunction(sharedJs, 'finishPreparingOrder', 'shared-worker.js'),
  ], {
    data,
    saveData: async () => {},
    autoAssignNextOrder: () => {},
    refreshAdminOrderBoardIfOpen: () => {},
    renderWorkerView: () => {},
    toast: () => {},
  }, [...MODEL_NAMES, 'finishPreparingOrder']);

  return (async () => {
    const q = {
      id: 700, status: 'preparing', assignedWorkerId: 'ST1', deliveryMode: 'shop_delivery',
      client: { name: 'Moses' },
      items: [
        { qty: 5, pickStatus: 'short', pickedQty: 3 },
        { qty: 2, pickStatus: 'done', pickedQty: 2 },
      ],
    };
    data.savedQuotes = [q];
    await scope.finishPreparingOrder(700);
    /* Finished means PACKED now, not gone: the goods sit waiting for
       transport, and "Loaded, it has gone" is the tap that sends them.
       What matters here is unchanged -- the picker is released from an
       order they cannot complete, rather than holding it forever. */
    t.check(q.pickingStatus === 'done' && q.status === 'preparing',
      'a short order finishes and is packed, instead of sitting on the worker forever');
    t.check(!q.assignedDeliveryId,
      'with nobody named as carrying it, because nothing has been loaded yet');
    t.check(typeof q.pickingDoneAt === 'number', 'and the pack is stamped');

    const stillPicking = {
      id: 701, status: 'preparing', assignedWorkerId: 'ST1', client: { name: 'Achen' },
      items: [{ qty: 5, pickStatus: 'short', pickedQty: 3 }, { qty: 2, pickStatus: 'pending' }],
    };
    data.savedQuotes = [stillPicking];
    await scope.finishPreparingOrder(701);
    t.check(stillPicking.status === 'preparing' && !stillPicking.pickingStatus,
      'while an unanswered item still stops it, so a half-walked order cannot be signed off');

    /* ---------- 4. recording the number ------------------------------- */
    {
      const data2 = { savedQuotes: [] };
      const s2 = compileScope([
        ...MODEL,
        extractFunction(sharedJs, 'setItemPickedQty', 'shared-worker.js'),
        extractFunction(sharedJs, 'toggleItemPickedAt', 'shared-worker.js'),
      ], {
        data: data2, saveData: () => {}, renderWorkerView: () => {},
        // The badge on a short line reopens the sheet rather than clearing
        // the number; recorded so the test can see that it did.
        promptPickedQty: (orderId, idx) => { data2.__sheetFor = `${orderId}:${idx}`; },
      }, [...MODEL_NAMES, 'setItemPickedQty', 'toggleItemPickedAt']);

      const line = () => data2.savedQuotes[0].items[0];
      const load = () => { data2.savedQuotes = [{ id: 5, items: [{ qty: 5, pickStatus: 'pending', pickedQty: null }] }]; };

      load(); s2.setItemPickedQty(5, 0, 3);
      t.check(line().pickedQty === 3 && line().pickStatus === 'short', 'three of five records as short');

      load(); s2.setItemPickedQty(5, 0, 0);
      t.check(line().pickedQty === 0 && line().pickStatus === 'short',
        'and none at all records as short too, rather than as untouched');

      load(); s2.setItemPickedQty(5, 0, 5);
      t.check(line().pickStatus === 'done',
        'stepping back up to the full count is plain done, leaving the admin nothing to settle');

      load(); s2.setItemPickedQty(5, 0, 99);
      t.check(line().pickedQty === 5 && line().pickStatus === 'done',
        'a number above the order is clamped rather than billed');
      load(); s2.setItemPickedQty(5, 0, -1);
      t.check(line().pickedQty === 0, 'and below zero likewise');
      load(); s2.setItemPickedQty(5, 0, 2.7);
      t.check(line().pickedQty === 2, 'a fractional count is floored, not stored as a fraction of a bag');

      t.check(data2.savedQuotes[0].pickCursor === 0,
        'the carousel stays on the card just answered, rather than jumping');
      let threw = false;
      try { s2.setItemPickedQty(999, 0, 1); s2.setItemPickedQty(5, 99, 1); } catch (e) { threw = true; }
      t.check(!threw, 'a missing order or index is ignored rather than thrown');

      // A recorded number is not a state to toggle out of.
      //
      // This used to clear to 'pending' on one press and claim the full
      // quantity on the next, so that a mis-entered count had a way back.
      // Reported from the shop floor as the opposite: a card reading "3 of
      // 5" became a claim for all five, and the way back was the thing
      // doing the damage. Every press of it was one press from a wrong
      // number on an invoice.
      //
      // The way back is the sheet, which is where the number came from and
      // where setting it to the full count still lands on plain 'done'
      // (asserted above). So the badge reopens it instead of clearing.
      load(); s2.setItemPickedQty(5, 0, 3);
      data2.__sheetFor = null;
      s2.toggleItemPickedAt(5, 0);
      t.check(line().pickStatus === 'short' && line().pickedQty === 3,
        'the badge on a short line leaves the recorded number exactly as it was');
      t.check(data2.__sheetFor === '5:0',
        'and reopens the sheet on that line, which is what "3 of 5" reads as an invitation to change');
      s2.toggleItemPickedAt(5, 0);
      t.check(line().pickStatus === 'short' && line().pickedQty === 3,
        'pressing it twice does not claim the full quantity either');

      // The two-state path is untouched: this is still one tap to pick.
      load();
      s2.toggleItemPickedAt(5, 0);
      t.check(line().pickStatus === 'done' && line().pickedQty === 5,
        'an unanswered line still goes to a full pick in one press');
      s2.toggleItemPickedAt(5, 0);
      t.check(line().pickStatus === 'pending' && line().pickedQty === null,
        'and a full pick still undoes in one, since there is no chosen number to lose');
    }

    /* ---------- 5. the money gate ------------------------------------- */
    /*
     * The reason any of this matters. savedQuoteTotal() bills for qty and
     * applyQuoteStockDeduction() takes qty off the shelf. Neither reads
     * pickedQty, so an unsettled shortfall reaching either of them charges
     * for goods that never left the shop.
     */
    {
      const data3 = { savedQuotes: [], products: [], stock: {}, purchaseInvoices: [] };
      const seen = { modalFor: null, fromInvoice: null, stockDeltas: [] };
      const s3 = compileScope([
        ...MODEL,
        extractDeclaration(indexHtml, 'togglingInvoiced', 'index.html'),
        /* The sales desk's gate sits first in toggleQuoteInvoiced (0113:
           invoicing is the owner's). Off here -- this is the owner's
           session -- so the money gate below is what is being tested. */
        extractDeclaration(indexHtml, 'salesDesk', 'index.html'),
        extractFunction(indexHtml, 'salesDeskRefuses', 'index.html'),
        extractFunction(indexHtml, 'orderChargesTotal', 'index.html'),
        extractFunction(indexHtml, 'orderCharges', 'index.html'),
        extractFunction(indexHtml, 'chargeAmount', 'index.html'),
        extractFunction(indexHtml, 'savedQuoteGoodsTotal', 'index.html'),
        extractFunction(indexHtml, 'savedQuoteCashTotal', 'index.html'),
        extractFunction(indexHtml, 'orderCreditCharge', 'index.html'),
        extractFunction(indexHtml, 'orderCreditTerms', 'index.html'),
        extractFunction(indexHtml, 'toggleQuoteInvoiced', 'index.html'),
        // What it redraws and says, shared with the server's invoice.
        extractFunction(indexHtml, 'redrawInvoiceScreens', 'index.html'),
        extractFunction(indexHtml, 'toastInvoiced', 'index.html'),
        extractFunction(indexHtml, 'savedQuoteTotal', 'index.html'),
        extractFunction(read('shared-worker.js'), 'quoteLineReceived', 'shared-worker.js'),
        extractFunction(read('shared-worker.js'), 'quoteLineComesOffShelf', 'shared-worker.js'),
        extractFunction(indexHtml, 'applyQuoteStockDeduction', 'index.html'),
        extractFunction(indexHtml, 'stockUnitFor', 'index.html'),
        extractFunction(indexHtml, 'stockMoveOnRowUnit', 'index.html'),
        extractFunction(indexHtml, 'amendOrderToPickedQuantities', 'index.html'),
        extractFunction(indexHtml, 'pickShortfallLabel', 'index.html'),
        /* Un-invoicing names the document it just unmade, because from
           the Invoices register the row disappears when it does. */
        extractFunction(indexHtml, 'invoiceNumberLabel', 'index.html'),
        /* The label counts in the unit the line was chosen in, through
           the same reader every document uses; a loose line reads as
           before. */
        extractFunction(indexHtml, 'quoteLinePack', 'index.html'),
        extractFunction(indexHtml, 'quoteLineCountPer', 'index.html'),
        extractFunction(indexHtml, 'quoteLineCount', 'index.html'),
      ], {
        data: data3,
        document: { getElementById: () => null },
        openPickShortfallModal: (id, from) => { seen.modalFor = id; seen.fromInvoice = from; },
        quoteItemSellPrice: (it) => Number(it.sellPrice) || 0,
        getStockQty: () => 100,
        cmpUnitKey: (s) => String(s || '').trim().toLowerCase(),
        applyStockDelta: (productId, variantIdx, delta) => { seen.stockDeltas.push({ productId, delta }); },
        generatePurchaseInvoicesForQuote: async () => {},
        reverseQuoteStockDeduction: () => {},
        /* Invoicing also puts any pack surplus on the shelf. Stubbed to
           nothing: this file is about a short PICK, and the fixture has
           no price rows for a pack size to come from. */
        applyQuoteSurplusToStock: () => 0,
        reverseQuoteSurplusToStock: () => {},
        removeCashTxnsByIds: () => {},
        removePurchaseInvoicesForQuote: () => {},
        uninvoiceReversalWarning: () => null,
        syncInvoiceDebtCharge: () => {},
        saveData: () => {},
        todayISO: () => '2026-08-02',
        renderSavedQuotes: () => {}, renderInvoices: () => {}, renderPurchaseInvoices: () => {},
        renderCustomers: () => {}, renderDebtorsList: () => {},
        renderCbTransactions: () => {}, renderCbSummary: () => {}, renderCbTriggers: () => {},
        toast: () => {},
      }, [...MODEL_NAMES, 'toggleQuoteInvoiced', 'savedQuoteTotal',
        'applyQuoteStockDeduction', 'amendOrderToPickedQuantities', 'pickShortfallLabel']);

      const order = () => ({
        id: 42, status: 'completed', invoiced: false, amountPaid: 0, payments: [],
        client: { name: 'Moses' }, assignedWorkerId: 'ST1',
        items: [
          { productId: 'P1', productName: 'Cement', qty: 5, sellPrice: 40000, supplierId: '__stock__', pickStatus: 'short', pickedQty: 3 },
          { productId: 'P2', productName: 'Nails', qty: 2, sellPrice: 5000, supplierId: '__stock__', pickStatus: 'done', pickedQty: 2 },
        ],
      });

      const q = order();
      data3.savedQuotes = [q];
      seen.modalFor = null;
      await s3.toggleQuoteInvoiced(42);
      t.check(q.invoiced === false,
        'an order with an unsettled shortfall cannot be invoiced -- the customer is not billed for what never left the shop');
      t.check(seen.modalFor === 42 && seen.fromInvoice === true,
        'the admin is asked to settle it instead, and told the invoice was what asked');
      t.check(seen.stockDeltas.length === 0, 'and no stock moves either');

      // Settled the other way: the shop says the full quantity went out.
      const kept = order();
      kept.pickShortfallAckAt = Date.now();
      data3.savedQuotes = [kept];
      seen.modalFor = null;
      await s3.toggleQuoteInvoiced(42);
      // 0165 (Sales round 1): the invoice itself is the server's; the console does not mark it here.
      t.check(seen.modalFor === null && kept.invoiced === false,
        'once settled, invoicing proceeds without asking again (to the server; the console never invoices for itself)');

      // Un-invoicing is never gated: it only ever reverses.
      const undo = order();
      undo.invoiced = true;
      data3.savedQuotes = [undo];
      seen.modalFor = null;
      await s3.toggleQuoteInvoiced(42);
      t.check(undo.invoiced === false && seen.modalFor === null,
        'and undoing an invoice is never blocked by a shortfall -- it can only ever give money back');

      /* ---------- 6. amending makes qty the truth --------------------- */
      /*
       * The amendment brings the order's own quantities down to what left
       * the shop, rather than teaching the total and the deduction to read
       * pickedQty. One number, so the two cannot disagree.
       */
      {
        const amended = order();
        t.check(s3.savedQuoteTotal(amended) === 210000, 'as picked short, the order still totals the full 210,000');

        s3.amendOrderToPickedQuantities(amended);
        t.check(amended.items[0].qty === 3, 'amending brings the line down to what was found');
        t.check(amended.items[1].qty === 2, 'and leaves a line that was picked in full alone');
        t.check(s3.savedQuoteTotal(amended) === 130000,
          `the invoice follows without touching savedQuoteTotal (${s3.savedQuoteTotal(amended)})`);
        t.check(!s3.orderHasPickShortfall(amended),
          'and the shortfall is gone by derivation, so there is no flag left to go stale');

        seen.stockDeltas = [];
        s3.applyQuoteStockDeduction(amended);
        const cement = seen.stockDeltas.find((d) => d.productId === 'P1');
        t.check(cement && cement.delta === -3,
          `the shelf gives up three, not five (${cement ? cement.delta : 'nothing deducted'})`);

        // The zero case, which is the one that would tempt a "just drop the
        // line" shortcut. Keeping it at 0 costs nothing either side and is
        // the only record the customer's copy carries that the item was
        // ordered and could not be supplied.
        const none = order();
        none.items[0].pickedQty = 0;
        s3.amendOrderToPickedQuantities(none);
        t.check(none.items.length === 2 && none.items[0].qty === 0,
          'an item with none found stays on the order at zero rather than vanishing from it');
        seen.stockDeltas = [];
        s3.applyQuoteStockDeduction(none);
        t.check(!seen.stockDeltas.some((d) => d.productId === 'P1'),
          'and takes nothing off the shelf');
        t.check(s3.savedQuoteTotal(none) === 10000, 'nor anything off the customer');
      }

      /* ---------- 7. what the board says ------------------------------ */
      {
        t.check(/3 of 5/.test(s3.pickShortfallLabel(order())),
          'the board names the numbers on the single-line case, which is usually the whole story');
        const none = order();
        none.items[0].pickedQty = 0;
        t.check(/none of the 5/.test(s3.pickShortfallLabel(none)),
          'and says "none" rather than "0 of 5", which reads as a missing figure');
        const two = order();
        two.items[1].pickStatus = 'short';
        two.items[1].pickedQty = 1;
        t.check(/2 items/.test(s3.pickShortfallLabel(two)), 'more than one line falls back to a count');
        t.check(s3.pickShortfallLabel({ items: [] }) === '', 'and a clean order says nothing at all');
      }
    }

    /* ---------- 8. the decision belongs to the pick that reported it -- */
    {
      const s4 = compileScope([
        ...MODEL,
        extractFunction(sharedJs, 'resetPickingProgress', 'shared-worker.js'),
      ], {}, [...MODEL_NAMES, 'resetPickingProgress']);

      const q4 = {
        pickShortfallAckAt: 1700000000000,
        items: [{ qty: 5, pickStatus: 'short', pickedQty: 3 }],
      };
      t.check(!s4.orderHasPickShortfall(q4), 'a settled shortfall stops flagging');
      s4.resetPickingProgress(q4);
      t.check(q4.pickShortfallAckAt === null,
        'but sending the order back for a re-pick un-settles it, so the next pick is judged on its own');
      t.check(q4.items[0].pickedQty === null && q4.items[0].pickStatus === null,
        'along with the numbers that decision was about');
    }

    /* ---------- 9. the console keeps the decision --------------------- */
    {
      // And the field has to be in the payload the admin app writes, or the
      // settlement lives only in that browser tab.
      const rows = extractFunction(indexHtml, 'buildSyncRows', 'index.html');
      t.check(/pickShortfallAckAt:/.test(rows),
        'the admin app persists the decision rather than holding it in memory');
    }

    /* ---------- 11b. only the controls act on the card ----------------- */
    /*
     * The whole focused card was the toggle: a tap on the photo, the name,
     * the quantity or the supplier marked the line picked. Survivable with
     * two states, not with three -- a stray tap on a card reading "3 of 5"
     * cleared it, and the next claimed all five.
     *
     * Reported from the shop floor, which is the only place a gesture like
     * this gets properly tested: a picker holding a phone in one hand, at a
     * shelf, is going to touch the card.
     */
    {
      const src = read('shared-worker.js');
      const handler = src.slice(src.indexOf("querySelectorAll('.wv-carousel-card-inner')"),
        src.indexOf('scrollend'));

      t.check(/if\(e\.target\.closest\('\[data-act="short"\]'\)\) promptPickedQty/.test(handler),
        'the corner control opens the quantity sheet');
      t.check(/else if\(e\.target\.closest\('\.wv-carousel-badge'\)\) toggleItemPickedAt/.test(handler),
        'the badge, and only the badge, marks a line picked');
      t.check(!/else toggleItemPickedAt/.test(handler),
        'there is no bare else, which is what made the rest of the card a pick button');

      // Navigation is not a decision: an unfocused card still centres.
      t.check(/if\(!card\.classList\.contains\('focused'\)\)\{ centerCarouselCard\(carousel, card, true\); return; \}/.test(handler),
        'and a card that is not focused is brought into view, changing nothing');

      // Both matched with closest(), so a tap landing on the icon inside a
      // button still counts as that button.
      t.check((handler.match(/e\.target\.closest\(/g) || []).length === 2,
        'both controls are matched by closest(), not by identity');
    }

    /* ---------- 12. money already taken that the order no longer wants -- */
    /*
     * "Bill for what was picked" moves the total down. If the customer has
     * already paid more than that, the difference is theirs -- and
     * invoiceBalanceDue() is Math.max(0, total - paid), so from that moment
     * it stops existing everywhere downstream: nothing due on the order, no
     * debt on the customer, and a prepay agent's prepayment reads as
     * settled. The clamp is right (nobody owes a negative amount) but it
     * leaves the app unable to say the money is owed back.
     *
     * A prepay agent is the routine case: they pay for five bags before the
     * pick starts and three leave the shop. So it is said at the decision,
     * while "Supplied in full anyway" -- the right answer whenever the goods
     * did go out and only the count was wrong -- is still on screen.
     */
    {
      const admin = read('index.html');

      t.check(/<p class="ow-pk-n" id="pickShortCredit" hidden><\/p>/.test(admin),
        'the modal has somewhere to say it, hidden until there is something to say');
      t.check(/const owed = paid - c\.picked\.total;/.test(admin),
        'which is what has been paid less what the amended order comes to');
      // Scoped to the line it guards. `if(owed > 0){` on its own also matches
      // the agent-prepayment path further up the file, so the bare pattern
      // passes even with this one's guard removed.
      /* AND ONLY AGAINST THE CHOICE THAT WOULD CREATE IT. The credit
         exists if the order is amended down; standing by the ordered
         quantities creates none, so saying it there is a warning about
         something that is not going to happen. */
      t.check(/if\(owed > 0 && pendingShortPick === 'picked'\)\{\s*[\r\n]+\s*creditEl\.textContent =/.test(admin),
        'and it only appears when that is money the shop would be holding');
      t.check(/creditEl\.hidden = true;/.test(admin),
        'and is hidden again otherwise, rather than left over from a previous order');

      // The clamp this is compensating for, so the reason stays pinned to
      // the thing that causes it.
      t.check(/function invoiceBalanceDue\(q\)\{\s*return Math\.max\(0, savedQuoteTotal\(q\) - \(Number\(q\.amountPaid\)\|\|0\)\);/.test(admin),
        'invoiceBalanceDue still clamps at zero, which is why nothing downstream reports it');

      // The boundary, over the four shapes an order arrives in.
      const owedBy = (paid, amendedTotal) => Math.max(0, paid - amendedTotal);
      t.check(owedBy(10000, 6000) === 4000, 'a prepaid order amended downward leaves a credit');
      t.check(owedBy(4000, 6000) === 0, 'one still part-paid leaves none -- they owe the balance');
      t.check(owedBy(6000, 6000) === 0, 'paying exactly the amended total leaves none');
      t.check(owedBy(0, 6000) === 0, 'and an unpaid order leaves none');

      // Oxide, not the amber the shortfall itself uses: the shortfall is a
      // decision to take, this is a consequence to carry away.
      t.check(/\.ow-pk-n\{[^}]*background:var\(--ow-oxide-soft\);color:var\(--ow-oxide-deep\);/.test(admin),
        'and it is coloured apart from the two choices above it');
    }

    process.exit(t.done() ? 1 : 0);
  })();
}
