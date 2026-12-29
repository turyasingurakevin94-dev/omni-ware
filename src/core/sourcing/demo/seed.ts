/*
 * The Sourcing sample day: Sat 17 Oct 2026, Mukasa Hardware, Moses signed in — the shared day of
 * docs/canvas/sourcing-agent/BRIEF.md ("Round 2" on: the day, in order; the five asks; prices per
 * supplier, 132 in all). The shop as it stood before 09:00, then the day's events (day.ts) run up to
 * the time asked for, through the same ops the demo's writes use (ops.ts).
 */
import { BRIAN, DENIS, ESTHER, FAITH, GRACE, MOSES, RUTH, people } from '../../demo/seed/people.ts';
import { at, dayOf } from '../../time.ts';
import type { Ask, Asker, Item, Member, Miss, PriceRow, SourcingBooks, Supplier, Tint } from '../types.ts';

export const DAY = '2026-10-17';
export const tb = (hm: string): number => at(DAY, hm);
const on = (day: string, hm: string): number => at(day, hm);

export const SUP = { namanve: 's-namanve', nakawa: 's-nakawa', kiseka: 's-kiseka', kiseka2: 's-kiseka2', owino: 's-owino', katwe: 's-katwe', ndeeba: 's-ndeeba' } as const;
export const AGENT = { peter: 'a-peter', aisha: 'a-aisha' } as const;
export const ASK = { crane: 'SRC-CRANE', hinge: 'SRC-HINGE', closer: 'SRC-CLOSER', valley: 'SRC-VALLEY', solar: 'SRC-SOLAR', spacers: 'SRC-SPACERS', cutter: 'SRC-CUTTER' } as const;
export const ITEM = { wallplug6: 'p-wall-plug-6-mm', cement: 'p-cement-50-kg', tororo: 'p-cement-tororo-50kg' } as const;

/** BRIEF "People": each face on its tint (Moses navy, Grace blue, Brian teal, Faith pink, Denis grey, Ruth indigo). */
const TINT: Record<string, Tint> = { [MOSES]: 'me', [GRACE]: 't0', [BRIAN]: 't2', [FAITH]: 't1', [DENIS]: 't4', [RUTH]: 't3', [ESTHER]: 't5' };
function team(): Member[] {
  return people().filter((m) => m.role !== 'driver' && m.id !== 'u-counter').map((m) => ({ ...m, tint: TINT[m.id] || m.tint, presence: m.id === MOSES ? 'on' : m.presence }));
}

function suppliers(): Supplier[] {
  const s = (id: string, name: string, place: string, phone: string): Supplier => ({ id, name, place, phone, whatsapp: true });
  return [
    s(SUP.namanve, 'Namanve Sheets', 'Namanve', '0772 205 118'), s(SUP.nakawa, 'Nakawa Cement Depot', 'Nakawa', '0772 418 903'),
    s(SUP.kiseka, 'Kiseka Steel', 'Kiseka', '0772 318 400'), s(SUP.kiseka2, 'Kiseka Steels', 'Kiseka', '0772 318 400'),
    s(SUP.owino, 'Owino Plumbing', 'Owino', '0772 410 220'), s(SUP.katwe, 'Katwe Fabricators', 'Katwe', '0782 554 017'),
    s(SUP.ndeeba, 'Ndeeba Timber Works', 'Ndeeba', '0703 662 905'),
  ];
}

const idOf = (name: string): string => 'p-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
const sizes = (kinds: string[], sz: string[]): string[] => kinds.flatMap((k) => sz.map((x) => `${k} ${x}`));

