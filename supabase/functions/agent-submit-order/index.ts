// Creates an agent-originated order. This does NOT run as a plain
// client-side insert (even though agents' own RLS policy would technically
// allow one) because RLS only controls which ROWS an agent can touch, not
// whether the VALUES inside are honest -- a client-side insert would let a
// tampered request declare an artificially low price for what the agent
// actually owes the shop. Every item's floor price is recomputed here,
// server-side, from live data, the same way agent-catalog computes it --
// the client's own idea of the floor price is never trusted, only used as
// a display figure earlier in the flow.
//
// The pricing helpers below are deliberately duplicated verbatim in
// agent-catalog rather than imported from a shared file -- these functions
// are deployed by pasting one file at a time into the Supabase Dashboard,
// which has no way to pull in a second file, so a shared-module import
// would silently fail to deploy. If either copy ever needs to change,
// change both.
//
// The shop-facing side of this order is built to look exactly like a
// normal order an admin/rep created themselves: `client` is the AGENT's
// own name/phone (never the real end client's -- see 0012_sales_agents.sql
// and agent_clients for why), `items[].price`/`sellPrice` are the real
// supplier cost and the floor price respectively, so every existing
// admin-side analytics function (profit, demand, etc.) already treats this
// order correctly with zero special-casing. The agent's own price to their
// client is carried separately as `agentSellPrice`, purely for the agent's
// own commission tracking -- the shop never transacts at that number and
// has no stake in it.
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

// How long two identical submissions are treated as one. Short on purpose
// -- see the note at the dedupe lookup.
const SUBMIT_DEDUPE_MS = 90 * 1000;

// The same order described the same way, independent of the order items
// happen to sit in the array. Built only from the four fields the agent
// actually chooses: everything else on a stored line -- supplier, cost,
// floor price, bonus -- is derived server-side and would legitimately
// differ between two runs if a price moved in between, which must not stop
// a genuine re-send being recognised.
const DELIVERY_WHEN = ["today_pm", "tomorrow_am", "tomorrow_pm"];

// The shop's own delivery charge: the service it named "Delivery" (or
// "Transport") under What you charge for. None named, no fee -- the app
// never invents one. Mirrored in agent-catalog, which shows it to the agent
// before they send.
function shopDeliveryFee(presets: any): any {
  const list = Array.isArray(presets?.services) ? presets.services : [];
  const s = list.find((x: any) => x && /deliver|transport/i.test(String(x.name || "")) && Number(x.value) > 0);
  return s ? { label: String(s.name), type: s.type === "percent" ? "percent" : "fixed", value: Number(s.value) } : null;
}

/* FROM OUR SHELF. A line the shop's own stock already covers goes on the
   order as "Our stock" -- confirmed from the start, for the shop's board
   and the agent alike -- instead of being priced from a supplier and then
   waiting on a confirmation nobody needs to ask for. What the shelf can
   cover is what is on it less what other open (not yet invoiced) orders
   have been promised from it, since stock only leaves on invoicing.
   Counted in the shelf's unit, read the way the shop's app reads it
   (stockUnitFor); a line in a unit the shelf cannot be restated in stays
   with its supplier. Priced as the shop prices its shelf (see below). Marked
   shelfAuto so the board can say so and offer to buy it in instead. */
function stockKeyOf(productId: any, variantIdx: any): string {
  return variantIdx == null || variantIdx === "" ? String(productId) : `${productId}::${variantIdx}`;
}
function orderFingerprint(agentClientId: any, items: any): string {
  const lines = (Array.isArray(items) ? items : [])
    .map((it: any) => [
      String(it?.productId ?? ""),
      String(it?.variantIdx ?? ""),
      String(Number(it?.qty) || 0),
      String(Number(it?.agentSellPrice) || 0),
    ].join("|"))
    .sort();
  return `${String(agentClientId ?? "")}#${lines.join(";")}`;
}

type MarkupKind = "wholesale" | "retail";
type MarkupRule = { type: string; value: number } | null;

function effectiveMarkupRule(product: any, variantIdx: number | null, kind: MarkupKind, dflt: any = null): MarkupRule {
  if (variantIdx != null && Array.isArray(product.variants) && product.variants[variantIdx]) {
    const v = product.variants[variantIdx];
    const vVal = Number(v[kind + "MarkupValue"]) || 0;
    if (vVal > 0) return { type: v[kind + "MarkupType"], value: vVal };
  }
  const colVal = Number(product[kind + "_markup_value"]) || 0;
  if (colVal > 0) return { type: product[kind + "_markup_type"], value: colVal };
  // The shop default rule (app_settings.presets.defaultMarkup), threaded in
  // as an ARGUMENT per request -- never module state; requests interleave in
  // one isolate. Mirrors the last step of index.html's effectiveMarkupRule.
  const dVal = dflt ? Number(dflt[kind + "Value"]) || 0 : 0;
  if (dVal > 0) return { type: dflt[kind + "Type"] === "fixed" ? "fixed" : "percent", value: dVal };
  return null;
}

