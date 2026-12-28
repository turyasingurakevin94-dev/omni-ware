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
SEND_W = f"Send · 1 new, {ASKS - 1} same"
# our words are the hand-offs' words
for i, j, w in ((12, 8, SAME_W), (13, 8, NEW_W), (27, 8, MANY_W), (17, 8, OFFER_W)): assert w in H[i][j][3], w
for i, w in ((12, f"Moses asks · {ASKS} prices"), (14, f"Price saved · {CNAME} {n(NOW)}"), (14, f"Old price kept · {CNAME} {n(WAS)}"), (18, "Not listed")): assert w in H[i][5][2], w
ITEM_AT, ITEM_T = "09:50", "10:20"


# ── parts only this board has ────────────────────────────────────────────────
def shelf(asked=0):
    """One cell per item they sell: Asked, Have it, Out. The cells are the count."""
    have = COUNT - asked - OUT
    full = {"have": f"background: {MINT}", "asked": f"background: {AMBER}", "out": f"border: 1.5px solid {ON}"}
    cell = lambda s: f'<span style="flex: 1; height: 20px; box-sizing: border-box; border-radius: 3px; {full[s]}"></span>'
    def key(s, c, w): return f'<span style="display: inline-flex; align-items: center; gap: 6px"><span style="width: 10px; height: 10px; box-sizing: border-box; border-radius: 3px; {full[s]}"></span>{mono(c, 15, 600, "#fff")}{txt(w, 13, 600, ON)}</span>'
    return col(f'<div style="display: flex; gap: 2px">{cell("asked") * asked + cell("have") * have + cell("out") * OUT}</div>', row(key("asked", asked, "Asked") if asked else "", key("have", have, "Have it"), key("out", OUT, "Out"), gap=18), gap=10)


def aged(d, unit=""):
    """How old a price is: a clock and its days."""
    return row(txt(f"per {unit}", 13, 600, SOFT) if unit else "", f'<span style="display: inline-flex; align-items: center; gap: 4px; color: {SOFT}; white-space: nowrap">{ic("clock", 14, 2.2)}{mono(d, 13, 600, SOFT)}{txt("days", 13, 600, SOFT)}</span>', gap=8)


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


def out_btn(on=False):
    """The Out half of the shared switch, alone, where the name needs the room."""
    st = f"background: {k.REDSOFT}; color: {k.REDDEEP}" if on else f"background: transparent; color: {INK}"
    return f'<div style="flex: none; padding: 2px; border-radius: 14px; background: {TILE}"><button type="button" aria-pressed="{str(on).lower()}" style="height: 44px; border: 0; border-radius: 12px; padding: 0 11px 0 9px; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 4px; {st}">{ic("ban", 16, 2.6)}Out</button></div>'


def fork(ends, stage=0, end=None):
    """What Moses can say: sent, with him, then one of two ends. stage 0 not sent · 1 with him · 2 decided."""
    def node(f, w, d, now): 
        s = f"background: {GOODBG}; color: {GOOD}" if d else f"border: 1.5px dashed #A39E93; color: {SOFT}"
        c = k.av("ML", 36, NAVY if now else "") if f == "ML" else f'<span style="width: 36px; height: 36px; box-sizing: border-box; border-radius: 999px; display: flex; align-items: center; justify-content: center; {s}">{ic("check" if d else f, 18, 2.4)}</span>'
        return f'<span style="flex: none; min-width: 60px; display: flex; flex-direction: column; align-items: center; gap: 6px">{c}{txt(w, 12, 700 if d or now else 600, INK if now else GOOD if d else SOFT, "white-space: nowrap; line-height: 14px")}</span>'
    ln = lambda d: f'<span style="flex: 1; height: 2px; border-radius: 2px; margin-top: 17px; background: {GOOD if d else LINE}"></span>'
    def e(w, i, good):
        on = end == w
        st = (f"background: {GOODBG if good else pt.BLUEBG}; color: {GOOD if good else pt.BLUE}; border: 1.5px solid transparent" if on else f"border: 1.5px dashed #A39E93; color: {SOFT}")
        return f'<span style="height: 28px; box-sizing: border-box; padding: 0 10px 0 7px; border-radius: 999px; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; {st}">{ic(i, 14, 2.4)}{w}</span>'
    return card(f'<div style="display: flex; align-items: flex-start; gap: 6px">{node("send", "Sent" if stage else "Send", stage > 0, False)}{ln(stage > 0)}{node("ML", "With Moses", False, stage == 1)}{ln(stage > 1)}<span style="display: flex; flex-direction: column; gap: 4px; flex: none">{e(ends[0], "check", True)}{e(ends[1], "undo" if "kept" in ends[1] else "ban", False)}</span></div>', pad="12px 10px")


