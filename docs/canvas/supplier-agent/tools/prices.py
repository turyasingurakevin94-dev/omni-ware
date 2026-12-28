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
ITEM_AT, ITEM_T = "10:11", "10:23"


# ── parts only this board has ────────────────────────────────────────────────
def counts():
    """What they sell, counted: a tap shows only those."""
    def t(c, v, w): return f'<button type="button" aria-label="Show {w}" style="height: 44px; padding: 0 14px 0 12px; border: 1px solid rgba(255,255,255,.18); border-radius: 999px; background: rgba(255,255,255,.08); display: flex; align-items: center; gap: 7px"><span style="width: 9px; height: 9px; border-radius: 999px; background: {c}"></span>{mono(v, 16, 600, "#fff")}{txt(w, 13, 600, ON)}</button>'
    return row(t(MINT, COUNT - OUT, "Have it"), t("#F0A8A0", OUT, "Out"), gap=7)


OLD = 30
assert min(c[4] for c in CHECK) > OLD                              # that is why he asks


def aged(d):
    """How old a price is: a clock and its days."""
    return f'<span style="display: inline-flex; align-items: center; gap: 4px; color: {SOFT}; white-space: nowrap">{ic("clock", 14, 2.4)}{mono(d, 13, 600, SOFT)}{txt("days", 13, 600, SOFT)}</span>'


def price_line(c, on=None, state="", h=70):
    """Denis's line with only a price in it: tile · name · price and pencil · Same | Out. The unit is said only when it is not pc."""
    name, icon, unit, price, _ = c
    l = pt.line(name, icon, 1, unit, price, on=on, only_price=True, words=("Same", "Out"), h=h, state=state, slim=True)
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


def price_row(p):
    """Out sits where the unit was: two things on a row, not three."""
    out = p[5] == "Out"
    under = f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 700; color: {k.REDDEEP}">{ic("ban", 13, 2.8)}Out</span>' if out else "" if p[2] == "pc" else txt(f"per {p[2]}", 12, 600, SOFT)
    return row(tile(p[1], "plain" if out else "blue", 40), grow(txt(p[0], 15, 700, INK, "white-space: nowrap"), aged(days(p[4]))),
               col(mono(n(p[3]), 17, 600, SOFT if out else INK), under, gap=0, extra="align-items: flex-end"), ic("chev", 16, 2.2, SOFT), gap=8, extra="min-height: 40px")


def list_card(ps):
    """One card, whole rows. ps: items, or markup for the row that is open or just saved (a tinted band in its place)."""
    band = lambda i: 0 <= i < len(ps) and isinstance(ps[i], str)
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">' + "".join(p if band(i) else f'<div style="margin: 0 12px; padding: 7px 0; {"border-top: 1px solid " + LINE if i and not band(i - 1) else ""}">{price_row(p)}</div>' for i, p in enumerate(ps)) + '</div>'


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
    old = f'<span style="display: inline-flex; align-items: center; gap: 4px">{ic("clock", 14, 2.4)}over {OLD} days</span>'
    return row(k.av("ML", 48), grow(row(txt("Moses asks", 20, 700, INK, "flex: 1; letter-spacing: -.01em; white-space: nowrap; line-height: 26px"), pt.clock(m)), row(txt(SUB + " ·", 13, 600, SOFT, "white-space: nowrap"), txt(old, 13, 700, k.WARN, "white-space: nowrap"), gap=5), gap=1), gap=10)


def ask(sl, state="", who="Moses", out=None, m=mins(ASKED, T1)):
    return pt.ask_card(head1(m), [price_line(c, "Out" if c is out else None, state) for c in CHECK], pt.foot(sl, who))


p1 = k.phone(prices_hero(), k.body(ask(pt.slide(SAME_W)), col(list_head(), list_card(LIST[:2]), gap=9), gap=20, pad="14px 16px 0"), k.tabbar("Prices", {"Prices": 1}))

