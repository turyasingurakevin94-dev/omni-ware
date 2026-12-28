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
ITEM_AT, ITEM_T = "09:50", "10:20"


# ── parts only this board has ────────────────────────────────────────────────
def counts(asked=0):
    """What they sell, counted: a tap shows only those."""
    have = COUNT - asked - OUT
    def t(c, v, w): return f'<button type="button" aria-label="Show {w}" style="height: 44px; padding: 0 14px 0 12px; border: 1px solid rgba(255,255,255,.18); border-radius: 999px; background: rgba(255,255,255,.08); display: flex; align-items: center; gap: 7px"><span style="width: 9px; height: 9px; border-radius: 999px; background: {c}"></span>{mono(v, 16, 600, "#fff")}{txt(w, 13, 600, ON)}</button>'
    return row(t(AMBER, asked, "Asked") if asked else "", t(MINT, have, "Have it"), t("#F0A8A0", OUT, "Out"), gap=7)


OLD = 30


def aged(d, unit=""):
    """How old a price is: a clock and its days. At 30 days it turns amber: that is why he asks."""
    c = k.WARN if d >= OLD else SOFT
    return row(txt(f"per {unit}", 13, 600, SOFT) if unit else "", f'<span style="display: inline-flex; align-items: center; gap: 4px; color: {c}; white-space: nowrap">{ic("clock", 14, 2.4)}{mono(d, 13, 600, c)}{txt("days", 13, 700 if d >= OLD else 600, c)}</span>', gap=8)


def answer(price, new=None, off=False, out=False):
    """A line's answer, a button: the price with its pencil, and the word it goes with."""
    bg, fg = (pt.BLUEBG, pt.BLUE) if new else (TILE, SOFT) if off else (GOODBG, GOOD)
    w = "Out" if out else "New price" if new else "Same"
    if out: bg, fg = k.REDSOFT, k.REDDEEP
    return (f'<button type="button" aria-label="{n(new or price)}, {w}. Change" style="flex: none; width: 100px; height: 48px; border: 1px solid {"#BFE3CC" if not (new or off or out) else "transparent"}; box-sizing: border-box; padding: 0; border-radius: 12px; background: {bg}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">'
            f'<span style="display: inline-flex; align-items: center; gap: 6px; color: {SOFT if off else fg}">{mono(n(new or price), 17, 600, SOFT if out else INK, "text-decoration: line-through" if out else "")}{ic("edit", 14, 2.2)}</span><span style="display: inline-flex; align-items: center; gap: 3px; font-size: 12px; font-weight: 700; color: {fg}">{ic("ban", 12, 3) if out else "" if new or off else ic("check", 12, 3)}{w}</span></button>')


def price_line(c, new=None, off=False, out=False):
    name, icon, unit, price, d = c
    sub = row(pt.struck(price), txt(f"per {unit}", 13, 600, SOFT), gap=6) if new else aged(d, unit)
    return row(tile(icon, "plain" if out else "blue", 40), grow(txt(name, 15, 700, INK, "white-space: nowrap"), sub), answer(price, new, off, out), gap=8, extra="min-height: 48px; padding: 6px 0")


SENT = [("Sent", "send"), ("With Moses", "clock")]
LISTED, ANSWER = SENT + [("Listed", "tag")], SENT + [("Answer", "chat")]


def track(chain, sent=False): return card(pt.steps(1, 1, chain=chain) if sent else pt.steps(0, chain=chain), pad="13px 8px 11px")




def price_row(p):
    """Out sits where the unit was: two things on a row, not three."""
    out = p[5] == "Out"
    under = f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 700; color: {k.REDDEEP}">{ic("ban", 13, 2.8)}Out</span>' if out else txt(f"per {p[2]}", 12, 600, SOFT)
    return row(tile(p[1], "plain" if out else "blue", 40), grow(txt(p[0], 15, 700, INK, "white-space: nowrap"), aged(days(p[4]))),
               col(mono(n(p[3]), 17, 600, SOFT if out else INK), under, gap=0, extra="align-items: flex-end"), ic("chev", 16, 2.2, SOFT), gap=8, extra="min-height: 40px")