// A fixed wholesale markup is naturally an amount added to the PACK price
// (e.g. +10,000 on a 300,000/ctn cost -> 310,000/ctn = 15,500/dzn), not the
// per-unit price -- wholesale is bought and sold by the pack. Percent
// markups don't need this (they scale identically either way). Mirrors
// index.html's own suggestedSellingPrice() exactly.
function suggestedSellingPrice(product: any, basePrice: number | null, kind: MarkupKind, variantIdx: number | null, packQty = 0, dflt: any = null): number | null {
  if (basePrice == null) return null;
  const rule = effectiveMarkupRule(product, variantIdx, kind, dflt);
  if (!rule) return null;
  if (rule.type === "fixed") {
    const fixedPerUnit = (kind === "wholesale" && packQty > 0) ? rule.value / packQty : rule.value;
    return basePrice + fixedPerUnit;
  }
  return basePrice * (1 + rule.value / 100);
}

// One shared tier list (row.tiers) covers both sides of the wholesale/
// retail curve -- a tier only counts toward "wholesale" if it needs at
// least a full pack to unlock (the same qty-vs-pack-size line that
// already decides which of the two applies below), otherwise it counts
// toward "retail". Nothing declares which side a tier belongs to; its own
// minQty does. Duplicated verbatim in agent-catalog (see that file's
// module header for why) and mirrors index.html's own tieredUnitPrice()
// exactly.
function tieredUnitPrice(row: any, qty: number, kind: MarkupKind): number | null {
  const base = row[kind];
  if (base == null) return null;
  const packQty = Number(row.pack_qty) || 0;
  const tiers = (Array.isArray(row.tiers) ? row.tiers : []).filter((t: any) =>
    kind === "wholesale" ? (packQty > 0 && t.minQty >= packQty) : (packQty === 0 || t.minQty < packQty)
  );
  if (!tiers.length) return Number(base);
  let best = Number(base), bestMinQty = 0;
  tiers.forEach((t: any) => {
    if (t.price != null && qty >= t.minQty && t.minQty >= bestMinQty) { best = Number(t.price); bestMinQty = t.minQty; }
  });
  return best;
}

function pickBestPriceRow(rows: any[]): any | null {
  const priced = rows.filter((r) => !r.out_of_stock);
  if (!priced.length) return null;
  return priced.slice().sort((a, b) => {
    const aw = a.wholesale != null ? a.wholesale : Infinity;
    const bw = b.wholesale != null ? b.wholesale : Infinity;
    if (aw !== bw) return aw - bw;
    const ar = a.retail != null ? a.retail : Infinity;
    const br = b.retail != null ? b.retail : Infinity;
    return ar - br;
  })[0];
}

// The agent's discount is a SHARE OF THE MARGIN between cost and our own
// price, not a percentage off that price -- 50% hands the agent half of
// what we would have made, 100% hands over all of it and the item changes
// hands at exactly cost. Never below it. See agent-catalog's copy for why
// it stopped being a percentage off the price.
//
// This is the copy that CHARGES, so it is the one that has to agree with
// the shown figure; tier-pricing-parity compares the two line by line.
function computeFloorPrice(product: any, priceRow: any, qty: number, discountWholesalePct: number, discountRetailPct: number, dflt: any = null) {
  if (!priceRow) return null;
  const packQty = Number(priceRow.pack_qty) || 0;
  const tier: MarkupKind = packQty > 0 && qty >= packQty ? "wholesale" : "retail";
  const variantIdx = priceRow.variant_idx == null || priceRow.variant_idx === "" ? null : Number(priceRow.variant_idx);
  // Which of wholesale/retail applies is still decided purely by qty vs.
  // pack size above (unchanged) -- but the actual unit price within that
  // tier now also follows the entry's own volume-pricing ladder, if it
  // has one, for this same quantity.
  const costNum = tieredUnitPrice(priceRow, qty, tier);
  if (costNum == null) return null;
  const ourPrice = suggestedSellingPrice(product, costNum, tier, variantIdx, packQty, dflt) ?? costNum;
  const discountPct = tier === "wholesale" ? discountWholesalePct : discountRetailPct;
  // A product with no markup rule ANYWHERE -- variant, product, or the shop
  // default handed in as dflt -- has ourPrice == costNum above, so its
  // margin is zero and no discount can find anything to give away -- the
  // agent pays cost.
  const margin = ourPrice - costNum;
  const discounted = costNum + margin * (1 - (discountPct || 0) / 100);
  return {
    tier,
    // An agent never gets an item below what it cost us. Stated here as
    // well as in the formula, because this function is also called with
    // percentages that never passed through resolveDiscountPcts' clamp.
    floorPrice: Math.max(costNum, discounted),
    cost: costNum,
    unit: priceRow.unit || "",
    packUnit: priceRow.pack_unit || "",
    packQty,
  };
}

/* THE SHELF IS PRICED AS THE SHOP PRICES IT (Kevin, 1 Jan 2027: "the agents
   order should take from the shelf first and the shops markups apply to the
   agents as well. The only difference is that the agents get an agent
   discount"). A line our own stock covers starts from the shop's price for
   a shelf line -- what that stock cost us, marked up by the shelf's own
   rule, else the item's, else the shop's; the same steps as
   src/core/price.ts shopPrice and 0119 ow_markup_rule -- and the agent's
   share of that margin then comes off it, never below cost. Kept word for
   word the same in agent-catalog (what is SHOWN) and agent-submit-order
   (what is CHARGED); test/agent-shelf-price.test.js fails if they differ. */
