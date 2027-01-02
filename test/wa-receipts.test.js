#!/usr/bin/env node
'use strict';
/*
 * Messages → WhatsApp in the console, without the assistant (removed: Kevin, 2 Jan 2027, "remove"). What is left: the reply is
 * the owner's own words or the priced lines read from the catalogue, an order made from a chat, and the receipt and price
 * list that go out as pictures with a text twin.
 *
 * Run: node test/wa-receipts.test.js   (or: npm test)
 */
const fs = require('fs'), path = require('path');
const { ROOT, read, extractFunction, compileScope, createReporter } = require('./_extract');

const t = createReporter('whatsapp receipts');
const app = read('index.html');

/* ---------- 1. no assistant ------------------------------------------- */
t.check(!fs.existsSync(path.join(ROOT, 'api')) && !/\/api\//.test(read('vercel.json')) && !/functions/.test(read('vercel.json')), 'no server function of ours is left on Vercel');
t.check(!/wa_ai_|aiDrafts|aiBusy|waDraftReply|wa-draft|Draft with the assistant/.test(app) && !/anthropic/i.test(read('package.json')), 'no assistant button, no call to one, no library for it');

/* ---------- 2. the composer and an order from a chat ------------------ */
{
  t.check(/const suggested = waInbox\.priceDoc\[convId\] \? WA_PRICE_CALL\s*\n\s*: asText && waInbox\.priceTwin && waInbox\.priceTwin\[convId\] \? waInbox\.priceTwin\[convId\]\s*\n\s*: null;/.test(app)
    && /waInbox\.drafts\[convId\] = suggested;/.test(app), 'the composer fills from the catalogue, or not at all');
  /* And the words the call to action REPLACED are not lost -- they are
     the twin held with the document, so a customer whose phone cannot
     show the picture still gets every price. */
  t.check(/const twin = wanted \? waQuoteText\(doc\)/.test(app)
    && /waInbox\.priceDoc\[convId\] = \{ wamid: lastIn\.wamid, doc, twin \};/.test(app)
    && /waSendDocImage\(held\.doc, words, held\.twin\);/.test(app),
    'and the priced lines it replaced ride along as the picture\'s text twin');
  const createFn = (/async function waCreateOrderFromChat\(order\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  t.check(/q\.originWa = true; q\.waConversationId = conv\.id;/.test(createFn),
    'stamped WhatsApp-born, so the insights count it like a webhook cart order');
  t.check(/await waSendDocImage\(receipt, 'Order ' \+ res\.invoice \+ ' — we are preparing it\.', waOrderReceiptText\(receipt\)\)/.test(createFn)
    && !/d\.text/.test(createFn),
    'and the confirmation is the code-composed receipt, order number in the caption — never the model\'s pre-order prose');
  t.check(/toConfirm: \(d\.order\.unpriced\|\|\[\]\)/.test(createFn)
    && /notFound: \(d\.order\.unmatched\|\|\[\]\)/.test(createFn)
    && /quote by hand and follow up/.test(createFn),
    'the leftovers ride the receipt AND come back to the owner as a toast — the card that held them dies with the draft');
  t.check(/waInbox\.creating = true/.test(createFn) && /waInbox\.creating = false/.test(createFn)
    && /\|\| waInbox\.creating\) return;/.test(createFn),
    'a double-tap on Create order cannot make two orders');
}

/* ---------- 7b. the receipt twins: what actually confirms ------------- */
/*
 * The owner's complaint, verbatim: the order details "written in sort
 * of a sentence", no total, and a confirm-ask AFTER the customer had
 * already committed. The confirmation is now composed by code from the
 * created order — a drawn receipt image with a plain-text twin — so
 * those three failures are pinned here against both twins.
 */
{
  let R = null; let rErr = null;
  try {
    R = compileScope([extractFunction(app, 'waOrderReceiptText', 'index.html')], {}, ['waOrderReceiptText']);
  } catch (e) { rErr = e; }
  t.check(!!R, `waOrderReceiptText compiles alone${rErr ? ` (${rErr.message})` : ''}`);
  if (R) {
    const text = R.waOrderReceiptText({ invoice: 'INV-0238',
      lines: [
        { qty: 5, unit: 'pc', name: 'Soft Close Half Bend', price: 265000, amount: 1325000 },
        { qty: 1, unit: 'Ctn', name: 'Super Stick', price: 480000, amount: 480000 },
      ],
      total: 1805000 });
    const rows = text.split('\n');
    t.check(rows[0] === 'Order *INV-0238* — received.',
      `the receipt opens with the order number, as a fact (got ${JSON.stringify(rows[0])})`);
    t.check(rows[1] === '*5* pc Soft Close Half Bend @ 265,000 — *UGX 1,325,000*',
      `one line per item — qty, name, rate, amount — never a sentence (got ${JSON.stringify(rows[1])})`);
    t.check(rows[2] === '*1* Ctn Super Stick — *UGX 480,000*',
      `a single unit skips the redundant rate (got ${JSON.stringify(rows[2])})`);
    t.check(rows[3] === 'TOTAL *UGX 1,805,000*',
      `the total the owner asked for, bolded (got ${JSON.stringify(rows[3])})`);
    t.check(rows[4] === 'We are preparing your order — thank you.',
      'and it closes as a done deal');
    t.check(!/confirm/i.test(text),
      'a fully-priced receipt has no "confirm" in it at all — the customer already committed');

    /* The INV-0241 silence, pinned dead: three items asked, one priced,
       and the receipt said NOTHING about the other two. What the order
       cannot carry yet is named under the total — and still no ask. */
    const withLeft = R.waOrderReceiptText({ invoice: 'INV-0241',
      lines: [{ qty: 5, unit: 'Bag', name: 'SAHARA Filler', price: 35000, amount: 175000 }],
      total: 175000,
      toConfirm: [{ name: 'GYPSUM Channels C Channel', qty: 2 }],
      notFound: ['flying elephant'] });
    const lrows = withLeft.split('\n');
    t.check(lrows[2] === 'TOTAL *UGX 175,000*'
      && lrows[3] === '*2*× GYPSUM Channels C Channel — price to confirm, we will send it',
      `an unpriced ask is NAMED under the total, with its quantity (got ${JSON.stringify(lrows[3])})`);
    t.check(lrows[4] === '"flying elephant" — we are checking on this one',
      'and an unmatched ask is named too, never silently dropped');
    t.check(lrows[lrows.length - 1] === 'We are preparing your order — thank you.'
      && !/Confirm and/.test(withLeft) && !/\?/.test(withLeft),
      'still closing as a done deal — a note about pending prices is never a confirm-ask');
  }

  const draw = (/function waDrawOrderReceipt\(canvas, receipt\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  t.check(/'QTY'/.test(draw) && /'ITEM'/.test(draw) && /'RATE'/.test(draw) && /'AMOUNT'/.test(draw),
    'the image twin is a real table — the agents-app renderer, adapted');
  t.check(/'ORDER RECEIVED'/.test(draw) && /'TOTAL'/.test(draw) && /'UGX ' \+ f\(receipt\.total\)/.test(draw),
    'headed as an order and closed with an emphasized total');
  t.check(/'QUOTATION'/.test(draw)
    && /'We will confirm availability and get back to you\.'/.test(draw),
    'and the same renderer heads the QUOTE, closing with the availability promise instead of the preparing line');
  t.check(/c\.scale\(2, 2\)/.test(draw),
    'oversampled 2× so WhatsApp compression cannot blur the figures');
  t.check(/'STILL TO CONFIRM'/.test(draw) && /extras\.length \? 34 \+ extras\.length\*20/.test(draw),
    'the image twin carries the leftovers block too, with the height to hold it');
  t.check(!!draw && !/(cost|margin|profit|supplier|debt)/i.test(draw),
    'nothing beyond the agreed order is in reach of the renderer — the waDrawStatus law');

  const up = (/async function waUploadReceiptBlob\(blob\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  t.check(/receipts\/\$\{crypto\.randomUUID\(\)\}\.png/.test(up) && /contentType: 'image\/png'/.test(up),
    'stored as PNG under the shop\'s receipts/ folder — sharp text, invisible to the media library');

  const chain = (/async function waSendDocImage\(receipt, caption, textTwin\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  t.check(/waUploadReceiptBlob\(blob\)/.test(chain) && /action: 'send-image'/.test(chain),
    'the image road: render, upload, then wa-send\'s send-image action — ONE road for both documents');
  t.check(/if\(!sentImage\)\{[\s\S]*?await waSendReply\(textTwin\);[\s\S]*?return;/.test(chain),
    'ANY miss on the image road — including a wa-send deployed before send-image existed — sends the text twin through the composer door');
  /* The first live test fell back and nothing said why. The miss keeps
     its reason — the server's own error body, excavated the way
     waSendReply does — and the OWNER gets it as a toast. Never the
     customer: the text twin is code-composed before the road is tried. */
  t.check(/error\.context\.json\(\)/.test(chain)
    && /toast\('Sent as text — the image could not go: ' \+ why, 10000\)/.test(chain),
    'a fallback names its reason to the owner — a silent miss cannot be diagnosed');
  t.check(!/waSendReply\([^)]*why/.test(chain),
    'and the reason never rides a message to the customer');
  t.check(!/uploadProductImageBlob/.test(chain) && !!up && !/uploadProductImageBlob/.test(up),
    'and never through the product-photo road, which would JPEG the text and index the receipt');
}

/* ---------- 7c. the quotation: an offer, not an operation -------------- */
/*
 * The owner's complaint, verbatim: the draft told a customer
 * "(to order)" — the shop's operations — and the quote should be "some
 * sort of quotation with total" as an IMAGE, warning "let's confirm
 * availability and get back to you". So the quote is the same drawn
 * document as the receipt, headed QUOTATION, and availability words
 * cannot appear on it because nothing on this road knows them.
 */
{
  let Q = null; let qErr = null;
  try {
    Q = compileScope([extractFunction(app, 'waQuoteText', 'index.html')], {}, ['waQuoteText']);
  } catch (e) { qErr = e; }
  t.check(!!Q, `waQuoteText compiles alone${qErr ? ` (${qErr.message})` : ''}`);
  if (Q) {
    const qt = Q.waQuoteText({
      lines: [
        { qty: 5, unit: 'Bag', name: 'SAHARA Filler', price: 35000, amount: 175000 },
        { qty: 3, unit: 'Box', name: 'Black Screws', price: 15500, amount: 46500 },
      ],
      total: 221500,
      toConfirm: [{ name: 'GYPSUM Channels F Channel', qty: 2 }],
      notFound: [] });
    const qrows = qt.split('\n');
    t.check(qrows[0] === 'Your quotation:' && qrows[3] === 'TOTAL *UGX 221,500*',
      `the quote twin opens as an offer and still totals (got ${JSON.stringify([qrows[0], qrows[3]])})`);
    t.check(qrows[4] === '*2*× GYPSUM Channels F Channel — price to confirm',
      'unpriced asks are named on the quote too');
    t.check(qrows[qrows.length - 1] === 'We will confirm availability and get back to you.',
      'closing with the availability promise — the shop confirms, the quote never guesses');
    t.check(!/in stock|to order|preparing|Order \*/.test(qt),
      'no availability words, no order claims — a quotation is only prices');
  }
}

process.exit(t.done() ? 1 : 0);