PRICE_ENDS, ITEM_ENDS, OFFER_ENDS = ("Price saved", "Old price kept"), ("Price saved", "Not listed"), ("Listed", "Not listed")


def field(label, v, tail="", on=True):
    """The shared editor's field, alone: for a price with nothing before it."""
    cur = f'<span style="width: 2px; height: 30px; border-radius: 2px; background: {NAVY}"></span>' if on else ""
    return (f'<div style="flex: 1; min-width: 0; height: 86px; box-sizing: border-box; border: {f"2px solid {NAVY}" if on else f"1px solid {k.DASH}"}; border-radius: 14px; background: #fff; padding: 9px 11px; display: flex; flex-direction: column; justify-content: space-between">'
            f'<span style="height: 18px">{txt(label, 13, 600, SOFT)}</span><span style="display: flex; align-items: center; gap: 4px; height: 34px">{v}{cur}{tail}</span></div>')


def price_row(p):
    out = p[5] == "Out"
    fig = f'<span style="flex: none; height: 26px; padding: 0 9px 0 6px; border-radius: 999px; background: {k.REDSOFT}; color: {k.REDDEEP}; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px">{ic("ban", 14, 2.6)}Out</span>' if out else ""
    return row(tile(p[1], "plain" if out else "blue", 40), grow(txt(p[0], 15, 700, INK, "white-space: nowrap"), aged(days(p[4]))), fig,
               col(mono(n(p[3]), 17, 600, SOFT if out else INK), txt(f"per {p[2]}", 12, 600, SOFT), gap=0, extra="align-items: flex-end"), ic("chev", 16, 2.2, SOFT), gap=8, extra="min-height: 40px")


def list_card(ps): return card("".join(f'<div style="padding: 7px 0; {"border-top: 1px solid " + LINE if i else ""}">{price_row(p)}</div>' for i, p in enumerate(ps)), pad="0 12px")


def prices_hero(asked=0, find=False):
    f = f'<div style="height: 48px; box-sizing: border-box; border-radius: 14px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); display: flex; align-items: center; gap: 10px; padding: 0 14px; color: {ON}; font-size: 15px">{ic("search", 20)}Find an item</div>' if find else ""
    return k.hero(k.hello("Prices", MON), shelf(asked), f, extra="gap: 13px; padding-bottom: 16px")


def list_head(offer=False):
    return row(txt("Your prices", 17, 700), mono(COUNT, 15, 600, SOFT, "flex: 1"), pill("Offer an item", "line", "tag", 44, "padding: 0 13px 0 11px") if offer else ic("chev", 18, 2.2, SOFT), gap=8, extra="padding: 0 4px; min-height: 24px")


SUB = f"Sourcing · {ASKS} prices"
X = k.round_btn("x", "white", 44)


# ── 1 · Moses asks 3 ─────────────────────────────────────────────────────────
def ask(sl, new=False, wait=True, off=False, who=None, ft=None):
    w = (NEW_W if new else SAME_W) if who is None else who
    return pt.ask_card(pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T1) if wait else None), [price_line(c, NOW if new and c is gut else None, off) for c in CHECK],
                       pt.foot(sl, "Moses" if w else "", w) if ft is None else ft)


p1 = k.phone(prices_hero(ASKS), k.body(ask(pt.slide(SAME_W)), list_head(), list_card(LIST[:2]), gap=9, pad="11px 16px 0"), k.tabbar("Prices", {"Prices": 1}))

# ── 2 · one changed ──────────────────────────────────────────────────────────
QUICK = ("+1,000", "+2,000", "+3,000")
assert NOW - WAS == 2_000


def edit(new=NOW, out=False): return pt.editor(CNAME, gut[1], 0, "", WAS, new=new, ctl=out_btn(out), only_price=True)
one = lambda c: card(price_line(c), pad="1px 12px")
p2 = k.phone(k.body(pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2), X), *[edit() if c is gut else one(c) for c in CHECK], gap=9, pad="13px 16px 0"),
             k.dock(pt.quick(QUICK, "+2,000"), k.keypad(44, True), pt.gets("Moses", NEW_W), pt.slide(SEND_W)))