function stockMarkupRule(product: any, variantIdx: number | null, kind: MarkupKind, dflt: any = null): MarkupRule {
  const K = kind === "wholesale" ? "Wholesale" : "Retail";
  const v = variantIdx != null && Array.isArray(product.variants) ? product.variants[variantIdx] : null;
  const vVal = v ? Number(v["stock" + K + "MarkupValue"]) || 0 : 0;
  if (vVal > 0) return { type: v["stock" + K + "MarkupType"] === "fixed" ? "fixed" : "percent", value: vVal };
  const pVal = Number(product["stock_" + kind + "_markup_value"]) || 0;
  if (pVal > 0) return { type: product["stock_" + kind + "_markup_type"] === "fixed" ? "fixed" : "percent", value: pVal };
  return effectiveMarkupRule(product, variantIdx, kind, dflt);
}
function shelfFloorPrice(product: any, priceRow: any, qty: number, shelfCost: number, discountWholesalePct: number, discountRetailPct: number, dflt: any = null) {
  if (!priceRow || !(shelfCost > 0)) return null;
  const packQty = Number(priceRow.pack_qty) || 0;
  const variantIdx = priceRow.variant_idx == null || priceRow.variant_idx === "" ? null : Number(priceRow.variant_idx);
  const natural: MarkupKind = packQty > 0 && qty >= packQty ? "wholesale" : "retail";
  const other: MarkupKind = natural === "wholesale" ? "retail" : "wholesale";
  // A shelf line has no supplier's row to say which side it was bought on,
  // so a shop with one markup only still has a price (sellSideFor).
  const tier: MarkupKind = !stockMarkupRule(product, variantIdx, natural, dflt) && stockMarkupRule(product, variantIdx, other, dflt) ? other : natural;
  const rule = stockMarkupRule(product, variantIdx, tier, dflt);
  // A carton's markup in shillings and no carton size is no price (0200).
  if (rule && rule.type === "fixed" && tier === "wholesale" && !(packQty > 0)) return null;
  const marked = !rule ? shelfCost
    : rule.type === "fixed" ? shelfCost + (tier === "wholesale" && packQty > 0 ? rule.value / packQty : rule.value)
    : shelfCost * (1 + rule.value / 100);
  const ourPrice = Math.round(marked);
  const discountPct = Math.min(100, Math.max(0, Number(tier === "wholesale" ? discountWholesalePct : discountRetailPct) || 0));
  const floorPrice = Math.max(shelfCost, Math.round(shelfCost + (ourPrice - shelfCost) * (1 - discountPct / 100)));
  return { tier, floorPrice, ourPrice, cost: shelfCost, unit: priceRow.unit || "", packUnit: priceRow.pack_unit || "", packQty };
}
// The shelf's unit, and a line's quantity restated in it; null when it cannot be.
function unitKey(u: any): string { return String(u || "").trim().toLowerCase(); }
function shelfQtyOf(rows: any[], qty: number, unit: any): number | null {
  const packs = (r: any) => Number(r.pack_qty) > 0 && !!r.pack_unit && unitKey(r.pack_unit) !== unitKey(r.unit);
  const packed = rows.filter((r: any) => !r.out_of_stock).find(packs) || rows.find(packs) || null;
  const shelfUnit = String((packed ? packed.unit : (rows.find((r: any) => r.unit) || {}).unit) || "");
  const said = unitKey(unit);
  if (!said || !shelfUnit || said === unitKey(shelfUnit)) return qty;
  if (packed && said === unitKey(packed.pack_unit)) return qty * Number(packed.pack_qty);
  return null;
}
/* What the shelf holds, what its oldest stock cost, and what open (not yet
   billed) orders already have from it. `skip` is the order being replaced. */
async function shelfBook(admin: any, shopId: string, keys: string[] | null, skip: any = null) {
  const stockQ = admin.from("stock").select("key, qty").eq("shop_id", shopId);
  const lotsQ = admin.from("stock_lots").select("id, key, qty, cost").eq("shop_id", shopId);
  const [stockR, lotsR, openR] = await Promise.all([
    keys ? stockQ.in("key", keys) : stockQ,
    (keys ? lotsQ.in("key", keys) : lotsQ).order("id"),
    admin.from("saved_quotes").select("id, items:payload->items").eq("shop_id", shopId).eq("invoiced", false).eq("voided", false).neq("status", "cancelled"),
  ]);
  if (stockR.error || lotsR.error || openR.error) return null;
  const have = new Map<string, number>((stockR.data || []).map((r: any) => [String(r.key), Number(r.qty) || 0]));
  const lot = new Map<string, number>();
  for (const l of lotsR.data || []) {
    if (!lot.has(l.key) && Number(l.qty) > 0 && Number(l.cost) > 0) lot.set(l.key, Number(l.cost));
  }
  const open = ((openR.data || []) as any[]).filter((o) => !(skip != null && o.id === skip));
  return { have, lot, spoken: new Map<string, number>(), open };
}
/* The price of `qty` of one item: off the shelf when the shelf can cover
   all of it, else from the cheapest supplier. `spoken` is filled on first
   use for a key, from the open orders, in the shelf's unit. */
