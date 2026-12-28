"""Prices: Moses asks, every line already says Same, one slide answers all. Run: python3 prices.py"""
import datetime as dt
import kit as k, parts as pt, day, handoffs
from kit import n, mono, txt, row, col, grow, tile, pill, card, ic
from kit import NAVY, TILE, LINE, INK, SOFT, ON, GOOD, GOODBG, BAD, MINT, AMBER, MF

# ── the facts, read once ─────────────────────────────────────────────────────
MON, SAT = "Mon 19 Oct", "Sat 17 Oct"
ASKED, T1, T2, SAVED_AT, T4 = "09:15", "09:21", "09:22", "09:38", "09:40"
mins = lambda a, b: (dt.datetime.strptime(b, "%H:%M") - dt.datetime.strptime(a, "%H:%M")).seconds // 60
when = lambda s: dt.datetime.strptime(s + " 2026", "%a %d %b %Y")
days = lambda s: (when(MON) - when(s)).days
H = {h[0]: h for h in handoffs.H}
CHECK, (CNAME, WAS, NOW), ITEM = day.CHECK, day.CHANGED, day.ITEM
ASKS, COUNT = len(CHECK), day.COUNT
OUT = sum(p[5] == "Out" for p in day.PRICES)
gut = next(c for c in CHECK if c[0] == CNAME)
assert (ASKS, COUNT, OUT, gut[3]) == (3, 32, 1, WAS)
P = {p[0]: p for p in day.PRICES}
LIST = sorted(day.PRICES, key=lambda p: (p[5] != "Out", -days(p[4])))     # Out first, then oldest
FL = P["Flashing 2.4 m"]
MANY = (20, 17_500)
OFFER = ("Flashing 3 m", 21_000)
SAME_W, NEW_W, OUT_W = f"All same · {ASKS}", f"New price · {CNAME} {n(NOW)}", f"Out · {FL[0]}"
MANY_W, OFFER_W = f"{FL[0]} {n(MANY[1])} from {MANY[0]}", f"Offers {OFFER[0]} · {n(OFFER[1])}"
SEND_W = pt.says((ASKS - 1, "Same"), (1, "New price"))
assert pt.says((ASKS, "Same")) == SAME_W
# our words are the hand-offs' words
for i, j, w in ((12, 8, SAME_W), (13, 8, NEW_W), (27, 8, MANY_W), (17, 8, OFFER_W)): assert w in H[i][j][3], w
for i, w in ((12, f"Moses asks · {ASKS} prices"), (14, f"Price saved · {CNAME} {n(NOW)}"), (14, f"Old price kept · {CNAME} {n(WAS)}"), (18, "Not listed"), (18, "Listed")): assert w in H[i][5][2], w
ITEM_AT, ITEM_T, LISTED_AT = "10:11", "10:23", "Mon 08:30"


# ── parts only this board has ────────────────────────────────────────────────
def counts():
    """What they sell, counted: a tap shows only those."""
    def t(c, v, w): return f'<button type="button" aria-label="Show {w}" style="height: 44px; padding: 0 14px 0 12px; border: 1px solid rgba(255,255,255,.18); border-radius: 999px; background: rgba(255,255,255,.08); display: flex; align-items: center; gap: 7px"><span style="width: 9px; height: 9px; border-radius: 999px; background: {c}"></span>{mono(v, 16, 600, "#fff")}{txt(w, 13, 600, ON)}</button>'
    return row(t(MINT, COUNT - OUT, "Have it"), t("#F0A8A0", OUT, "Out"), gap=7)


OLD = 30
assert min(c[4] for c in CHECK) > OLD                              # that is why he asks


def price_line(c, on=None, state="", h=68):
    """Denis's line with only a price in it: tile · name · price and pencil · Same | Out. The unit is said only when it is not pc."""
    name, icon, unit, price, _ = c
    l = pt.line(name, icon, 1, unit, price, on=on, only_price=True, words=("Same", "Out"), h=h, state=state)
    v = f">{n(price)}</span>"
    assert l.count(v) == 1
    return l if unit == "pc" else l.replace(v, v + txt(f"/{unit}", 13, 600, SOFT, "margin-left: -4px"))