# ── 3 · an item Moses wants ──────────────────────────────────────────────────
def wants(ctl=""):
    return card(row(tile(ITEM["name"] and "valley", "blue", 72), grow(txt(ITEM["name"], 18, 700, INK, "white-space: nowrap"),
                f'<span style="display: flex; align-items: baseline; gap: 6px">{txt("about", 14, 600, SOFT)}{mono(ITEM["qty"], 38, 600, INK, "line-height: 42px")}{txt(ITEM["unit"], 16, 700, SOFT)}</span>', gap=0), ctl, gap=14), pad="12px")


def item_field(v=ITEM["price"], out=True):
    return row(field("Price", mono(n(v), 30) if v else "", txt("per pc", 14, 600, SOFT, "margin-left: 5px")), out_btn() if out else "", gap=10)


SI = f'Send · {n(ITEM["price"])}'
p3 = k.phone(k.body(pt.face_head("ML", "Moses asks", "Sourcing · 1 item", mins(ITEM_AT, ITEM_T), X), wants(), item_field(), fork(ITEM_ENDS), gap=14, pad="16px 16px 0"),
             k.dock(k.keypad(52, True), pt.gets("Moses", "New price"), pt.slide(SI)))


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
p4 = k.phone(prices_hero(0, True), k.body(saved_row(), list_head(True), list_card(LIST[:1]), item_open(), list_card(LIST[2:5]), gap=8, pad="10px 16px 0"), k.tabbar("Prices"))