def list_card(ps, opened=None):
    """One card; the open item stays in its place in it. ps: items, or markup for the open one."""
    return card("".join(f'<div style="{"margin: 0 -12px" if isinstance(p, str) else "padding: 7px 0"}; {"border-top: 1px solid " + LINE if i and not isinstance(p, str) and not isinstance(ps[i - 1], str) else ""}">{p if isinstance(p, str) else price_row(p)}</div>' for i, p in enumerate(ps)), pad="0 12px")


def prices_hero(asked=0, find=False):
    f = f'<div style="height: 48px; box-sizing: border-box; border-radius: 14px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); display: flex; align-items: center; gap: 10px; padding: 0 14px; color: {ON}; font-size: 15px">{ic("search", 20)}Find an item</div>' if find else ""
    return k.hero(k.hello("Prices", MON), counts(asked), f, extra="gap: 13px; padding-bottom: 16px")


def list_head(offer=False):
    return row(txt("Your prices", 17, 700), mono(COUNT, 15, 600, SOFT, "flex: 1"), pill("Offer an item", "line", "tag", 44, "padding: 0 13px 0 11px") if offer else ic("chev", 18, 2.2, SOFT), gap=8, extra="padding: 0 4px; min-height: 24px")


SUB = f"Sourcing · {ASKS} prices"
X = k.round_btn("x", "white", 44)


# ── 1 · Moses asks 3 ─────────────────────────────────────────────────────────
def ask(sl, new=False, wait=True, off=False, who="Moses", ft=None):
    return pt.ask_card(pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T1) if wait else None), [price_line(c, NOW if new and c is gut else None, off) for c in CHECK],
                       pt.foot(sl, who) if ft is None else ft)


p1 = k.phone(prices_hero(ASKS), k.body(ask(pt.slide(SAME_W)), list_head(), list_card(LIST[:2]), gap=9, pad="11px 16px 0"), k.tabbar("Prices", {"Prices": 1}))

# ── 2 · one changed ──────────────────────────────────────────────────────────
QUICK = ("+1,000", "+2,000", "+3,000")
assert NOW - WAS == 2_000


def edit(new=NOW, focus="price"): return pt.editor(CNAME, gut[1], 0, "", WAS, new=new, focus=focus, only_price=True, words=("Same", "Out"), h=80)


def rest():
    """The lines that stay Same, folded to one card while one is open. A tap opens them again."""
    ls = [row(ic(c[1], 19, 2, pt.BLUE), txt(c[0], 15, 700, INK, "flex: 1; white-space: nowrap; text-align: left"), mono(n(c[3]), 16), f'<span style="display: inline-flex; align-items: center; gap: 3px; font-size: 13px; font-weight: 700; color: {GOOD}">{ic("check", 13, 3)}Same</span>', gap=8, extra="height: 28px") for c in CHECK if c is not gut]
    return f'<button type="button" style="width: 100%; border: 1px solid {LINE}; border-radius: 16px; background: #fff; color: {INK}; padding: 8px 12px; display: block">{"".join(ls)}</button>'


head2 = lambda: pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2), X, 44)
foot2 = lambda sl, pad=True, mode="inline", who="Moses", on="+2,000": pt.foot(sl, who, extra=pt.typed(QUICK, on) if pad else "", mode=mode)
p2 = k.phone(k.body(head2(), rest(), edit(), gap=10, pad="12px 16px 0"), foot2(pt.slide(SEND_W), mode="dock"))