def track(end, sent=False):
    """What the shop does next: Send → With Moses, his face → what comes back."""
    ch = [("Sent" if sent else "Send", "send"), ("With Moses", "clock"), (end, "check" if end == "Price saved" else "tag")]
    t = pt.steps(1, 1, chain=ch) if sent else pt.steps(0, chain=ch)
    clock = ic("clock", 18, 2.4)
    assert t.count(clock) == 1
    return card(t.replace(clock, k.av("ML", 28)), pad="13px 4px 11px")


CHIP = f'<span style="display: inline-flex; align-items: center; gap: 3px; height: 22px; padding: 0 8px 0 6px; border-radius: 999px; background: {k.REDSOFT}; color: {k.REDDEEP}; font-size: 13px; font-weight: 700">{ic("ban", 13, 2.8)}Out</span>'


def do_btn(w, state=""):
    """The one thing they can do to the item, in one tap: Out on what they have, Have it on what is out."""
    c, b, bg, i = {"": (INK, k.DASH, "#fff", "ban" if w == "Out" else "check"), "pressed": (INK, k.DASH, "#DAD5CA", "ban"), "off": (SOFT, LINE, TILE, "ban"), "busy": ("#fff", k.NAVY2, k.NAVY2, "spin")}[state]
    return f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="flex: none; width: 94px; height: 44px; box-sizing: border-box; border: 1px solid {b}; border-radius: 999px; background: {bg}; color: {c}; font-size: 14px; font-weight: 700; padding: 0; display: flex; align-items: center; justify-content: center; gap: 5px; white-space: nowrap">{ic(i, 15, 2.6)}{w}</button>'


def price_row(p, out=None, state="", saved="", sub=""):
    """A line like the ask's: tile · name, its price ✎ and age · one button. The name and the price open New price."""
    out = p[5] == "Out" if out is None else out
    d = days(p[4])
    fig = row(mono(n(p[3]), 14, 600, SOFT if out else INK, "letter-spacing: -.02em"), "" if p[2] == "pc" else txt(f"/{p[2]}", 13, 600, SOFT, "margin-left: -4px"), f'<span style="display: flex; color: {INK}">{ic("edit", 15, 2.5)}</span>',
              CHIP if out else "" if saved else txt("· today" if d == 0 else f"· {d} days", 13, 600, SOFT, "white-space: nowrap"), gap=5)
    ok = row(k.av("ML", 22), txt("Price saved", 13, 700, GOOD, "white-space: nowrap"), mono(saved, 13, 500, SOFT), gap=5) if saved else ""
    open_ = f'<button type="button" aria-label="{p[0]}: new price" style="flex: 1; min-width: 0; min-height: 50px; border: 0; background: none; padding: 0; color: {INK}; text-align: left; display: flex; align-items: center; gap: 8px">{tile(p[1], "plain" if out else "blue", 40)}{col(txt(p[0], 15, 700, INK, "white-space: nowrap; letter-spacing: -.02em; line-height: 18px"), sub or fig, ok, gap=3)}</button>'
    return row(open_, do_btn("Have it" if out else "Out", state), gap=6, extra="min-height: 50px")


def list_card(rows, cut=False):
    """One card of whole rows. cut = it goes on under the tab bar, so it has no end."""
    edge = "border-radius: 16px 16px 0 0; border-bottom: 0" if cut else "border-radius: 16px"
    return f'<div style="background: #fff; border: 1px solid {LINE}; {edge}; overflow: hidden">' + "".join(f'<div style="padding: 7px 12px; {"border-top: 1px solid " + LINE if i else ""}{"; background: " + GOODBG if "Price saved" in x else ""}">{x}</div>' for i, x in enumerate(rows)) + '</div>'