function pricedLine(book: any, product: any, rows: any[], best: any, qty: number, discountWholesalePct: number, discountRetailPct: number, dflt: any = null): any {
  const supplier = () => computeFloorPrice(product, best, qty, discountWholesalePct, discountRetailPct, dflt);
  if (!book || !best) return { priced: supplier(), fromShelf: false, need: null, lot: null };
  const variantIdx = best.variant_idx == null || best.variant_idx === "" ? null : Number(best.variant_idx);
  const sk = stockKeyOf(product.id, variantIdx);
  if (!book.have.has(sk)) return { priced: supplier(), fromShelf: false, need: null, lot: null };
  if (!book.spoken.has(sk)) {
    let n = 0;
    for (const o of book.open) for (const x of (Array.isArray(o.items) ? o.items : [])) {
      if (!x || stockKeyOf(x.productId, x.variantIdx == null ? null : x.variantIdx) !== sk) continue;
      // From the shelf, or bought in and received: those goods are on the books until the bill
      // (decision-rights, "What is on the shelf to sell"; src/core/supabase/rows.ts heldOf).
      if (x.supplierId !== "__stock__" && !(Number(x.receivedQty) > 0)) continue;
      const s = shelfQtyOf(rows, Number(x.qty) || 0, x.unit);
      n += s == null ? Number(x.qty) || 0 : s;
    }
    book.spoken.set(sk, n);
  }
  const need = shelfQtyOf(rows, qty, best.unit);
  const free = book.have.get(sk) - book.spoken.get(sk);
  if (!(need != null && need > 0)) return { priced: supplier(), fromShelf: false, need, lot: null };
  const lot = book.lot.get(sk) ?? null;
  const shelfCost = lot != null ? Math.round(lot * need / qty * 100) / 100 : 0;
  if (!(free >= need)) {
    // Bought in, but an item we hold has one price, whoever carries it in: the shop's shelf price,
    // as Sales shows it (src/core/supabase/rows.ts itemsOf), and never below what this line costs to buy.
    const bought = supplier();
    const held = bought && book.have.get(sk) > 0 ? shelfFloorPrice(product, best, qty, shelfCost, discountWholesalePct, discountRetailPct, dflt) : null;
    return { priced: held ? { ...held, cost: bought.cost, floorPrice: Math.max(held.floorPrice, bought.cost) } : bought, fromShelf: false, need, lot: null };
  }
  return { priced: shelfFloorPrice(product, best, qty, shelfCost, discountWholesalePct, discountRetailPct, dflt) || supplier(), fromShelf: true, need, lot, free };
}

// Held to 0-100, since the number is a share of the margin and a share
// outside that range is not one. Neither column carries a constraint, so
// this bounds what is on file rather than trusting the admin app's own
// clamp on the way in.
function resolveDiscountPcts(product: any, presets: any) {
  const clamp = (v: number) => Math.min(100, Math.max(0, Number(v) || 0));
  const defaultWholesalePct = clamp(presets?.agentDiscountWholesalePct);
  const defaultRetailPct = clamp(presets?.agentDiscountRetailPct);
  return {
    discountWholesalePct: product.agent_discount_wholesale_pct != null ? clamp(product.agent_discount_wholesale_pct) : defaultWholesalePct,
    discountRetailPct: product.agent_discount_retail_pct != null ? clamp(product.agent_discount_retail_pct) : defaultRetailPct,
  };
}

// How long an item must have already sat in an agent's cluster before a
// sale of it can earn the cluster bonus -- closes the obvious hole where
// an agent stars a high-bonus item right before checkout, sells it, then
// un-stars it again with no real "cluster building" behind it. Shop-wide,
// configurable in Presets; 7 days when the shop hasn't set one.
const DEFAULT_CLUSTER_WAIT_DAYS = 7;
function resolveClusterWaitDays(presets: any): number {
  const v = presets?.agentClusterWaitDays;
  return v != null && v !== "" ? Math.max(0, Number(v) || 0) : DEFAULT_CLUSTER_WAIT_DAYS;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...CORS_HEADERS },
  });
}

// The agent changing an order they already sent is a resubmission, so it
// comes through here to be priced like one (`replaceOrderId`). Only while
// the order is still theirs to change: a draft with nothing paid on it,
// that they have not cancelled. Past that they ask the shop instead
// (agent-change-order).
function replaceRefusal(order: any, agentId: string, agentClientId: unknown): string | null {
  const p = (order && order.payload) || {};
  if (!order) return "Order not found";
  if (p.originAgentId !== agentId) return "This order does not belong to you";
  if (String(p.agentClientId ?? "") !== String(agentClientId ?? "")) return "That order is for a different client";
  if (order.voided || p.agentCancel) return "This order is cancelled";
  if (order.status !== "draft") return "The shop has started on this order — ask them to change it instead";
  if (p.agentPaymentStatus === "paid" || Number(order.amount_paid) > 0) return "This order is paid — ask the shop to change it instead";
  return null;
}