# ── 3 · an item Moses wants ──────────────────────────────────────────────────
def item(v=ITEM["price"], on="New price", focus="price"):
    """The shared editor. How many he wants is only a guide, so it is words, not a field."""
    e = pt.editor(ITEM["name"], "valley", ITEM["qty"], ITEM["unit"], v, new=None if v else "", on=on, focus=focus, words=("New price", "Out"), labels=("Moses wants about", "Price each"))
    if on == "Out": return e
    e = e.replace(f"border: 2px solid transparent; border-radius: 14px; background: {k.BG}; padding: 10px 11px", "border: 2px solid transparent; background: none; padding: 10px 2px", 1)
    big = mono(ITEM["qty"], 29)
    assert big in e
    return e.replace(big, mono(ITEM["qty"], 40, 600, INK, "line-height: 40px"), 1).replace(pt.struck(0), "").replace(pt.struck(v) if v else "\0", "")


SI = f'New price · {n(ITEM["price"])}'
p3 = k.phone(k.body(pt.face_head("ML", "Moses asks", "Sourcing · 1 item", mins(ITEM_AT, ITEM_T), X, 44), item(), track(LISTED), gap=12, pad="12px 16px 0"),
             pt.foot(pt.slide(SI), "Moses", extra=k.keypad(52, True), mode="dock"))


# ── 4 · your prices ──────────────────────────────────────────────────────────
def saved_row():
    return card(row(k.av("ML", 40), grow(row(txt("Price saved", 15, 700, GOOD), mono(SAVED_AT, 13, 500, SOFT), gap=7), txt(CNAME, 13, 600, INK, "white-space: nowrap")),
                    col(pt.struck(WAS, 13), mono(n(NOW), 18), gap=0, extra="align-items: flex-end"), gap=10), pad="8px 12px", extra=f"background: {GOODBG}; border-color: #BFE3CC")


def item_open(on="Have it", state="", sub="", lead="", ft=""):
    """The one open item: Have it | Out, and New price. Nothing else."""
    b = f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="flex: 1; height: 48px; box-sizing: border-box; border-radius: 14px; border: 1.5px solid {k.DASH if state in ("off", "busy") else NAVY}; background: #fff; color: {SOFT if state in ("off", "busy") else INK}; padding: 0; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap">{ic("edit", 15, 2.2)}New price</button>'
    top = row(lead or tile(FL[1], "blue", 40), grow(txt(FL[0], 16, 700), sub or aged(days(FL[4]))), col(mono(n(FL[3]), 20), txt(f"per {FL[2]}", 12, 600, SOFT), gap=0, extra="align-items: flex-end"), gap=10)
    return f'<div style="border: 2px solid {NAVY}; border-radius: 16px; background: #fff; padding: 9px 10px 10px; display: flex; flex-direction: column; gap: 9px">{top}{row(pt.switch(on, ("Have it", "Out"), state=state), b, gap=8)}{ft}</div>'


assert [p[0] for p in LIST[:2]] == ["Gutter 4 in", FL[0]]
p4 = k.phone(prices_hero(0, True), k.body(saved_row(), list_head(True), list_card([LIST[0], item_open(), *LIST[2:]]), gap=9, pad="10px 16px 0"), k.tabbar("Prices"))