# ── 2 · one changed ──────────────────────────────────────────────────────────
QUICK = ("+1,000", "+2,000", "+3,000")
assert NOW - WAS == 2_000


def edit(new=NOW, focus="price"): return pt.editor(CNAME, gut[1], 0, "", WAS, new=new, focus=focus, only_price=True, words=("Same", "Out"), h=66)


def lines2(new=NOW, focus="price"):
    """The three lines in their order; the one they touch opens where it stands."""
    flat = lambda c: f'<div style="background: #fff; border-radius: 16px; padding: 0 10px">{price_line(c, h=62)}</div>'
    return [edit(new, focus) if c is gut else flat(c) for c in CHECK]


def to_moses(sl):
    """The slide ends at his face: who hears, without a line of its own."""
    end = "</div>"
    mid = "right: 16px; text-align: center; font-size: 16px"
    assert sl.endswith(end) and mid in sl
    sl = sl.replace(mid, "right: 68px; text-align: center; font-size: 15px")
    return sl[:-len(end)] + f'<span style="position: absolute; right: 14px; display: flex; align-items: center; gap: 5px; color: {ON}">{ic("bell", 15)}{k.av("ML", 28)}</span>' + end


head2 = lambda: pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2), X, 44)


def foot2(sl, pad=True, mode="inline", on="+2,000"):
    f = pt.foot(sl, extra=pt.typed(QUICK, on, 46) if pad else "", mode=mode)
    assert f.count("padding: 16px 16px 18px") == 1
    return f.replace("padding: 16px 16px 18px", "padding: 14px 16px 12px")


p2 = k.phone(k.body(head2(), k.body(*lines2(), gap=8, pad="0"), gap=12, pad="10px 16px 0"), foot2(to_moses(pt.slide(SEND_W)), mode="dock"))


# ── 3 · an item Moses wants ──────────────────────────────────────────────────
def item(v=ITEM["price"], on="New price", focus="price"):
    """The shared editor. What he asked is a guide: the same box, grey, no pencil."""
    e = pt.editor(ITEM["name"], "valley", ITEM["qty"], ITEM["unit"], v, new=None if v else "", on=on, focus=focus, words=("New price", "Out"), labels=("Asked", "Price"), h=84)
    if v: e = e.replace(mono(f'{ITEM["qty"]} × {n(v)}', 14, 500, SOFT), "")
    if on == "Out": return e
    q = f"border: 1px solid {k.DASH}; border-radius: 14px; background: #fff"
    assert q in e
    return e.replace(q, f"border: 0; border-radius: 14px; background: {TILE}", 1).replace(ic("edit", 14, 2.2), "", 1)


SI = f'New price · {n(ITEM["price"])}'
p3 = k.phone(k.body(pt.face_head("ML", "Moses asks", "Sourcing · 1 item", mins(ITEM_AT, ITEM_T), X, 44), item(), track("Listed"), gap=12, pad="12px 16px 0"),
             pt.foot(pt.slide(SI), "Moses", extra=k.keypad(52, True), mode="dock"))


# ── 4 · your prices ──────────────────────────────────────────────────────────
def saved_row():
    """Just saved: the item itself, first in the list, with his face and the time."""
    return (f'<div style="background: {GOODBG}; padding: 8px 12px">' + row(tile(gut[1], "blue", 40), grow(txt(CNAME, 15, 700, INK, "white-space: nowrap"), row(k.av("ML", 22), txt("Price saved", 13, 700, GOOD), mono(SAVED_AT, 13, 500, SOFT), gap=5), gap=3),
            col(pt.struck(WAS, 13), mono(n(NOW), 17), gap=0, extra="align-items: flex-end"), ic("chev", 16, 2.2, SOFT), gap=8) + '</div>')