def prices_hero(find=False):
    f = f'<div style="height: 48px; box-sizing: border-box; border-radius: 14px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); display: flex; align-items: center; gap: 10px; padding: 0 14px; color: {ON}; font-size: 15px">{ic("search", 20)}Find an item</div>' if find else ""
    return k.hero(k.hello("Prices", MON), counts() if find else "", f, extra="gap: 13px; padding-bottom: 16px")


def list_head(offer=False):
    return row(txt("Your prices", 17, 700), mono(COUNT, 15, 600, SOFT, "flex: 1"), pill("Offer an item", "line", "tag", 44, "padding: 0 13px 0 11px") if offer else ic("chev", 18, 2.2, SOFT), gap=8, extra="padding: 0 4px; min-height: 24px")


SUB = f"Sourcing · {ASKS} prices"
X = k.round_btn("x", "white", 44)


# ── 1 · Moses asks 3 ─────────────────────────────────────────────────────────
def head1(m=mins(ASKED, T1)):
    """Who waits, how long, and once why: every price on it is old."""
    return row(k.av("ML", 48), grow(row(txt("Moses asks", 20, 700, INK, "flex: 1; letter-spacing: -.01em; white-space: nowrap; line-height: 26px"), pt.clock(m)), txt(f"{SUB}, over {OLD} days old", 13, 600, SOFT, "white-space: nowrap"), gap=1), gap=10)


def ask(sl, state="", who="Moses", out=None, m=mins(ASKED, T1)):
    return pt.ask_card(head1(m), [price_line(c, "Out" if c is out else None, state) for c in CHECK], pt.foot(sl, who))


p1 = k.phone(prices_hero(), k.body(ask(pt.slide(SAME_W)), col(list_head(), list_card([price_row(p) for p in LIST[:2]]), gap=9), gap=20, pad="14px 16px 0"), k.tabbar("Prices", {"Prices": 1}))

# ── 2 · one changed ──────────────────────────────────────────────────────────
QUICK = ("+1,000", "+2,000", "+3,000")
assert NOW - WAS == 2_000


def edit(new=NOW, focus="price"): return pt.editor(CNAME, gut[1], 0, "", WAS, new=new, focus=focus, only_price=True, words=("Same", "Out"), h=66)


def lines2(new=NOW, focus="price"):
    """The three lines in their order; the one they touch opens where it stands. The last runs under the pad: it scrolls."""
    flat = lambda c: f'<div style="background: #fff; border-radius: 16px; padding: 0 10px">{price_line(c, h=56).replace("padding: 4px 0;", "padding: 2px 0;", 1)}</div>'
    return [edit(new, focus) if c is gut else flat(c) for c in CHECK]


head2 = lambda: pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2), X, 44)


def foot2(sl, pad=True, mode="inline", on="+2,000", who="Moses"):
    return pt.foot(sl, who, extra=pt.typed(QUICK, on) if pad else "", mode=mode)


p2 = k.phone(k.body(head2(), k.body(*lines2(), gap=12, pad="0"), gap=12, pad="8px 16px 0"), foot2(pt.slide(SEND_W), mode="dock"))


# ── 3 · an item Moses wants ──────────────────────────────────────────────────
def item(v=ITEM["price"], on="Price", focus="price"):
    """The shared editor. What he asked is a guide: the same box, grey, no pencil."""
    e = pt.editor(ITEM["name"], "valley", ITEM["qty"], ITEM["unit"], v, new=None if v else "", on=on, focus=focus, words=("Price", "Out"), labels=("Asked", "Price"))
    if on == "Out": return e
    q = f"border: 1px solid {k.DASH}; border-radius: 14px; background: #fff"
    assert q in e
    return e.replace(q, f"border: 0; border-radius: 14px; background: {TILE}", 1).replace(ic("edit", 15, 2.4), "", 1)


ITEM_TOTAL = ITEM["qty"] * ITEM["price"]
assert ITEM_TOTAL == 420_000
SI = f'New price · {n(ITEM["price"])}'
p3 = k.phone(k.body(pt.face_head("ML", "Moses asks", "Sourcing · 1 item", mins(ITEM_AT, ITEM_T), X, 44), item(), track("Listed"), gap=12, pad="12px 16px 0"),
             pt.foot(pt.slide(SI), "Moses", money=ITEM_TOTAL, extra=k.keypad(52, True), mode="dock"))