/** Each supplier's price list (BRIEF: Owino 38 · Namanve 31 · Katwe 22 · Ndeeba 16 · Kiseka Steel 14 + Steels 2 · Nakawa 9 = 132), by aisle. */
const LISTS: { sid: string; aisle: string; names: string[] }[] = [
  { sid: SUP.owino, aisle: 'Plumbing', names: ['PVC pipe 4 in', ...sizes(['PVC elbow', 'PVC tee', 'Gate valve', 'Bib tap', 'Pipe socket', 'Tank connector', 'Waste trap'], ['15 mm', '20 mm', '25 mm', '32 mm', '40 mm', '50 mm']).slice(0, 37)] },
  { sid: SUP.namanve, aisle: 'Roofing', names: ['Iron sheet G28', 'Ridge cap 3 m', 'Iron sheet G30', 'Iron sheet G32', 'Iron sheet G26', ...sizes(['Roofing nail'], ['2 in', '2.5 in', '3 in', '4 in', '5 in']), ...sizes(['Gutter'], ['2 m', '3 m', '4 m', '5 m', '6 m']), ...sizes(['Down pipe'], ['2 in', '3 in', '4 in', '5 in', '6 in']), ...sizes(['Gutter bracket'], ['4 in', '5 in', '6 in', '7 in', '8 in']), ...sizes(['Roof felt'], ['10 m', '15 m', '20 m']), ...sizes(['Barge board'], ['6 in', '8 in', '10 in'])] },
  { sid: SUP.katwe, aisle: 'Tools', names: ['Spirit level 600 mm', 'Spirit level 1200 mm', 'Claw hammer 16 oz', 'Claw hammer 20 oz', 'Pliers 8 in', 'Sandpaper 120'] },
  { sid: SUP.katwe, aisle: 'Tiles', names: ['Tile trowel 6 mm', 'Tile trowel 8 mm', 'Tile trowel 10 mm', 'Tile grout 1 kg', 'Tile grout 5 kg'] },
  { sid: SUP.katwe, aisle: 'Doors & locks', names: ['Pad lock 40 mm', 'Pad lock 50 mm', 'Mortice lock 3 lever', 'Door handle 5 in', 'Door handle 6 in'] },
  { sid: SUP.katwe, aisle: 'Paint & fillers', names: ['Paint brush 2 in', 'Paint brush 3 in', 'Paint brush 4 in', 'Paint roller 9 in', 'Masking tape 1 in', 'Masking tape 2 in'] },
  { sid: SUP.ndeeba, aisle: 'Timber', names: sizes(['Pine timber', 'Cypress timber', 'Plywood', 'Hardboard'], ['6 mm', '9 mm', '12 mm', '18 mm']) },
  { sid: SUP.kiseka, aisle: 'Steel', names: ['Y12 rebar 12 m', 'Y10 rebar 12 m', 'Y8 rebar 12 m', 'Y16 rebar 12 m', 'Binding wire 25 kg', 'Flat bar 25 mm'] },
  { sid: SUP.kiseka, aisle: 'Fixings', names: ['Wall plug 8 mm', 'Wall plug 10 mm', 'Wall plug 12 mm', 'Plug anchor 8 mm', 'Plug anchor 10 mm'] },
  { sid: SUP.kiseka, aisle: 'Doors & locks', names: ['Butt hinge 3 in', 'Butt hinge 4 in', 'Tower bolt 4 in'] },
  { sid: SUP.kiseka2, aisle: 'Steel', names: ['Y12 rebar 12 m', 'Y10 rebar 12 m'] },
  { sid: SUP.nakawa, aisle: 'Cement', names: ['Cement 50 kg', 'Cement Tororo 50kg', 'Cement 25 kg', 'Lime 25 kg', 'Sand 1 tonne', 'Hardcore 1 tonne', 'Ballast 1 tonne', 'Hollow brick 6 in', 'Hollow brick 4 in'] },
];

/** Items we sell that no supplier prices here (BRIEF: Wall plug 6 mm in Furniture, 12 of 14 like it in Fixings: the 12 plugs and
 * anchors and the two wall tiles; no "Ball valve" here, which match.ts near() reads as like "Wall"). */
const OTHER: [string, string, number][] = [
  ['Wall plug 6 mm', 'Furniture', 140], ['Plug anchor 6 mm', 'Fixings', 60], ['Nylon plug 6 mm', 'Fixings', 0], ['Nylon plug 8 mm', 'Fixings', 0], ['Nylon plug 10 mm', 'Fixings', 0],
  ['Frame plug 8 mm', 'Fixings', 0], ['Frame plug 10 mm', 'Fixings', 0], ['Spring toggle plug 8 mm', 'Fixings', 0], ['Wall tile 30 cm', 'Tiles', 0], ['Wall tile 60 cm', 'Tiles', 0],
  ['Tile spacers 3 mm', 'Tiles', 80], ['Solar floodlight 100 W', 'Electrical', 3],
];

/** Today's share, oldest first (BRIEF: Cement 41 d, Y12 26 d, Y10 23 d, PVC 21 d; Namanve's two): price, age in days. */
const DUE: Record<string, [number, number]> = {
  'Cement 50 kg': [34000, 41], 'Iron sheet G28': [38000, 31], 'Ridge cap 3 m': [24000, 28], 'Y12 rebar 12 m': [42000, 26], 'Y10 rebar 12 m': [31000, 23], 'PVC pipe 4 in': [45000, 21],
};
/** Steel people know the price of: a thicker bar never costs less than a thin one. */
const COST: Record<string, number> = { 'Y8 rebar 12 m': 19500, 'Y16 rebar 12 m': 76000, 'Binding wire 25 kg': 140000, 'Cement 25 kg': 18500 };
const STOCK: Record<string, number> = { 'Cement 50 kg': 60, 'Iron sheet G28': 120, 'Y12 rebar 12 m': 40 };