# ── beside the phones ────────────────────────────────────────────────────────
def label(t): return f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
def piece(t, note, *inner, bg=None):
    return col(label(t), f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg or k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


lock = f'<div style="text-align: center; padding: 6px 0 4px">{mono(ASKED, 52, 500, "#fff", "line-height: 58px")}<br>{txt("Monday 19 October", 15, 600, "#D5DBEA")}</div>' + pt.notice("ML", f"Moses asks · {ASKS} prices", pt.things(*[(c[1], c[0], n(c[3])) for c in CHECK]), (SAME_W, "Open"))
decided = lambda w, v, i=gut[1], nm=CNAME, t=SAVED_AT: pt.notice("ML", w, pt.things((i, nm, n(v))), when=t)
NP = FL[3] + 1_000
TOTAL = MANY[0] * MANY[1]
assert TOTAL == 350_000 and MANY[1] < FL[3]
many = pt.editor(FL[0], FL[1], MANY[0], "pcs", FL[3], new=MANY[1], labels=("From", "Price each"), sw=False)
side = col(f'<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("1 · Lock screen · " + ASKED, "one tap, not opened · Undo 10 s", lock, bg=k.NAVY3),
           piece("2 · After Send", "With Moses, then one of these two comes", track(ANSWER, True), decided("Price saved", NOW), decided("Old price kept", WAS)),
           piece("2 · One is Out", "open · the price · Out · slide",
                 pt.ask_card(pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2)), [price_line(c, out=c is gut) for c in CHECK], pt.foot(pt.slide(pt.says((ASKS - 1, "Same"), (1, "Out"))), "Moses"))),
           piece("3 · Out", "open · Out · slide", item(on="Out"), pt.foot(pt.slide("Out"), "Moses", mode="inline")),
           piece("3 · After Send", "With Moses, then one of these two comes", track(LISTED, True), *[decided(w, ITEM["price"], "valley", ITEM["name"], "10:40") for w in ("Listed", "Not listed")]),
           piece("4 · New price", "cheaper for many folds in here", pt.editor(FL[0], FL[1], 0, "", FL[3], new=NP, only_price=True, sw=False),
                 row(pill(f"From {MANY[0]} · cheaper", "line", "chart")),
                 pt.foot(pt.slide(f"New price · {n(NP)}"), "Moses", extra=pt.typed(QUICK, "+1,000"), mode="inline")),
           piece(f"4 · From {MANY[0]} · cheaper", f"{MANY[0]} × {n(MANY[1])} = {n(TOTAL)}", many,
                 k.dock(pt.typed(("−500", "−1,000", "−1,500"), "−500"), row(txt(f"Total for {MANY[0]} pcs", 14, 700, "#fff", "flex: 1"), mono(n(TOTAL), 22, 600, "#fff")), pt.gets("Moses"), pt.slide(f"{n(MANY[1])} each from {MANY[0]}"), inline=True)),
           piece("4 · Offer an item", "Moses answers · Listed or Not listed", row(X, tile("tag", "blue", 44), txt("Offer an item", 19, 700), gap=10),
                 k.field("Item", txt(OFFER[0], 19, 700)), k.field("Price each", row(mono(n(OFFER[1]), 26), f'<span style="width: 2px; height: 28px; background: {NAVY}"></span>', gap=4), "on"), track(LISTED),
                 pt.foot(pt.slide(f"Offer · {n(OFFER[1])}"), "Moses", mode="inline")), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


busy = lambda: pt.slide("Sending", "busy")
clear = lambda t="Nothing waits": k.empty("check", t)
keep = k.chip("Not sent yet", "warn", "clock")
sent_card = lambda new: ask("", new, wait=False, ft='<div style="height: 6px"></div>')
NOTES = {"pressed": "the knob follows the thumb", "sending": "the answer holds its place", "success": "10 s to undo", "error": "nothing to do again", "offline": "kept on this phone", "empty": "Moses has asked nothing"}
s1 = k.states({"default": ask(pt.slide(SAME_W)), "pressed": ask(pt.slide(SAME_W, "pressed")), "disabled": ask(pt.slide("Loading", "off"), off=True, who=""), "sending": ask(busy(), who=""),
               "success": pt.done(SAME_W, "Moses"), "error": pt.error() + ask(pt.SEND_AGAIN(), who=""), "offline": pt.offline() + sent_card(False), "empty": clear()},
              {**NOTES, "default": "nothing changed, nothing for Moses to decide", "disabled": "the prices are still coming"})