// A line the agent did not touch is kept exactly as it was -- the same
// supplier, cost and price, so the supplier's yes on it still stands.
// Their own price to the client is theirs to change without that.
function keptLine(prevItems: any[], it: any): any | null {
  const vi = it.variantIdx == null ? null : Number(it.variantIdx);
  const was = (prevItems || []).find((x: any) => String(x.productId) === String(it.productId)
    && (x.variantIdx == null ? null : Number(x.variantIdx)) === vi
    && (Number(x.qty) || 0) === Number(it.qty));
  return was ? { ...was, agentSellPrice: Number(it.agentSellPrice) } : null;
}

// What an edit changed, line by line, for the shop's board to say:
// `from` 0 is a line added, `to` 0 a line removed.
function describeEdit(prevItems: any[], nextItems: any[]): any[] {
  const key = (x: any) => `${x.productId}::${x.variantIdx == null ? "" : x.variantIdx}`;
  const before = new Map((prevItems || []).map((x: any) => [key(x), x]));
  const after = new Map((nextItems || []).map((x: any) => [key(x), x]));
  const out: any[] = [];
  after.forEach((x, k) => {
    const from = Number((before.get(k) as any)?.qty) || 0, to = Number(x.qty) || 0;
    if (from !== to) out.push({ productId: x.productId, variantIdx: x.variantIdx ?? null, name: x.productName || "", from, to });
  });
  before.forEach((x, k) => {
    if (!after.has(k)) out.push({ productId: x.productId, variantIdx: x.variantIdx ?? null, name: x.productName || "", from: Number(x.qty) || 0, to: 0 });
  });
  return out;
}