function catalogue(now: number): { items: Item[]; prices: PriceRow[] } {
  const items = new Map<string, Item>();
  const prices: PriceRow[] = [];
  let n = 0;
  LISTS.forEach((l) => l.names.forEach((name, i) => {
    const id = idOf(name);
    if (!items.has(id)) items.set(id, { id, name, aisle: l.aisle, stock: STOCK[name] || 0 });
    const due = l.sid !== SUP.kiseka2 ? DUE[name] : undefined;
    const age = due ? due[1] : 3 + ((i * 7) % 15);
    prices.push({
      id: 'pr-' + ++n, productId: id, item: name, supplierId: l.sid, cost: due ? due[0] : COST[name] || 2000 + ((n * 1373) % 60) * 500, unit: 'pc',
      day: dayOf(now - age * 86400000), source: 'manual', inDemand: !!due,
    });
  }));
  OTHER.forEach(([name, aisle, stock]) => items.set(idOf(name), { id: idOf(name), name, aisle, stock }));
  return { items: [...items.values()], prices };
}

function asker(b: { team: Member[]; agents: SourcingBooks['agents'] }, by: string, x: Partial<Asker> & { at: number }): Asker {
  const ag = b.agents.find((a) => a.id === by), m = b.team.find((p) => p.id === by);
  const kind: Asker['kind'] = ag ? 'agent' : m && m.role === 'buyer' ? 'buyer' : by === MOSES ? 'me' : 'sales';
  const who = ag || m;
  return { kind, by, name: who ? who.name : by, initials: who ? who.initials : '?', tint: who ? who.tint : 'n', client: null, customerId: null, orderId: null, qty: null, ...x };
}

function ask(x: Partial<Ask> & { id: string; name: string; createdAt: number }): Ask {
  return {
    qty: null, unit: 'pc', status: 'asked', stageAt: x.createdAt, listedAt: null, dropped: null, productId: null, image: null, askers: [], quotes: [], like: [],
    clientWaits: null, rival: null, seen: false, hold: null, idea: null, aisle: null, agentAsk: null, ...x,
  };
}
const q = (supplierId: string, askedAt: number, price: number | null = null, answeredAt: number | null = null, unit = 'pc') =>
  ({ supplierId, askedAt, price, unit, packUnit: '', packQty: 0, answeredAt, no: false });

/** The asker's photo (Grace's and Aisha's, Decide p2 "Photo 1"); the demo has no image store. */
const PHOTO = 'demo:photo';