two = lambda sl, new=NOW, **a: head2() + rest() + edit(new, "price" if a.get("pad", True) else "") + foot2(sl, **a)
s2 = k.states({"default": two(pt.slide(SEND_W)), "pressed": two(pt.slide(SEND_W, "pressed")), "disabled": two(pt.slide("Type the price", "off"), "", who="", on=None), "sending": two(busy(), pad=False, who=""),
               "success": pt.done(SEND_W, "Moses") + track(ANSWER, True), "error": pt.error() + two(pt.SEND_AGAIN(), pad=False, who=""), "offline": pt.offline() + sent_card(True), "empty": clear()},
              {**NOTES, "default": "typed, or one quick tap", "disabled": "the price is rubbed out", "sending": "the pad closes", "error": f"the {n(NOW)} stays"})
idock = lambda sl, w="Moses": pt.foot(sl, w, mode="inline")
s3 = k.states({
    "default": item() + idock(pt.slide(SI)), "pressed": item() + idock(pt.slide(SI, "pressed")),
    "disabled": item(0) + idock(pt.slide("Price or Out?", "off"), ""), "sending": item(focus="") + idock(busy(), ""),
    "success": pt.done(SI, "Moses") + track(LISTED, True), "error": pt.error() + item(focus="") + idock(pt.SEND_AGAIN(), ""),
    "offline": pt.offline() + card(row(tile("valley", "blue", 44), grow(txt(ITEM["name"], 15, 700)), mono(n(ITEM["price"]), 18), gap=10), pad="10px 12px"), "empty": clear()},
    {**NOTES, "default": "the pad is above the slide, as on the phone", "disabled": "nothing typed yet", "error": "the price stays typed", "empty": "Moses wants nothing new"})
say = lambda t, c=SOFT: txt(t, 13, 700, c)
s4 = k.states({
    "default": item_open(), "pressed": item_open(state="pressed"), "disabled": item_open("", "off", say("Loading")), "sending": item_open("Out", "busy", say("Sending")),
    "success": pt.done(OUT_W, "Moses") + item_open("Out"), "error": item_open(sub=say("Not sent", BAD), lead=tile("alert", "bad", 40), ft=pill("Send again", "navy", "retry")),
    "offline": item_open("Out", sub=row(keep), lead=tile("wifi", "warn", 40)), "empty": k.empty("tag", "No prices yet") + pill("Offer an item", "line", "tag")},
    {"default": "one tap: Out, or Have it", "pressed": "Out darkens", "disabled": "the list is still coming", "sending": "the row holds its place", "success": "10 s to undo", "error": "still Have it", "offline": "kept on this phone", "empty": "a new supplier"})

# ── the board ────────────────────────────────────────────────────────────────
TT = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
b = lambda key: " → ".join(map(str, TT(key)))
phones = row(k.page(1, "Moses asks 3", f"{MON} · {T1}", p1, f"All same · {b('same')}"), k.page(2, "One changed", f"{MON} · {T2}", p2, f"One new price · {b('newprice')}"),
             k.page(3, "An item Moses wants", f"{SAT} · {ITEM_T}", p3, f"Price an item · {b('item')}"), k.page(4, "Your prices", f"{MON} · {T4}", p4, f"Out · {b('stock')}"), gap=40, a="flex-start")
main = col(phones, title("1", "All same · slide"), s1, title("2", "One changed · slide"), s2, title("3", "An item he asks for · slide"), s3, title("4", "Have it | Out · one tap"), s4, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *TT(x)) for x in ("same", "newprice", "item", "stock")])
top = col(k.ids("Comes in", [(12, "Asked"), (14, "Price saved · Old price kept"), (15, "Asked for an item"), (18, "Listed · Not listed")], "in"),
          k.ids("Goes back", [(12, "All same"), ("13 15 27", "New price"), ("15 16", "Out"), (17, "Offered")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Prices", "Prices", "supplier.html · tab 2 of 3 · Namanve Sheets · mirrors Agent Clients and Find", row(main, side, gap=40, a="flex-start") + bars, h=5150, top=top))