def item_open(on="Have it", state="", sub="", lead="", ft="", inlist=False):
    """The one open item: Have it | Out, New price, and who hears."""
    off = state in ("off", "busy")
    b = f'<button type="button"{" disabled" if off else ""} style="flex: 1; height: 48px; box-sizing: border-box; border-radius: 14px; border: 1.5px solid {k.DASH if off else NAVY}; background: #fff; color: {SOFT if off else INK}; padding: 0; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap">New price</button>'
    top = row(lead or tile(FL[1], "blue", 40), grow(txt(FL[0], 16, 700), sub or aged(days(FL[4]))), col(mono(n(FL[3]), 20), "", gap=2, extra="align-items: flex-end"), gap=8)
    hears = f'<span style="flex: none; display: flex; align-items: center; gap: 3px; color: {SOFT}" aria-label="Moses hears">{ic("bell", 15)}{k.av("ML", 26)}</span>'
    inner = top + row(pt.switch(on, ("Have it", "Out"), state=state), hears, b, gap=7) + ft
    box = f"background: {k.BG}; border-top: 1px solid {LINE}; border-bottom: 1px solid {LINE}; padding: 10px 12px" if inlist else "background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12); padding: 10px"
    return f'<div style="{box}; display: flex; flex-direction: column; gap: 9px">{inner}</div>'


assert [p[0] for p in LIST[:2]] == ["Gutter 4 in", FL[0]]
p4 = k.phone(prices_hero(True), k.body(list_head(True), list_card([saved_row(), LIST[0], item_open(inlist=True), *LIST[2:]]), gap=10, pad="14px 16px 0"), k.tabbar("Prices"))


# ── beside the phones ────────────────────────────────────────────────────────
def label(t): return f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
def piece(t, note, *inner, bg=None):
    return col(label(t), f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg or k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


lock = f'<div style="text-align: center; padding: 6px 0 4px">{mono(ASKED, 52, 500, "#fff", "line-height: 58px")}<br>{txt("Monday 19 October", 15, 600, "#D5DBEA")}</div>' + pt.notice("ML", f"Moses asks · {ASKS} prices", pt.things(*[(c[1], c[0], n(c[3])) for c in CHECK]), (SAME_W, "Open"))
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
           piece("3 · After Send", "With Moses, then one of these two comes", track("Listed", True), *[decided(w, ITEM["price"], "valley", ITEM["name"], "10:40") for w in ("Listed", "Not listed")]),
           piece("4 · New price", "cheaper for many folds in here", pt.editor(FL[0], FL[1], 0, "", FL[3], new=NP, only_price=True, sw=False),
                 row(pill(f"From {MANY[0]} · cheaper", "line", "chart")),
                 pt.foot(pt.slide(f"New price · {n(NP)}"), "Moses", extra=pt.typed(QUICK, "+1,000"), mode="inline")),
           piece(f"4 · From {MANY[0]} · cheaper", f"{MANY[0]} × {n(MANY[1])} = {n(TOTAL)}", many,
                 k.dock(pt.typed(("−500", "−1,000", "−1,500"), "−500"), row(txt(f"Total for {MANY[0]} pcs", 14, 700, "#fff", "flex: 1"), mono(n(TOTAL), 22, 600, "#fff")), pt.gets("Moses"), pt.slide(f"New price · {n(MANY[1])} from {MANY[0]}"), inline=True)),
           piece("4 · Offer an item", "Moses answers · Listed or Not listed", row(X, tile("tag", "blue", 44), txt("Offer an item", 19, 700), gap=10),
                 k.field("Item", txt(OFFER[0], 19, 700)), k.field("Price", row(mono(n(OFFER[1]), 26), f'<span style="width: 2px; height: 28px; background: {NAVY}"></span>', gap=4), "on"), track("Listed"),
                 pt.foot(pt.slide(f"Offer · {n(OFFER[1])}"), "Moses", mode="inline")), gap=18, extra="padding-top: 23px")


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
s2 = k.states({"default": two(to_moses(pt.slide(SEND_W))), "pressed": two(to_moses(pt.slide(SEND_W, "pressed"))), "disabled": two(pt.slide("Type the price", "off"), "", on=None), "sending": two(busy(), pad=False),
               "success": pt.done(SEND_W, "Moses") + went + track("Price saved", True), "error": pt.error() + two(pt.SEND_AGAIN(), pad=False), "offline": kept(tile(gut[1], "blue", 44), f"New price {n(NOW)}", CNAME), "empty": clear},
              {**NOTES, "default": "typed, or one quick tap", "disabled": "the price is rubbed out", "sending": "the pad closes", "error": f"the {n(NOW)} stays"})