/** The asks before 09:00 (BRIEF "Requests"); Valley flashing comes at 09:05 (day.ts). */
function asks(b: { team: Member[]; agents: SourcingBooks['agents'] }): Ask[] {
  const mon = '2026-10-12', tue = '2026-10-13', wed = '2026-10-14', thu = '2026-10-15';
  return [
    ask({ id: ASK.crane, name: 'Crane filler 20 L', qty: 4, unit: 'tins', createdAt: tb('8:40'), like: [SUP.owino, SUP.katwe], aisle: 'Paint & fillers', image: PHOTO,
      askers: [asker(b, GRACE, { client: 'Kato Construction', customerId: 'c-kato', orderId: 550, qty: 4, at: tb('8:40') })] }),
    ask({ id: ASK.hinge, name: 'Butterfly hinge 4 in', qty: 20, unit: 'pairs', createdAt: tb('8:50'), like: [SUP.kiseka, SUP.katwe], agentAsk: 'ar-12',
      askers: [asker(b, AGENT.peter, { client: 'Nansana Hardware', qty: 20, at: tb('8:50') })] }),
    ask({ id: ASK.closer, name: 'Door closer medium', qty: 2, unit: 'pcs', createdAt: on(mon, '15:10'), status: 'priced', stageAt: on(tue, '14:00'), rival: 110000, aisle: 'Doors & locks', image: PHOTO,
      like: [SUP.katwe, SUP.kiseka], askers: [asker(b, AGENT.aisha, { client: 'Lubowa Builders', qty: 2, at: on(mon, '15:10') })],
      quotes: [q(SUP.katwe, on(mon, '15:30'), 85000, on(tue, '11:20')), q(SUP.kiseka, on(mon, '15:32'), 92000, on(tue, '14:00'))] }),
    ask({ id: ASK.solar, name: 'Solar floodlight 100 W', qty: 3, createdAt: on('2026-10-13', '9:00'), status: 'listed', listedAt: on(thu, '11:05'), productId: idOf('Solar floodlight 100 W'),
      askers: [asker(b, FAITH, { client: 'Ggaba Stores', qty: 3, at: on('2026-10-13', '9:00') })], quotes: [q(SUP.katwe, on('2026-10-13', '9:30'), 62000, on('2026-10-14', '10:00'))] }),
    ask({ id: ASK.spacers, name: 'Tile spacers 3 mm', qty: 80, createdAt: on(mon, '10:00'), status: 'listed', listedAt: on(wed, '16:40'), productId: idOf('Tile spacers 3 mm'),
      askers: [asker(b, BRIAN, { client: 'a walk-in', qty: 80, at: on(mon, '10:00') })], quotes: [q(SUP.katwe, on(mon, '10:30'), 4500, on(tue, '9:00'))] }),
    ask({ id: ASK.cutter, name: 'Tile cutter 600 mm', createdAt: on(wed, '15:20'), status: 'priced', stageAt: on(wed, '16:10'), seen: true, like: [SUP.katwe],
      askers: [asker(b, MOSES, { at: on(wed, '15:20') })], quotes: [q(SUP.katwe, on(wed, '15:30'), 210000, on(wed, '16:10'))] }),
  ];
}

/** BRIEF "Searches that found nothing": rawl plug 6 (5 this week) and pvc glue (Grace twice; the website's 3rd at 17:36, day.ts). */
function misses(): Miss[] {
  const m = (id: string, words: string, source: Miss['source'], by: string | null, at0: number): Miss =>
    ({ id, words, norm: words.toLowerCase(), source, by, client: null, at: at0 });
  return [
    m('m1', 'rawl plug 6', 'sales', GRACE, on('2026-10-12', '10:12')), m('m2', 'rawl plug 6mm', 'sales', BRIAN, on('2026-10-14', '11:40')),
    m('m3', 'rawlplug 6', 'agent', AGENT.peter, on('2026-10-14', '15:05')), m('m4', 'rawl plugs 6', 'sales', FAITH, on('2026-10-16', '9:30')),
    m('m5', 'rawl plug 6', 'web', null, tb('8:30')),
    m('m6', 'pvc glue', 'sales', GRACE, on('2026-10-13', '12:00')), m('m7', 'pvc glue', 'sales', GRACE, on('2026-10-15', '16:20')),
  ];
}

/** The shop just before 09:00. */
export function base(now: number): SourcingBooks {
  const t = team();
  const agents = [
    { id: AGENT.peter, name: 'Peter Sserwadda', initials: 'PS', tint: 't5' as Tint },
    { id: AGENT.aisha, name: 'Aisha Namutebi', initials: 'AN', tint: 't6' as Tint },
  ];
  const { items, prices } = catalogue(now);
  return {
    me: t.find((m) => m.id === MOSES) as Member, team: t, agents, asks: asks({ team: t, agents }), suppliers: suppliers(), prices, items,
    clients: [{ id: 'c-kato', name: 'Kato Construction', sellerId: GRACE, orderId: 550 }, { id: 'c-lubowa', name: 'Lubowa Builders', sellerId: BRIAN, orderId: null }, { id: 'c-ggaba', name: 'Ggaba Stores', sellerId: FAITH, orderId: null }, { id: 'c-mukono', name: 'Mukono Roofing', sellerId: BRIAN, orderId: 556 }],
    misses: misses(), mutes: [], names: [], twins: [], keptApart: [],
    fixes: [
      { id: 'h-twin', supplierId: SUP.nakawa, by: DENIS, at: on('2026-10-16', '15:40'), fixes: [{ field: 'same', was: 'Cement Tororo 50kg', now: 'Cement 50 kg', productId: ITEM.cement, otherId: ITEM.tororo, note: '20 bags bought while 60 sat on the shelf' }] },
      { id: 'h-owino', supplierId: SUP.owino, by: DENIS, at: tb('8:20'), fixes: [{ field: 'phone', was: '0772 410 220', now: '0701 410 220' }] },
    ],
    perDay: 6, staleDays: 20, pricesAsked: {}, apps: null, said: [], savedAt: now,
  };
}