// An add-on rides with an order already on its way through the shop: the
// same client, packed with it and sent on the same trip, but checked and
// paid on its own so the first order's invoice never reopens. Only while
// that order has not left the shop -- once it is out, more is simply a
// new order. Never an add-on of an add-on: it rides with the first.
const ADDON_STATUSES = ["draft", "awaiting_goods", "preparing"];
function addonRefusal(order: any, agentId: string, agentClientId: unknown): string | null {
  const p = (order && order.payload) || {};
  if (!order) return "Order not found";
  if (p.originAgentId !== agentId) return "This order does not belong to you";
  if (String(p.agentClientId ?? "") !== String(agentClientId ?? "")) return "That order is for a different client";
  if (order.voided || p.agentCancel) return "This order is cancelled";
  if (p.addonOf != null) return "Add to the first order instead";
  if (!ADDON_STATUSES.includes(order.status)) return "This order has left the shop — start a new order";
  return null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  try {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }
    const { shopId, agentClientId, items, deliveryMode, deliveryAddress, deliveryContact, deliveryWhen } = body;
    const replaceOrderId = body.replaceOrderId ?? null;
    const addonOf = body.addonOf ?? null;
    if (replaceOrderId != null && addonOf != null) {
      return json({ error: "An edit cannot also be an add-on" }, 400);
    }
    if (!shopId || !agentClientId || !Array.isArray(items) || !items.length) {
      return json({ error: "shopId, agentClientId and a non-empty items array are required" }, 400);
    }
    if (addonOf == null && deliveryMode !== "agent_pickup" && deliveryMode !== "shop_delivery") {
      return json({ error: "deliveryMode must be 'agent_pickup' or 'shop_delivery'" }, 400);
    }
    if (addonOf == null && deliveryMode === "shop_delivery" && !String(deliveryAddress || "").trim()) {
      return json({ error: "deliveryAddress is required when the shop is delivering" }, 400);
    }
    if (deliveryWhen != null && !DELIVERY_WHEN.includes(deliveryWhen)) {
      return json({ error: `deliveryWhen must be one of ${DELIVERY_WHEN.join(", ")}` }, 400);
    }
    for (const it of items) {
      if (!it.productId || !(Number(it.qty) > 0) || !(Number(it.agentSellPrice) >= 0)) {
        return json({ error: "Each item needs productId, a positive qty, and a non-negative agentSellPrice" }, 400);
      }
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

    const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: agentId, error: agentIdErr } = await callerClient.rpc("current_agent_id", { p_shop_id: shopId });
    if (agentIdErr) return json({ error: agentIdErr.message, stage: "current_agent_id" }, 500);
    if (!agentId) return json({ error: "Not an agent of this shop" }, 403);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const [{ data: agent, error: agentErr }, { data: client, error: clientErr }, { data: settingsRow, error: settingsErr }] = await Promise.all([
      admin.from("agents").select("*").eq("shop_id", shopId).eq("id", agentId).maybeSingle(),
      admin.from("agent_clients").select("*").eq("shop_id", shopId).eq("id", agentClientId).maybeSingle(),
      admin.from("app_settings").select("presets").eq("shop_id", shopId).maybeSingle(),
    ]);
    if (agentErr) return json({ error: agentErr.message, stage: "agent_lookup" }, 500);
    if (clientErr) return json({ error: clientErr.message, stage: "client_lookup" }, 500);
    if (settingsErr) return json({ error: settingsErr.message, stage: "settings_lookup" }, 500);
    if (!agent) return json({ error: "Agent not found" }, 404);
    // A paused agent. `unavailable` was written by the admin roster and
    // read by nothing anywhere -- not current_agent_id(), not this
    // function, not agent.html -- so "Mark inactive" greyed a card in the
    // admin's browser and left the agent free to keep placing orders.
    //
    // Checked HERE rather than in current_agent_id() on purpose. That
    // function is what every agent-scoped policy resolves through, so
    // failing it closes their clients, goals, catalogues and order
    // history all at once -- which is retirement, and is already what
    // retirement does. A pause is meant to stop the new business and
    // leave the rest, so it belongs on the one door new business comes
    // through.
    if (agent.unavailable) {
      return json({
        error: "Your account is paused. Talk to the shop before placing new orders.",
        paused: true,
      }, 403);
    }
    if (!client || client.agent_id !== agentId) return json({ error: "That client doesn't belong to this agent" }, 403);
    const presets = settingsRow?.presets || {};
    // The shop default price rule, from the same presets blob the agent
    // discounts ride in. This is the copy that CHARGES, so it must read
    // the same default the catalog showed.
    const defaultMarkup = presets.defaultMarkup || null;

    let replacing: any = null;
    if (replaceOrderId != null) {
      const { data: cur, error: curErr } = await admin
        .from("saved_quotes").select("id, status, voided, amount_paid, payload")
        .eq("shop_id", shopId).eq("id", replaceOrderId).maybeSingle();
      if (curErr) return json({ error: curErr.message, stage: "replace_lookup" }, 500);
      const why = replaceRefusal(cur, agentId, agentClientId);
      if (why) return json({ error: why }, cur ? 409 : 404);
      replacing = cur;
    }
    let riding: any = null;
    if (addonOf != null) {
      const { data: first, error: firstErr } = await admin
        .from("saved_quotes").select("id, status, voided, payload")
        .eq("shop_id", shopId).eq("id", addonOf).maybeSingle();
      if (firstErr) return json({ error: firstErr.message, stage: "addon_lookup" }, 500);
      const why = addonRefusal(first, agentId, agentClientId);
      if (why) return json({ error: why }, first ? 409 : 404);
      riding = first;
    }

    // A submit that lands server-side while the agent's connection drops
    // looks like a failure to them: agent.html re-enables its button in a
    // finally block, they tap again, and the shop gets two identical orders
    // to prepare and invoice. The button guard only covers a double tap on
    // a working connection.
    //
    // So an identical order from the same agent to the same client inside a
    // short window is treated as that same submission arriving twice, and
    // the original is handed back. Deliberately short: an agent who really
    // does want to place the same order twice waits a moment rather than
    // losing the second one. `duplicate` says which happened.
    // An edit is the same order on purpose, so it is never "a duplicate".
    if (!replacing) {
      const fingerprint = orderFingerprint(agentClientId, items);
      const cutoff = new Date(Date.now() - SUBMIT_DEDUPE_MS).toISOString();
      const { data: recent, error: recentErr } = await admin
        .from("saved_quotes")
        .select("id, payload")
        .eq("shop_id", shopId)
        .eq("agent_id", agentId)
        .eq("voided", false)
        .gte("payload->>savedAt", cutoff);
      if (recentErr) return json({ error: recentErr.message, stage: "dedupe_lookup" }, 500);
      const alreadyIn = (recent || []).find((q: any) =>
        orderFingerprint(q.payload?.agentClientId, q.payload?.items) === fingerprint
      );
      if (alreadyIn) {
        console.log("agent-submit-order: duplicate submission returned existing order", { orderId: alreadyIn.id });
        return json({ ok: true, orderId: alreadyIn.id, duplicate: true });
      }
    }

    const productIds = [...new Set(items.map((it: any) => String(it.productId)))];
    const [
      { data: products, error: productsErr },
      { data: priceRows, error: priceErr },
      { data: clusterRows, error: clusterErr },
      { data: promoRows, error: promoErr },
      { data: suppliers, error: suppliersErr },
    ] = await Promise.all([
      admin.from("products").select("*").eq("shop_id", shopId).in("id", productIds),
      admin.from("prices").select("*").eq("shop_id", shopId).in("product_id", productIds),
      admin.from("agent_clusters").select("product_id, variant_idx, added_at").eq("shop_id", shopId).eq("agent_id", agentId).in("product_id", productIds),
      admin.from("agent_promotions").select("product_id, variant_idx, bonus_type, bonus_value, starts_at, ends_at").eq("shop_id", shopId).eq("active", true).in("product_id", productIds),
      admin.from("suppliers").select("id, name").eq("shop_id", shopId),
    ]);
    if (productsErr) return json({ error: productsErr.message, stage: "products_lookup" }, 500);
    if (priceErr) return json({ error: priceErr.message, stage: "prices_lookup" }, 500);
    if (clusterErr) return json({ error: clusterErr.message, stage: "cluster_lookup" }, 500);
    if (promoErr) return json({ error: promoErr.message, stage: "promo_lookup" }, 500);
    if (suppliersErr) return json({ error: suppliersErr.message, stage: "suppliers_lookup" }, 500);
    const productsById = new Map<string, any>((products || []).map((p) => [p.id, p]));
    const supplierNamesById = new Map<string, string>((suppliers || []).map((s) => [s.id, s.name]));

    // Bonus commission only ever locks in if the item has been sitting in
    // the agent's cluster for at least resolveClusterWaitDays() already --
    // not merely "in the cluster right now" (see 0012_sales_agents.sql for
    // the original, weaker version of this comment). Otherwise an agent
    // could star a high-bonus item moments before checkout, collect the
    // bonus, then un-star it -- no real cluster-building behind it. The
    // bonus itself is computed here, once, as a snapshot: it's based on
    // the real floor price (what the shop actually sold at), never the
    // agent's own resale price to their client, so an agent can't inflate
    // their own bonus just by typing a higher client-facing price.
    const clusterWaitDays = resolveClusterWaitDays(presets);
    const clusterWaitMs = clusterWaitDays * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const eligibleClusterKeys = new Set(
      (clusterRows || [])
        .filter((c) => nowMs - new Date(c.added_at).getTime() >= clusterWaitMs)
        .map((c) => `${c.product_id}::${c.variant_idx || ""}`)
    );
    const today = todayISO();
    const promoByKey = new Map(
      (promoRows || [])
        .filter((p) => (!p.starts_at || p.starts_at <= today) && (!p.ends_at || p.ends_at >= today))
        .map((p) => [`${p.product_id}::${p.variant_idx || ""}`, p])
    );

    // What the shelf holds for these items, and what open orders already
    // have from it. Best effort: if any of this cannot be read, every line
    // simply stays with its supplier, as before.
    const shelfKeys = [...new Set(items.map((it: any) => stockKeyOf(it.productId, it.variantIdx == null ? null : Number(it.variantIdx))))] as string[];
    const shelf = await shelfBook(admin, shopId, shelfKeys, replacing ? replacing.id : null);

    const lineItems: any[] = [];
    for (const it of items) {
      const kept = replacing ? keptLine(replacing.payload.items, it) : null;
      if (kept) { lineItems.push(kept); continue; }
      const product = productsById.get(String(it.productId));
      if (!product) return json({ error: `Product ${it.productId} not found` }, 404);
      const variantIdx = it.variantIdx == null ? null : Number(it.variantIdx);
      const rowsForItem = (priceRows || []).filter((r) =>
        r.product_id === it.productId && (variantIdx == null ? r.variant_idx == null : String(r.variant_idx) === String(variantIdx))
      );
      const best = pickBestPriceRow(rowsForItem);
      if (!best) return json({ error: `No supplier price on file for ${product.name}` }, 409);
      const { discountWholesalePct, discountRetailPct } = resolveDiscountPcts(product, presets);
      const line = pricedLine(shelf, product, rowsForItem, best, Number(it.qty), discountWholesalePct, discountRetailPct, defaultMarkup);
      const priced = line.priced;
      if (!priced) return json({ error: `Could not price ${product.name}` }, 409);

      const key = `${product.id}::${variantIdx == null ? "" : variantIdx}`;
      const fromShelf = line.fromShelf, need = line.need, shelfLot = line.lot ?? undefined;
      // the next line of this same order sees what this one took
      if (fromShelf) { const sk = stockKeyOf(product.id, variantIdx); shelf!.spoken.set(sk, (shelf!.spoken.get(sk) || 0) + need!); }
      const promo = promoByKey.get(key);
      const bonusCommission = promo && eligibleClusterKeys.has(key)
        ? (promo.bonus_type === "fixed"
          ? Number(promo.bonus_value) * Number(it.qty)
          : (Number(promo.bonus_value) / 100) * priced.floorPrice * Number(it.qty))
        : 0;

      // The variant belongs IN the name, matching what the admin's own
      // quote builder stores (productVariantLabel, index.html).
      //
      // Every admin surface -- the tracking board, the order edit view, the
      // customer's A5 invoice, the WhatsApp share, the supplier receipt and
      // the purchase invoice generated from the order -- prints
      // productName and none of them look the variant up from variantIdx.
      // Writing the bare product name here meant a variable item ordered by
      // an agent arrived with no indication of WHICH variant, all the way
      // through to the paperwork the customer and the supplier are handed.
      const variantCombo = variantIdx != null && Array.isArray(product.variants) && product.variants[variantIdx]
        ? Object.values(product.variants[variantIdx].combo || {}).join(" / ")
        : "";

      lineItems.push({
        productId: product.id,
        variantIdx,
        productName: variantCombo ? `${product.name} — ${variantCombo}` : product.name,
        unit: priced.unit,
        packUnit: priced.packUnit,
        packQty: priced.packQty,
        qty: Number(it.qty),
        // The supplier this floor price was actually costed from -- carried
        // forward (unlike the rest of this line, nothing about supplierId is
        // agent-facing or trust-sensitive) so the shop can see where to buy
        // the item from, and so marking the order invoiced auto-generates a
        // purchase invoice against this supplier the same way it already
        // does for a staff-built quote. Still just a starting point: an
        // admin can reassign it to a different supplier from the order's
        // edit view like any other line item, e.g. if this one's since sold
        // out or a better price came in after the order was placed.
        supplierId: fromShelf ? "__stock__" : best.supplier_id,
        supplierName: fromShelf ? "Our stock" : (supplierNamesById.get(best.supplier_id) || null),
        // the real cost: our own oldest lot for a shelf line (per unit of
        // this line), else the supplier cost this floor price came from
        price: fromShelf && shelfLot ? Math.round(shelfLot * need! / Number(it.qty) * 100) / 100 : priced.cost,
        ...(fromShelf ? { shelfAuto: true } : {}),
        sellPrice: priced.floorPrice, // what the shop is actually owed for this line
        agentSellPrice: Number(it.agentSellPrice), // the agent's own price to their client -- their business, not the shop's
        bonusCommission, // snapshot supplier-funded bonus, locked in at submit time -- see comment above
      });
    }

    // Delivery: where, who takes it in (the driver calls them), when, and
    // the shop's own delivery charge -- an order charge like any other on
    // the shop's board, owed by the agent with the goods.
    // An add-on goes where its order goes, on the same trip, so it takes
    // that order's delivery as it stands and carries no fee of its own:
    // one trip, one fee, already on the first order.
    const rp = riding ? (riding.payload || {}) : null;
    const delivering = rp ? rp.deliveryMode === "shop_delivery" : deliveryMode === "shop_delivery";
    const fee = delivering && !rp ? shopDeliveryFee(settingsRow?.presets) : null;
    const delivery = rp ? {
      deliveryMode: rp.deliveryMode === "shop_delivery" ? "shop_delivery" : "agent_pickup",
      deliveryAddress: delivering ? (rp.deliveryAddress || null) : null,
      deliveryContact: delivering ? (rp.deliveryContact || null) : null,
      deliveryWhen: delivering ? (rp.deliveryWhen || null) : null,
    } : {
      deliveryMode,
      deliveryAddress: delivering ? String(deliveryAddress).trim().slice(0, 200) : null,
      deliveryContact: delivering && deliveryContact ? {
        name: String(deliveryContact.name || "").trim().slice(0, 80) || null,
        phone: String(deliveryContact.phone || "").trim().slice(0, 30) || null,
      } : null,
      deliveryWhen: delivering ? (deliveryWhen || null) : null,
    };
    // The fee is marked as the agent's delivery charge, so an edit swaps
    // only that one and never a charge the shop added on its board.
    const feeCharge = (id: number) => fee ? [{ id, service: fee.label, label: fee.label, type: fee.type, value: fee.value, cost: null, agentDelivery: true }] : [];

    const now = new Date().toISOString();
    if (replacing) {
      const prev = replacing.payload || {};
      const lines = describeEdit(prev.items, lineItems);
      const sameDelivery = prev.deliveryMode === deliveryMode && (prev.deliveryAddress || null) === delivery.deliveryAddress
        && JSON.stringify(prev.deliveryContact || null) === JSON.stringify(delivery.deliveryContact) && (prev.deliveryWhen || null) === delivery.deliveryWhen;
      if (!lines.length && sameDelivery && JSON.stringify(prev.items) === JSON.stringify(lineItems)) return json({ ok: true, orderId: replacing.id, unchanged: true });
      const kept = (Array.isArray(prev.charges) ? prev.charges : []).filter((ch: any) => !(ch && ch.agentDelivery));
      const nextId = kept.reduce((m: number, ch: any) => Math.max(m, Number(ch && ch.id) || 0), 0) + 1;
      const nextPayload = {
        ...prev, items: lineItems, savedAt: now,
        ...delivery,
        charges: kept.concat(feeCharge(nextId)),
        agentEdit: { at: now, lines },
      };
      const { error: editErr } = await admin.from("saved_quotes").update({ payload: nextPayload })
        .eq("shop_id", shopId).eq("id", replacing.id).eq("status", "draft");
      if (editErr) return json({ error: editErr.message, stage: "edit" }, 500);
      return json({ ok: true, orderId: replacing.id, edited: true });
    }
    const insertRow = {
      shop_id: shopId,
      client_name: agent.name,
      client_phone: agent.phone,
      date: todayISO(),
      status: "draft",
      invoiced: false,
      voided: false,
      amount_paid: 0,
      payload: {
        client: { name: agent.name, phone: agent.phone },
        items: lineItems,
        savedAt: now,
        // The moment it was sent, which savedAt stops being the first time
        // the shop saves the order. The shop's app carries createdAt
        // through every save, so the agent's track can show it under Sent.
        createdAt: now,
        payments: [],
        customerId: null,
        debtCharged: 0,
        originAgentId: agentId,
        agentClientId: client.id,
        ...delivery,
        charges: feeCharge(1),
        agentPaymentStatus: "unpaid",
        ...(riding ? { addonOf: riding.id } : {}),
      },
    };

    const { data: inserted, error: insertErr } = await admin.from("saved_quotes").insert(insertRow).select("id").single();
    if (insertErr) return json({ error: insertErr.message, stage: "insert" }, 500);

    return json({ ok: true, orderId: inserted.id, ...(riding ? { addonOf: riding.id } : {}) });
  } catch (err) {
    console.error("agent-submit-order: uncaught error", err);
    return json({ error: String(err && (err as Error).message || err), stage: "uncaught" }, 500);
  }
});
