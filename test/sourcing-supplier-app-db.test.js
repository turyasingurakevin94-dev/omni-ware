#!/usr/bin/env node
'use strict';
/*
 * The Sourcing app's side of the supplier's own app, on a database holding every migration (0199): the real reads
 * (read.ts, rows.ts, said.ts) and writes (app.ts, write.ts) as Moses, with grants and row security in force.
 * What he reads, each answer, the item listed from an offer, the ask by push and the links; and who was pushed what.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/sourcing-supplier-app-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('Sourcing and the supplier app on a real database (0199)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so this is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const DB = `ow_sourcing_app_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', MOSES = '00000000-0000-0000-0000-000000000011';
let clock = Date.parse('2026-10-17T09:30:00+03:00');
Date.now = () => clock;
const { readRaw } = require('../src/core/sourcing/supabase/read.ts');
const { booksOf } = require('../src/core/sourcing/supabase/rows.ts');
const A = require('../src/core/sourcing/supabase/app.ts');
const { share, dueFor } = require('../src/core/sourcing/prices.ts');
const { takesAsks, appState } = require('../src/core/sourcing/said.ts');

const eq = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };

(async () => {
  eq(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB), root = (sql) => db.ask(sql);
  try {
    await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'supplier-day-shop.sql'), 'utf8'));
    const sb = D.client(db, { [MOSES]: 'u11@sample.test' });
    sb.who.id = MOSES;
    const s = { userId: MOSES, shopId: S, shopName: 'Mukasa Hardware', name: 'Moses Lubega', role: 'sourcing', tasks: [] };
    const read = async () => { const raw = await readRaw(sb, s, clock); return { raw, b: booksOf(raw) }; };
    const pushes = async (from) => JSON.parse(await root(`select coalesce(json_agg(json_build_array(kind, title, body, to_supplier) order by id), '[]') from push_outbox where id > ${from}`));
    const mark = async () => Number(await root('select coalesce(max(id), 0) from push_outbox'));
    const refuses = async (p, msg, has) => { try { await p; t.check(false, `${msg}: it went through`); } catch (e) { t.check(e.message.includes(has), `${msg} (${e.message})`); } };

    // Two suppliers' words: a new price with a further step, and an item nobody lists.
    await root(`insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', 'S1', '700000201')`);
    await root(`insert into supplier_proposals (shop_id, supplier_id, kind, price_id, product_id, payload) values
      ('${S}', 'S1', 'price', 304, 'P3', '{"unitPrice": 43000, "was": 41000, "said": {"price": 43000}, "lines": [{"label": "from 10", "qty": 10, "price": 42000}]}'),
      ('${S}', 'S1', 'price', 302, 'P1', '{"unitPrice": 30000, "was": 29000, "said": {"price": 30000}, "lines": []}'),
      ('${S}', 'S1', 'new', null, null, '{"name": "Flashing 3 m", "lines": [{"label": "", "qty": 1, "price": 21000}]}'),
      ('${S}', 'S1', 'new', null, null, '{"name": "Chalk line", "lines": [{"label": "", "qty": 1, "price": 9000}]}')`);
    let { raw, b } = await read();
    eq(b.said.map((x) => [x.kind, x.item, x.was, x.price, x.steps]), [
      ['price', 'Valley gutter 2.4 m', 41000, 43000, [{ qty: 10, price: 42000 }]], ['price', 'Iron sheet · 2', 29000, 30000, []],
      ['new', 'Flashing 3 m', null, 21000, []], ['new', 'Chalk line', null, 9000, []]], 'what they said is read: was, new, the further step, the offers');
    eq([appState(b, 'S1', clock), appState(b, 'S2', clock), takesAsks(b, 'S2')], ['none', 'in', false], 'who is in the app is read; one with no pushes is still asked by WhatsApp');
    const gutter = b.said[0].id, sheet = b.said[1].id, flashing = b.said[2].id, chalk = b.said[3].id;

    await A.decide(sb, [gutter], true);
    ({ raw, b } = await read());
    const row = b.prices.find((r) => r.id === '304');
    eq([row.cost, row.day, row.source], [43000, '2026-10-17', 'confirmed'], 'Save: their price is on the list, dated today');
    t.check(share(b, clock).done >= 1, 'and counts in today’s share');
    await A.decide(sb, [gutter], true);
    t.check(true, 'Save sent twice is one answer');
    await refuses(A.decide(sb, [gutter], false), 'Keep old after someone saved it is refused', 'answered it already');
    await A.decide(sb, [sheet], false);
    eq((await read()).b.prices.find((r) => r.id === '302').cost, 29000, 'Keep old leaves the price');

    // An offer listed, then the same try again.
    ({ raw, b } = await read());
    let from = await mark();
    const form = { name: 'Flashing 3 m', aisle: 'Roofing', hold: 'stock', idea: 12 };
    await A.listOffer(sb, s, raw, b, flashing, form, clock);
    const sent = await pushes(from);
    eq(sent.filter((x) => x[0] === 'supplier.answered' || /listed/i.test(x[1])).length, 1, `they hear Listed once (${JSON.stringify(sent)})`);
    eq(sent.filter((x) => x[0] === 'markup.new').length, 1, 'Ruth hears of a new item to price once');
    ({ raw, b } = await read());
    const item = b.items.find((p) => p.name === 'Flashing 3 m'), lead = b.asks.find((a) => a.name === 'Flashing 3 m');
    eq([item && item.aisle, b.prices.filter((r) => item && r.productId === item.id).map((r) => [r.supplierId, r.cost])], ['Roofing', [['S1', 21000]]], 'the item is on the list with their price');
    eq([lead && lead.status, lead && lead.productId === item.id, b.said.some((x) => x.id === flashing)], ['listed', true, false], 'it is an ask Listed this week, and the offer is answered');

    // The signal goes after the item is written: the next try finishes the first.
    const real = sb.rpc;
    sb.rpc = (fn, args) => (fn === 'decide_supplier_price' ? Promise.reject(new TypeError('Failed to fetch')) : real(fn, args));
    await A.listOffer(sb, s, raw, b, chalk, { ...form, name: 'Chalk line' }, clock).catch(() => null);
    sb.rpc = real;
    ({ raw, b } = await read());
    await A.listOffer(sb, s, raw, b, chalk, { ...form, name: 'Chalk line' }, clock);
    ({ raw, b } = await read());
    eq([b.items.filter((p) => p.name === 'Chalk line').length, b.asks.filter((a) => a.name === 'Chalk line').length, b.said.length], [1, 1, 0], 'a List cut off half way and tried again lists it once');

    // An offer with its photo and a price for each size (0220) is listed with all of it.
    const PIC = `https://x/storage/v1/object/public/product-images/${S}/offer-1.jpg`;
    await root(`insert into supplier_proposals (shop_id, supplier_id, kind, payload) values ('${S}', 'S1', 'new', '${JSON.stringify({ name: 'Garden hose', photo: PIC, lines: [{ label: '15 m', qty: 1, price: 25000 }], attrs: [{ name: 'Size', values: ['15 m', '30 m'] }], typed: { price: 25000, unit: 'Roll' },
      quote: { tiers: [], unit: 'Roll', packUnit: '', packQty: 0, via: 'supplier', variantOverrides: [[{ minQty: 1, price: 25000 }], [{ minQty: 1, price: 45000 }]], packOverrides: [{ unit: 'Roll', packUnit: '', packQty: 0 }, { unit: 'Roll', packUnit: '', packQty: 0 }] } })}')`);
    ({ raw, b } = await read());
    eq([b.said[0].offer.sizes, b.said[0].offer.photo === PIC, b.said[0].offer.quote.sizes.map((x) => [x.price, x.unit])], [['15 m', '30 m'], true, [[25000, 'Roll'], [45000, 'Roll']]], 'an offer is read with its photo and sizes');
    await A.listOffer(sb, s, raw, b, b.said[0].id, { ...form, name: 'Garden hose' }, clock);
    ({ raw, b } = await read());
    const hose = raw.products.find((p) => p.name === 'Garden hose');
    eq([hose.type, hose.image === PIC, hose.variants.map((v) => v.combo.Size), raw.prices.filter((r) => r.product_id === hose.id).map((r) => [String(r.variant_idx), Number(r.retail), r.unit]).sort(), b.said.length], ['variable', true, ['15 m', '30 m'], [['0', 25000, 'Roll'], ['1', 45000, 'Roll']], 0], 'listed: the photo, both sizes, each with its price');

    // Cheaper for more (0223): read beside the price, and on the list as a further tier.
    await root(`insert into supplier_proposals (shop_id, supplier_id, kind, payload) values ('${S}', 'S1', 'new', '${JSON.stringify({ name: 'Binding wire', lines: [{ label: '', qty: 1, price: 1500 }], typed: { price: 45000, unit: 'Roll', more: [{ from: 10, price: 42000 }] },
      quote: { unit: 'Kg', packUnit: 'Roll', packQty: 30, via: 'supplier', tiers: [{ minQty: 30, price: 1500 }, { minQty: 300, price: 1400 }] } })}')`);
    ({ raw, b } = await read());
    eq([b.said[0].offer.quote.more, b.said[0].offer.typed.more], [[{ qty: 300, price: 1400 }], [{ from: 10, price: 42000 }]], 'an offer says what it costs for more');
    await A.listOffer(sb, s, raw, b, b.said[0].id, { ...form, name: 'Binding wire' }, clock);
    ({ raw, b } = await read());
    const wire = raw.prices.find((r) => r.product_id === raw.products.find((p) => p.name === 'Binding wire').id);
    eq([Number(wire.wholesale), wire.retail, Number(wire.pack_qty), wire.tiers.map((x) => [x.minQty, x.price])], [1500, null, 30, [[30, 1500], [300, 1400]]], 'listed: the price, and the cheaper one from that many on');

    // Changed by the supplier while the List sheet was open (0224): the old figures are never listed.
    await root(`insert into supplier_proposals (shop_id, supplier_id, kind, payload) values ('${S}', 'S1', 'new', '{"name": "Chisel", "lines": [{"label": "", "qty": 1, "price": 8000}]}')`);
    ({ raw, b } = await read());
    const chisel = b.said.find((x) => x.item === 'Chisel').id;
    await root(`update supplier_proposals set created_at = created_at + interval '1 minute' where id = ${chisel}`);
    await refuses(A.listOffer(sb, s, raw, b, chisel, { ...form, name: 'Chisel' }, clock), 'an offer changed meanwhile is not listed at its old price', 'They changed it');
    await root(`delete from supplier_proposals where id = ${chisel}`);

    // One they said no to on another phone is not listed.
    await root(`insert into supplier_proposals (shop_id, supplier_id, kind, payload) values ('${S}', 'S1', 'new', '{"name": "Spirit level", "lines": [{"label": "", "qty": 1, "price": 30000}]}')`);
    ({ raw, b } = await read());
    const level = b.said[0].id;
    await A.decide(sb, [level], false);
    await refuses(A.listOffer(sb, s, raw, b, level, { ...form, name: 'Spirit level' }, clock), 'an offer refused on another phone is not listed', 'answered it already');
    eq((await read()).b.items.some((p) => p.name === 'Spirit level'), false, 'and no item was made');

    // Links.
    const link = await A.appLink(sb, s, b, 'S1');
    t.check(link.phone === '256700000201' && /^[A-Za-z0-9_-]{16,}$/.test(link.code) && link.expiresAt > clock, 'Invite gives a link, their number and until when');
    ({ raw, b } = await read());
    eq(appState(b, 'S1', clock), 'invited', 'they are then Invited');
    t.check(!JSON.stringify([raw.apps, b]).includes(link.code), 'the link is in nothing the app reads or keeps');
    const again = await A.appLink(sb, s, b, 'S2');
    t.check(again.code !== link.code && again.phone === '256700000202', 'New link for one who has joined');
    await refuses(A.appLink(sb, s, b, 'S5'), 'no phone on file: the server’s own words', 'phone');

    // Prices due, asked in the app: one push, and not again inside half an hour.
    await root(`update prices set date = '2026-08-01', confirmed_via = null where supplier_id = 'S2'`);
    ({ raw, b } = await read());
    const due = dueFor(b, clock, 'S2').length;
    from = await mark();
    await A.askPrices(sb, s, b, 'S2', clock);
    const asked = Number(await root(`select count(*) from prices where supplier_id = 'S2' and last_asked_at is not null`));
    const got = await pushes(from);
    t.check(due > 0 && asked === due && got.length === 1, `${due} due, ${asked} asked, one push (${JSON.stringify(got)})`);
    from = await mark();
    await A.askPrices(sb, s, { ...b, pricesAsked: { S2: clock - 60000 } }, 'S2', clock);
    eq(await pushes(from), [], 'asked again a minute later: nothing more is sent');
  } catch (e) { t.check(false, 'the run stopped: ' + (e && e.stack || e)); } finally { db.end(); D.drop(conn, DB); }
  process.exit(t.done() ? 1 : 0);
})();