idock = lambda sl, w="Moses": pt.foot(sl, w, mode="inline")
s3 = k.states({
    "default": item() + idock(pt.slide(SI)), "pressed": item() + idock(pt.slide(SI, "pressed")),
    "disabled": item(0) + idock(pt.slide("Price or Out?", "off"), ""), "sending": item(focus="") + idock(busy(), ""),
    "success": pt.done(SI, "Moses") + track("Listed", True), "error": pt.error() + item(focus="") + idock(pt.SEND_AGAIN(), ""),
    "offline": kept(tile("valley", "blue", 44), f'New price {n(ITEM["price"])}', ITEM["name"]), "empty": clear},
    {**NOTES, "default": "the pad is above the slide, as on the phone", "disabled": "nothing typed yet", "error": "the price stays typed", "empty": "Moses wants nothing new"})
say = lambda t, c=SOFT: txt(t, 13, 700, c)
s4 = k.states({
    "default": item_open(), "pressed": item_open(state="pressed"), "disabled": item_open("", "off", say("Loading")), "sending": item_open("Out", "busy", say("Sending")),
    "success": pt.done(OUT_W, "Moses") + item_open("Out"), "error": item_open("Out", sub=say("Not sent", BAD), lead=tile("alert", "bad", 40), ft=pill("Try again", "navy", "retry")).replace(f"background: {k.REDSOFT}; color: {k.REDDEEP}", f"background: {k.REDSOFT}; color: {k.REDDEEP}; box-shadow: inset 0 0 0 1.5px {k.REDDEEP}"),
    "offline": kept(tile(FL[1], "plain", 44), "Out", FL[0]), "empty": k.empty("tag", "No prices yet") + pill("Offer an item", "line", "tag")},
    {"default": "one tap: Out, or Have it", "pressed": "Out darkens", "disabled": "the list is still coming", "sending": "the row holds its place", "success": "10 s to undo", "error": "Out is kept", "offline": "kept on this phone · Undo", "empty": "a new supplier"})

# ── the board ────────────────────────────────────────────────────────────────
TT = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
b = lambda key: " → ".join(map(str, TT(key)))
phones = row(k.page(1, "Moses asks 3", f"{MON} · {T1}", p1, f"All same · by phone {b('same')}"), k.page(2, "One changed", f"{MON} · {T2}", p2, f"One new price · by phone {b('newprice')}"),
             k.page(3, "An item Moses wants", f"{SAT} · {ITEM_T}", p3, f"Price an item · by phone {b('item')}"), k.page(4, "Your prices", f"{MON} · {T4}", p4, f"Out · by phone {b('stock')}"), gap=40, a="flex-start")
main = col(phones, title("1", "All same · slide"), s1, title("2", "One changed · slide"), s2, title("3", "An item he asks for · slide"), s3, title("4", "Have it | Out · one tap"), s4, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *TT(x)) for x in ("same", "newprice", "item", "stock")])
top = col(k.ids("Comes in", [("12 15", "Asked"), (14, "Price saved · Old price kept"), (18, "Listed · Not listed")], "in"),
          k.ids("Goes back", [(12, "All same"), ("13 15 27", "New price"), ("15 16", "Out"), (17, "Offered")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Prices", "Prices", "supplier.html · tab 2 of 3 · Namanve Sheets · mirrors Agent Clients and Find", row(main, side, gap=40, a="flex-start") + bars, h=5300, top=top))