# ── beside the phones ────────────────────────────────────────────────────────
def label(t): return f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
def piece(t, note, *inner, bg=None):
    return col(label(t), f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg or k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


lock = f'<div style="text-align: center; padding: 6px 0 4px">{mono(ASKED, 52, 500, "#fff", "line-height: 58px")}<br>{txt("Monday 19 October", 15, 600, "#D5DBEA")}</div>' + pt.notice("ML", f"Moses asks · {ASKS} prices", pt.things(*[(c[1], c[0], n(c[3])) for c in CHECK]), (SAME_W, "Open"))
decided = lambda w, v: pt.notice("ML", w, pt.things((gut[1], CNAME, n(v))), when=SAVED_AT)
wants_out = row(tile("valley", "plain", 44), grow(txt(ITEM["name"], 16, 700, INK, "white-space: nowrap")), out_btn(True), gap=10)
NP = FL[3] + 1_000
TOTAL = MANY[0] * MANY[1]
assert TOTAL == 350_000 and MANY[1] < FL[3]
many = pt.editor(FL[0], FL[1], MANY[0], "pcs", FL[3], new=MANY[1], ctl=" ").replace(">How many<", ">From<").replace(">Price<", ">Price each<")
assert ">From<" in many and ">Price each<" in many
side = col(f'<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("1 · Lock screen · " + ASKED, "one tap, not opened · Undo 10 s", lock, bg=k.NAVY3),
           piece("2 · After Send", "Moses decides · one of these two comes", fork(PRICE_ENDS, 1), decided("Price saved", NOW), decided("Old price kept", WAS)),
           piece("2 · One is Out", "open · the price · Out · slide",
                 pt.ask_card(pt.face_head("ML", "Moses asks", SUB, mins(ASKED, T2)), [price_line(c, out=c is gut) for c in CHECK], pt.foot(pt.slide(f"Send · 1 Out, {ASKS - 1} same"), "Moses", f"Out · {CNAME}"))),
           piece("3 · Out", "open · Out · slide", card(wants_out, pad="10px 12px"), pt.foot(pt.slide("Send · Out"), "Moses", f'Out · {ITEM["name"]}', mode="inline")),
           piece("4 · New price", "cheaper for many folds in here", pt.editor(FL[0], FL[1], 0, "", FL[3], new=NP, ctl=" ", only_price=True, note="Moses decides"),
                 row(pill(f"From {MANY[0]} · cheaper", "line", "chart")),
                 k.dock(pt.quick(QUICK, "+1,000"), k.keypad(44, True), pt.gets("Moses", f"New price · {FL[0]} {n(NP)}"), pt.slide(f"Send · {n(NP)}"), inline=True)),
           piece(f"4 · From {MANY[0]} · cheaper", f"{MANY[0]} × {n(MANY[1])} = {n(TOTAL)}", many,
                 k.dock(pt.quick(("−500", "−1,000", "−1,500"), "−500"), k.keypad(44, True), row(txt(f"Total for {MANY[0]} pcs", 14, 700, "#fff", "flex: 1"), mono(n(TOTAL), 22, 600, "#fff")), pt.gets("Moses", MANY_W), pt.slide(f"Send · {n(MANY[1])} each"), inline=True)),
           piece("4 · Offer an item", "Moses answers · Listed or Not listed", row(X, tile("tag", "blue", 44), txt("Offer an item", 19, 700), gap=10),
                 field("Item", txt(OFFER[0], 20, 700), on=False), field("Price", mono(n(OFFER[1]), 30), txt("per pc", 14, 600, SOFT, "margin-left: 5px")), fork(OFFER_ENDS),
                 pt.foot(pt.slide("Offer"), "Moses", OFFER_W, mode="inline")), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


busy = lambda: pt.slide("Sending", "busy")
clear = lambda t="Nothing waits": k.empty("check", t)
keep = k.chip("Not sent yet", "warn", "clock")
sent_card = lambda new: ask("", new, wait=False, ft='<div style="height: 6px"></div>')
def ask_states(new, w, dis, dis_note, more, note):
    return k.states({"default": ask(pt.slide(w), new), "pressed": ask(pt.slide(w, "pressed"), new), "disabled": dis, "sending": ask(busy(), new, who=""),
                     "success": pt.done(w.replace("Send · ", ""), "Moses") + more, "error": pt.error() + ask(pt.SEND_AGAIN(), new, who=""), "offline": pt.offline() + sent_card(new), "empty": clear()},
                    {"default": note, "pressed": "the knob follows the thumb", "disabled": dis_note, "sending": "the answer holds its place", "success": "10 s to undo", "error": "nothing to do again", "offline": "kept on this phone", "empty": "Moses has asked nothing"})


s1 = ask_states(False, SAME_W, ask(pt.slide("Loading", "off"), off=True, who=""), "the prices are still coming", "", "nothing changed, nothing for Moses to save")
s2 = ask_states(True, SEND_W, edit("") + pt.foot(pt.slide("Type the price", "off"), mode="inline"), "the price is rubbed out", fork(PRICE_ENDS, 1), "one line changed")
idock = lambda sl, w="New price": pt.foot(sl, "Moses" if w else "", w, mode="inline")
s3 = k.states({
    "default": item_field() + idock(pt.slide(SI)), "pressed": item_field() + idock(pt.slide(SI, "pressed")),
    "disabled": item_field(0) + idock(pt.slide("Price or Out?", "off"), ""), "sending": item_field() + idock(busy(), ""),
    "success": pt.done(f'New price · {n(ITEM["price"])}', "Moses") + fork(ITEM_ENDS, 1), "error": pt.error() + item_field() + idock(pt.SEND_AGAIN(), ""),
    "offline": pt.offline() + card(row(tile("valley", "blue", 44), grow(txt(ITEM["name"], 15, 700)), mono(n(ITEM["price"]), 18), gap=10), pad="10px 12px"), "empty": clear()},
    {"default": "the price is typed once", "pressed": "the knob follows the thumb", "disabled": "nothing typed yet", "sending": "the price holds its place", "success": "10 s to undo", "error": "the price stays typed", "offline": "kept on this phone", "empty": "Moses wants nothing new"})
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
main = col(phones, title("1", "All same · slide"), s1, title("2", "Send · slide"), s2, title("3", "An item he asks for · slide"), s3, title("4", "Have it | Out · one tap"), s4, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *TT(x)) for x in ("same", "newprice", "item", "stock")])
top = col(k.ids("Comes in", [(12, "Asked"), (14, "Price saved · Old price kept"), (15, "Asked for an item"), (18, "Listed")], "in"),
          k.ids("Goes back", [(12, "All same"), ("13 15 27", "New price"), ("15 16", "Out"), (17, "Offered")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Prices", "Prices", "supplier.html · tab 2 of 3 · Namanve Sheets · mirrors Agent Clients and Find", row(main, side, gap=40, a="flex-start") + bars, h=4325, top=top))