# ── 4 · your prices ──────────────────────────────────────────────────────────
TODAY = {c[0]: (c[0], c[1], c[2], NOW if c is gut else c[3], MON, "") for c in CHECK}      # answered this morning
rows4 = [price_row(TODAY[CNAME], saved=SAVED_AT), *map(price_row, LIST), price_row(TODAY["Iron sheet G30"])]
p4 = k.phone(prices_hero(True), k.body(list_head(True), list_card(rows4, True), gap=10, pad="14px 16px 0"), k.tabbar("Prices"))


# ── beside the phones ────────────────────────────────────────────────────────
def label(t): return f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
def piece(t, note, *inner, bg=None):
    return col(label(t), f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg or k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


lock = f'<div style="text-align: center; padding: 6px 0 4px">{mono(ASKED, 52, 500, "#fff", "line-height: 58px")}<br>{txt("Monday 19 October", 15, 600, "#D5DBEA")}</div>' + pt.notice("ML", f"Moses asks · {ASKS} prices", pt.things(*[(c[1], c[0], n(c[3]) + ("" if c[2] == "pc" else f"/{c[2]}")) for c in CHECK]), (SAME_W, "Open"))
decided = lambda w, v, i=gut[1], nm=CNAME, t=SAVED_AT: pt.notice("ML", w, pt.things((i, nm, n(v))), when=t)
NP = FL[3] + 1_000
TOTAL = MANY[0] * MANY[1]
assert TOTAL == 350_000 and MANY[1] < FL[3]
many = pt.editor(FL[0], FL[1], MANY[0], "pcs", FL[3], new=MANY[1], labels=("From", "Price"), sw=False)
side = col(f'<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("1 · Lock screen · " + ASKED, "one tap, not opened · Undo 10 s", lock, bg=k.NAVY3),
           piece("2 · After Send", "With Moses, then one of these two comes", track("Price saved", True), decided("Price saved", NOW), decided("Old price kept", WAS)),
           piece("2 · One is Out", "open · Out · slide", ask(pt.slide(pt.says((ASKS - 1, "Same"), (1, "Out"))), out=gut, m=mins(ASKED, T2))),
           piece("3 · Out", "open · Out · slide", item(on="Out"), pt.foot(pt.slide("Out"), "Moses", mode="inline")),
           piece("3 · After Send", "With Moses, then one of these two comes", track("Listed", True), *[decided(w, ITEM["price"], "valley", ITEM["name"], LISTED_AT) for w in ("Listed", "Not listed")]),
           piece(f"4 · From {MANY[0]} · cheaper", f"{MANY[0]} × {n(MANY[1])} = {n(TOTAL)}", many,
                 k.dock(pt.typed(("−500", "−1,000", "−1,500"), "−500"), row(txt(f"Total for {MANY[0]} pcs", 14, 700, "#fff", "flex: 1"), mono(n(TOTAL), 22, 600, "#fff")), pt.gets("Moses"), pt.slide(f"New price · {n(MANY[1])} from {MANY[0]}"), inline=True)), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


busy = lambda: pt.slide("Sending", "busy")
clear = card(row(f'<span style="width: 38px; height: 38px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 24, 3)}</span>', txt("Nothing waits", 18, 700, GOOD, "flex: 1"), gap=12), pad="9px 12px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
kept = lambda lead, t, sub: pt.offline() + card(row(lead, grow(txt(t, 16, 700, INK, "white-space: nowrap"), txt(sub, 13, 600, SOFT, "white-space: nowrap")), pill("Undo", "line", "undo"), gap=10), pad="12px")
NOTES = {"pressed": "the knob follows the thumb", "sending": "the answer holds its place", "success": "10 s to undo", "error": "nothing to do again", "offline": "kept on this phone · Undo", "empty": "Moses has asked nothing"}
s1 = k.states({"default": ask(pt.slide(SAME_W)), "pressed": ask(pt.slide(SAME_W, "pressed")), "disabled": ask(pt.slide("Loading", "off"), "off", who=""), "sending": ask(busy(), who=""),
               "success": pt.done(SAME_W, "Moses"), "error": pt.error() + ask(pt.SEND_AGAIN(), who=""), "offline": kept(k.av("ML", 44), SAME_W, "Moses asks"), "empty": clear},
              {**NOTES, "default": "nothing changed, nothing for Moses to decide", "disabled": "the prices are still coming"})
two = lambda sl, new=NOW, **a: head2() + "".join(lines2(new, "price" if a.get("pad", True) else "")) + foot2(sl, **a)
went = card(row(tile(gut[1], "blue", 44), grow(txt(CNAME, 15, 700, INK, "white-space: nowrap"), row(pt.struck(WAS), mono(f"→ {n(NOW)}", 15), gap=6), gap=2), gap=10), pad="10px 12px")
s2 = k.states({"default": two(pt.slide(SEND_W)), "pressed": two(pt.slide(SEND_W, "pressed")), "disabled": two(pt.slide("Type the price", "off"), "", on=None, who=""), "sending": two(busy(), pad=False, who=""),
               "success": pt.done(SEND_W, "Moses") + went + track("Price saved", True), "error": pt.error() + two(pt.SEND_AGAIN(), pad=False, who=""), "offline": kept(tile(gut[1], "blue", 44), f"New price {n(NOW)}", CNAME), "empty": clear},
              {**NOTES, "default": "typed, or one quick tap", "disabled": "the price is rubbed out", "sending": "the pad closes", "error": f"the {n(NOW)} stays"})
idock = lambda sl, w="Moses", **a: pt.foot(sl, w, mode="inline", **a)
s3 = k.states({
    "default": item() + idock(pt.slide(SI), money=ITEM_TOTAL), "pressed": item() + idock(pt.slide(SI, "pressed"), money=ITEM_TOTAL),
    "disabled": item(0) + idock(pt.slide("Price or Out?", "off"), ""), "sending": item(focus="") + idock(busy(), ""),
    "success": pt.done(SI, "Moses") + track("Listed", True), "error": pt.error() + item(focus="") + idock(pt.SEND_AGAIN(), ""),
    "offline": kept(tile("valley", "blue", 44), f'New price {n(ITEM["price"])}', ITEM["name"]), "empty": clear},
    {**NOTES, "default": "the pad is above the slide, as on the phone", "disabled": "nothing typed yet", "error": "the price stays typed", "empty": "Moses wants nothing new"})
one = lambda **a: list_card([price_row(FL, **a)])
nope = row(tile("alert", "bad", 40), grow(txt(FL[0], 15, 700, INK, "white-space: nowrap; line-height: 18px"), row(CHIP, txt("Not sent", 13, 700, BAD, "white-space: nowrap"), gap=6), gap=3), pill("Try again", "navy", "retry", 44, "padding: 0 14px 0 12px"), gap=8, extra="min-height: 50px")
s4 = k.states({
    "default": one(), "pressed": one(state="pressed"), "disabled": one(state="off", sub=txt("Loading", 13, 600, SOFT)), "sending": one(state="busy"),
    "success": pt.done(OUT_W, "Moses") + one(out=True), "error": list_card([nope]),
    "offline": kept(tile(FL[1], "plain", 44), "Out", FL[0]), "empty": k.empty("tag", "No prices yet") + pill("Offer an item", "line", "tag")},
    {"default": "one tap, nothing opens", "pressed": "Out darkens", "disabled": "the list is still coming", "sending": "the row holds its place", "success": "10 s to undo · Have it takes its place", "error": "Out is kept", "offline": "kept on this phone · Undo", "empty": "a new supplier"})

# New price (the price ✎ of a row) and Offer an item: one typed price, one slide
npw, ofw = f"New price · {n(NP)}", f"Offer · {n(OFFER[1])}"
def np(new=NP, focus="price"): return pt.editor(FL[0], FL[1], 0, "", FL[3], new=new, focus=focus, only_price=True, sw=False) + (row(pill(f"From {MANY[0]} · cheaper", "line", "chart")) if focus else "")
def of(name=OFFER[0], v=OFFER[1], on=True):
    bar = f'<span style="width: 2px; height: 28px; background: {NAVY}"></span>'
    return (row(X, tile("tag", "blue", 44), txt("Offer an item", 19, 700), gap=10) if on else "") + k.field("Item", txt(name, 19, 700) if name else bar, "on" if not name else "line") + k.field("Price", row(mono(n(v), 26) if v else '<span style="height: 34px"></span>', bar if on and name else "", gap=4), "on" if on and name else "line")


pad = lambda on="": {"extra": pt.typed(QUICK, on)}
def left(w, form, end, lead, sub, err): return {"sending": form() + idock(busy(), ""), "success": pt.done(w, "Moses") + track(end, True), "error": pt.error() + form() + idock(pt.SEND_AGAIN(), ""), "offline": kept(lead, w, sub)}


s5 = k.states({**left(npw, lambda: np(focus=""), "Price saved", tile(FL[1], "blue", 44), FL[0], ""), "default": np() + idock(pt.slide(npw), **pad("+1,000")), "pressed": np() + idock(pt.slide(npw, "pressed"), **pad("+1,000")),
               "disabled": np("") + idock(pt.slide("Type the price", "off"), "", **pad()), "empty": np(None) + idock(pt.slide("Nothing changed", "off"), "", **pad())},
              {**NOTES, "default": "from the price ✎ of a row", "disabled": "the price is rubbed out", "sending": "the pad closes", "error": f"the {n(NP)} stays", "empty": "just opened"})
s6 = k.states({**left(ofw, lambda: of(on=False), "Listed", tile("tag", "blue", 44), OFFER[0], ""), "default": of() + track("Listed") + idock(pt.slide(ofw)), "pressed": of() + track("Listed") + idock(pt.slide(ofw, "pressed")),
               "disabled": of(v=0) + track("Listed") + idock(pt.slide("Type the price", "off"), ""), "empty": of("", 0) + track("Listed") + idock(pt.slide("Item and price", "off"), "")},
              {**NOTES, "default": "the pad is above the slide", "disabled": "no price yet", "error": "the item and the price stay", "empty": "just opened"})

# ── the board ────────────────────────────────────────────────────────────────
TT = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
b = lambda key: " → ".join(map(str, TT(key)))
phones = row(k.page(1, "Moses asks 3", f"{MON} · {T1}", p1, f"All same · by phone {b('same')}"), k.page(2, "One changed", f"{MON} · {T2}", p2, f"One new price · by phone {b('newprice')}"),
             k.page(3, "An item Moses wants", f"{SAT} · {ITEM_T}", p3, f"Price an item · by phone {b('item')}"), k.page(4, "Your prices", f"{MON} · {T4}", p4, f"Out · by phone {b('stock')}"), gap=40, a="flex-start")
main = col(phones, title("1", "All same · slide"), s1, title("2", "One changed · slide"), s2, title("3", "An item he asks for · slide"), s3, title("4", "Out · one tap"), s4, title("4", "New price · slide"), s5, title("4", "Offer an item · slide"), s6, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *TT(x)) for x in ("same", "newprice", "item", "stock")])
top = col(k.ids("Comes in", [("12 15", "Asked"), (14, "Price saved · Old price kept"), (18, "Listed · Not listed")], "in"),
          k.ids("Goes back", [(12, "All same"), ("13 15 27", "New price"), ("15 16", "Out"), (17, "Offered")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Prices", "Prices", "supplier.html · tab 2 of 3 · Namanve Sheets · mirrors Agent Clients and Find", row(main, side, gap=40, a="flex-start") + bars, h=7600, top=top))
