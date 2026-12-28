"""Prices: Moses asks, every line already says Same, one slide answers all. Run: python3 prices.py"""
import datetime as dt, sys, types
import kit as k, day, handoffs
from kit import n, mono, txt, row, col, grow, tile, pill, card, ic
from kit import NAVY, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, GOODBG, BAD, MINT, AMBER, MF

try: import scores                                                # the lead's panel; until it exists the card keeps its mark
except ImportError: sys.modules["scores"] = types.SimpleNamespace(panel=lambda f: "<!--SCORES-->")

# ── the facts, read once ─────────────────────────────────────────────────────
MON, SAT = "Mon 19 Oct", "Sat 17 Oct"
ASKED, T1, T2, T4 = "09:15", "09:21", "09:22", "09:40"
mins = lambda a, b: (dt.datetime.strptime(b, "%H:%M") - dt.datetime.strptime(a, "%H:%M")).seconds // 60
when = lambda s: dt.datetime.strptime(s + " 2026", "%a %d %b %Y")
def age(s, at=MON): d = (when(at) - when(s)).days; return "Today" if d == 0 else f"{d} days"
H = {h[0]: h for h in handoffs.H}
CHECK, (CNAME, WAS, NOW), ITEM = day.CHECK, day.CHANGED, day.ITEM
ASKS, COUNT = len(CHECK), day.COUNT
OUT = sum(p[5] == "Out" for p in day.PRICES)
assert (ASKS, COUNT, OUT) == (3, 32, 1) and [c[3] for c in CHECK if c[0] == CNAME] == [WAS]
short = lambda name: " ".join(name.split()[:2])                   # the push's own short name: "Valley gutter"
SAME_W, NEW_W = f"All same · {ASKS}", f"New price · {short(CNAME)} {n(NOW)}"
assert SAME_W in H[12][8][3] and NEW_W in H[13][8][3] and f"Price saved · {short(CNAME)} {n(NOW)}" in H[14][5][2]
ITEM_W = f'New price · {ITEM["name"]} {n(ITEM["price"])}'
ITEM_AT, ITEM_T = "09:50", "10:20"
assert ITEM_W in H[15][8][3] and "Out · Gutter 4 in" in H[16][8][3]
OFFER = ("Flashing 3 m", 21_000)
assert f"Offers {OFFER[0]} · {n(OFFER[1])}" in H[17][8][3]
SEND_W = f"Send · 1 new, {ASKS - 1} same"
P = {p[0]: p for p in day.PRICES}
MANY = (20, 17_500)                                               # sample only: cheaper for many on Flashing 2.4 m


# ── parts only this board has ────────────────────────────────────────────────
def shelf(asked=0):
    """One cell per item they sell: Have it, Asked, Out. The cells are the count."""
    have = COUNT - asked - OUT
    assert have + asked + OUT == COUNT
    cell = lambda st: f'<span style="flex: 1; height: 20px; box-sizing: border-box; border-radius: 3px; {st}"></span>'
    full = {"have": f"background: {MINT}", "asked": f"background: {AMBER}", "out": f"border: 1.5px solid {ON}"}
    cells = cell(full["asked"]) * asked + cell(full["have"]) * have + cell(full["out"]) * OUT
    def key(s, c, w): return f'<span style="display: inline-flex; align-items: center; gap: 6px"><span style="width: 10px; height: 10px; box-sizing: border-box; border-radius: 3px; {full[s]}"></span>{mono(c, 15, 600, "#fff")}{txt(w, 13, 600, ON)}</span>'
    return col(f'<div style="display: flex; gap: 2px">{cells}</div>', row(key("asked", asked, "Asked") if asked else "", key("have", have, "Have it"), key("out", OUT, "Out"), gap=18), gap=10)


def on_card(sl):
    """The slide on a white card: the dock's navy, only as big as the slide."""
    return f'<div style="background: {NAVY}; border-radius: 999px">{sl}</div>'


def caret(h=26): return f'<span style="width: 2px; height: {h}px; border-radius: 2px; background: {NAVY}; flex: none"></span>'
def struck(v, s=13): return mono(n(v), s, 500, FAINT, "text-decoration: line-through")


def answer(price, word, tone="same"):
    """A line's answer, a button: the price and the word it goes with."""
    bg, fg, i = {"same": (GOODBG, GOOD, "check"), "new": ("#E4E6FA", "#3A3F9B", "edit"), "off": (TILE, SOFT, "clock")}[tone]
    return (f'<button type="button" aria-label="{n(price)}, {word}" style="flex: none; width: {86 if tone != "new" else 94}px; height: 48px; border: 0; padding: 0; border-radius: 12px; background: {bg}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">'
            f'{mono(n(price), 16, 600, INK)}<span style="display: inline-flex; align-items: center; gap: 3px; font-size: 12px; font-weight: 700; color: {fg}">{ic(i, 12, 3 if i == "check" else 2.2)}{word}</span></button>')


def ask_line(c, new=None, tone="same"):
    name, icon, unit, price, days = c
    r = answer(new, "New price", "new") if new else answer(price, "Same", tone)
    sub = row(struck(price, 12), mono(f"per {unit}", 12, 500, FAINT), gap=6) if new else mono(f"per {unit} · {days} days", 12, 500, FAINT)
    return row(tile(icon, "blue", 40), grow(txt(name, 15, 700, INK, "white-space: nowrap"), sub), r, gap=10, extra="min-height: 58px")


def typing(c, v, note=""):
    """The same line, opened where it stands: was → now, and Out beside it."""
    name, icon, unit, price, days = c
    diff = k.chip(n(v - price, True), "blue") if v else ""
    val = mono(n(v), 26, 600) if v else mono("0", 26, 600, FAINT)
    return (f'<div style="margin: 4px -6px 6px; border: 2px solid {NAVY}; border-radius: 16px; padding: 8px 8px 8px 6px; background: #fff">'
            f'{row(tile(icon, "blue", 40), grow(txt(name, 15, 700, INK, "white-space: nowrap"), mono(f"per {unit} · {days} days", 12, 500, FAINT)), pill("Out", "line", "ban", extra="padding: 0 12px"), gap=8)}'
            f'<div style="margin-top: 8px; height: 52px; border-radius: 12px; background: {TILE}; padding: 0 10px 0 12px; display: flex; align-items: center; gap: 8px">{struck(price, 15)}{ic("chev", 15, 2.4, FAINT)}<span style="flex: 1; display: flex; align-items: center; gap: 3px">{val}{caret()}</span>{diff}</div></div>')


def lines(*ls): return "".join(f'<div style="{"border-top: 1px solid " + LINE if i and not (opened(l) or opened(ls[i - 1])) else ""}">{l}</div>' for i, l in enumerate(ls))
def opened(l): return l.startswith("<div style=\"margin: 4px -6px")


def who(t, sub, wait="", w=40):
    """Who waits: the face, the ask, how long."""
    return row(k.av("ML", w), grow(txt(t, 18, 700), mono(sub, 12, 500, FAINT)), k.chip(wait, "warn", "clock") if wait else "", gap=10)


def ask_card(sl, *ls, foot=None, wait=None):
    foot = k.told("Moses", SAME_W) if foot is None else foot
    return card(who("Moses asks", f"Sourcing · {ASKS} prices", f"{mins(ASKED, T1)} min" if wait is None else wait), f'<div style="margin-top: 6px">{lines(*ls)}</div>',
                f'<div style="margin-top: 6px; display: flex; flex-direction: column; gap: 10px">{on_card(sl)}{row(foot, extra="justify-content: center") if foot else ""}</div>', pad="12px")


def steps(*s):
    """What the shop does next. s: (face or icon, who, word)."""
    out = ""
    for i, (f, a, w) in enumerate(s):
        dot = k.av(f, 32) if f in k.PEOPLE else f'<span style="width: 32px; height: 32px; border-radius: 999px; background: {TILE}; display: flex; align-items: center; justify-content: center">{ic(f, 16)}</span>'
        out += (f'<span style="flex: 1; height: 0; border-top: 2px dashed {DASH}; margin-top: 16px"></span>' if i else "") + f'<div style="flex: none; min-width: 74px; display: flex; flex-direction: column; align-items: center; gap: 3px">{dot}{txt(w, 13, 700, INK, "white-space: nowrap")}{txt(a, 12, 600, SOFT, "white-space: nowrap") if a else ""}</div>'
    return card(f'<div style="display: flex; align-items: flex-start; gap: 4px">{out}</div>', pad="10px 8px")


def price_row(name, at=MON, date="", price=0):
    p = P[name]; out = p[5] == "Out"
    fig = k.chip("Out", "plain", "ban") if out else ""
    return row(tile(p[1], "plain" if out else "blue", 40), grow(txt(name, 15, 700, INK, "white-space: nowrap"), mono(age(p[4], at), 12, 500, FAINT)), fig,
               col(mono(n(p[3]), 16, 600, FAINT if out else INK), mono(f"per {p[2]}", 12, 500, FAINT), gap=0, extra="align-items: flex-end"), ic("chev", 16, 2, FAINT), gap=10, extra="min-height: 44px")


def prices_hero(asked=0, find=False):
    f = f'<div style="height: 48px; border-radius: 14px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); display: flex; align-items: center; gap: 10px; padding: 0 14px; color: {ON}; font-size: 15px">{ic("search", 20)}Find an item</div>' if find else ""
    return k.hero(k.hello(f'Prices <span style="{MF}; font-size: 19px; font-weight: 600; color: {MINT}; margin-left: 4px">{COUNT}</span>', MON), shelf(asked), f, extra="gap: 14px")


# ── 1 · Moses asks 3 ─────────────────────────────────────────────────────────
L = [ask_line(c) for c in CHECK]
p1 = k.phone(prices_hero(ASKS), k.body(ask_card(k.slide(SAME_W), *L), k.sec("Your prices", str(COUNT), link=True),
             k.rows_card([price_row("Iron sheet G28"), price_row("Gutter 4 in")]), gap=10, pad="12px 16px 0"), k.tabbar("Prices", {"Prices": 1}))

# ── 2 · one changed ──────────────────────────────────────────────────────────
gut = next(c for c in CHECK if c[0] == CNAME)
at = CHECK.index(gut)
edit = lambda v: [typing(c, v) if c is gut else ask_line(c) for c in CHECK]
SAVED = steps(("NS", "You", "Send"), ("ML", "Moses", "Saves it"), ("bell", "You", "Price saved"))
p2 = k.phone(k.body(k.strip("Moses asks", f"Sourcing · {ASKS} prices", k.av("ML", 44), k.chip(f"{mins(ASKED, T2)} min", "warn", "clock")),
                    card(lines(*edit(NOW)), pad="4px 12px"), SAVED, gap=10, pad="14px 16px 0"),
             k.dock(k.keypad(44, True), row(k.told("Moses", NEW_W, True), extra="justify-content: center"), k.slide(SEND_W)))


# ── 3 · an item Moses wants ──────────────────────────────────────────────────
def picture():
    """The item drawn with its length, as the Agent's Find draws its nails."""
    return (f'<div style="height: 92px; border-radius: 12px; background: #E9EAFB; display: flex; align-items: center; justify-content: center"><svg width="260" height="84" viewBox="0 0 260 84" fill="none" aria-hidden="true">'
            f'<path d="M34 10L56 34L226 34L204 10z" fill="#8A8FD0"/><path d="M56 34L78 10L248 10L226 34z" fill="#C3C6EE"/><path d="M34 10L56 34L78 10" stroke="#3A3F9B" stroke-width="2.500" stroke-linejoin="round"/><path d="M56 34H226" stroke="#3A3F9B" stroke-width="2"/>'
            f'<path d="M56 54H226M56 49v10M112.700 51v6M169.300 51v6M226 49v10" stroke="#8A8FD0" stroke-width="1.500"/><text x="141" y="76" text-anchor="middle" font-family="IBM Plex Mono" font-size="14" font-weight="600" fill="#3A3F9B">3 m</text></svg></div>')


def item_card():
    return card(picture(), row(grow(txt(ITEM["name"], 18, 700, INK, "white-space: nowrap")), mono(ITEM["qty"], 26), txt(ITEM["unit"], 14, 600, SOFT), gap=6, extra="padding: 8px 4px 0"), pad="10px")


def item_field(v, right=None):
    tot = f'{ITEM["qty"]} × {n(v)} = <b style="color: {INK}">{n(ITEM["qty"] * v)}</b>' if v else "per pc"
    val = mono(n(v), 28) if v else mono("0", 28, 600, FAINT)
    return (f'<div style="box-sizing: border-box; min-height: 80px; border: 2px solid {NAVY}; border-radius: 16px; background: #fff; padding: 8px 10px 8px 14px; display: flex; align-items: center; gap: 8px"><span style="flex: 1; display: flex; flex-direction: column; gap: 2px">'
            f'{row(val, caret(28), mono("per pc", 13, 500, SOFT, "margin-left: 5px") if v else "", gap=3)}{mono(tot, 13, 500, SOFT)}</span>{pill("Out", "line", "ban") if right is None else right}</div>')


assert ITEM["qty"] * ITEM["price"] == 420_000
to_moses = row(k.told("Moses", ITEM_W, True), extra="justify-content: center")
p3 = k.phone(k.body(k.strip("Moses asks", "Sourcing · 1 item", k.av("ML", 44), k.chip(f"{mins(ITEM_AT, ITEM_T)} min", "warn", "clock")),
                    item_card(), item_field(ITEM["price"]), SAVED, gap=10, pad="14px 16px 0"),
             k.dock(k.keypad(44, True), to_moses, k.slide(f'Send · {n(ITEM["price"])}')))


# ── 4 · your prices ──────────────────────────────────────────────────────────
def saved_row():
    return card(row(k.av("ML", 40), grow(txt("Price saved", 15, 700, GOOD), txt(short(CNAME), 13, 600, SOFT)), struck(WAS), ic("chev", 14, 2.4, FAINT), mono(n(NOW), 18), gap=8), pad="9px 12px", extra=f"background: {GOODBG}; border-color: #BFE3CC")


FL = P["Flashing 2.4 m"]


def stock(on="Have it", busy=False, off=False, press=False):
    """Have it / Out: the word that is on is the state; the other is the one tap."""
    def b(w, i):
        a = w == on
        st = f"background: {GOOD if w == 'Have it' else NAVY}; color: #fff" if a else f"background: {'#DAD5CA' if press else 'transparent'}; color: {INK}; {'transform: scale(.97);' if press else ''}"
        if off: st = f"background: transparent; color: {FAINT}"
        if busy and a: i = "spin"; st = f"background: {k.NAVY2}; color: #fff"
        return f'<button type="button" aria-pressed="{str(a).lower()}"{" disabled" if off or busy else ""} style="flex: 1; height: 48px; border: 0; border-radius: 12px; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; {st}">{ic(i, 17, 2.4)}{w}</button>'
    return f'<div style="display: flex; gap: 4px; padding: 3px; border-radius: 15px; background: {TILE}">{b("Have it", "check")}{b("Out", "ban")}</div>'


def item_open(ctl, foot=None, sub="", lead=None, more=True):
    """An item opened on its own row: stock, its price, cheaper for many."""
    act = lambda i, t, b, g=1: f'<button type="button" style="flex: {g}; height: 48px; box-sizing: border-box; border-radius: 12px; border: {b}; background: #fff; color: {INK}; padding: 0; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap">{ic(i, 16)}{t}</button>'
    top = row(lead or tile(FL[1], "blue", 40), grow(txt(FL[0], 15, 700), sub or mono(f"per {FL[2]} · {age(FL[4])}", 12, 500, FAINT)), mono(n(FL[3]), 20), gap=10)
    two = row(act("edit", "New price", f"1.5px solid {NAVY}"), act("chart", "Cheaper for many", f"1.5px dashed {SOFT}", 1.45), gap=6) if more else ""
    return f'<div style="border: 2px solid {NAVY}; border-radius: 16px; background: #fff; padding: 10px; display: flex; flex-direction: column; gap: 8px">{top}{ctl}{two}{foot or ""}</div>'


offer_row = f'<button type="button" style="width: 100%; height: 52px; box-sizing: border-box; border: 1.5px dashed {SOFT}; border-radius: 16px; background: none; color: {INK}; padding: 0 14px; display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 700">{ic("tag", 20)}<span style="flex: 1; text-align: left">Offer an item</span>{ic("chev", 18, 2, FAINT)}</button>'
p4 = k.phone(prices_hero(0, True), k.body(saved_row(), item_open(stock()), k.rows_card([price_row("Gutter 4 in"), price_row("Iron sheet G28")]), offer_row, gap=10, pad="12px 16px 0"), k.tabbar("Prices"))


# ── beside the phones ────────────────────────────────────────────────────────
def piece(label, note, *inner, bg=None):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg or k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


assert H[12][5][2] == f"Moses asks · {ASKS} prices"
lock = (f'<div style="text-align: center; padding: 8px 0 6px">{mono(ASKED, 44, 600, "#fff")}<div>{txt(MON, 14, 600, ON)}</div></div>'
        + card(row(k.av("ML", 40), grow(txt("Mukasa Hardware", 12, 600, SOFT), txt(H[12][5][2], 16, 700)), mono("now", 12, 500, FAINT), gap=10),
               col(*[row(txt(c[0], 14, 600, SOFT, "flex: 1"), mono(n(c[3]), 14)) for c in CHECK], gap=5, extra="padding: 10px 2px 12px"),
               row(pill("All same", "navy", "check", 48, "flex: 1"), pill("Open", "soft", "", 48, "flex: 1"), gap=8)))


def field(label, v, on=False, right=""):
    return k.field(label, row(mono(v, 22), caret(22) if on else "", gap=3), "on" if on else "line", right)


mini = lambda right="": card(row(tile("valley", "blue", 40), grow(txt(ITEM["name"], 15, 700), mono(f'{ITEM["qty"]} {ITEM["unit"]}', 12, 500, FAINT)), right, gap=10), pad="10px 12px")
side = col(f'<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("1 · On the lock screen · " + ASKED, "All same · 1 tap, not opened · Undo 10 s", lock, bg=NAVY),
           piece("3 · Out", "open · Out · slide", mini(pill("Out", "navy", "check", label="Out, picked")), k.dock(row(k.told("Moses", f'Out · {ITEM["name"]}', True), extra="justify-content: center"), k.slide("Send · Out"), inline=True)),
           piece("4 · New price", "the pad of phone 2 · Moses saves it", typing((FL[0], FL[1], FL[2], FL[3], (when(MON) - when(FL[4])).days), 19_000).replace("margin: 4px -6px 6px", "margin: 0"),
                 k.dock(k.keypad(44, True), row(k.told("Moses", f"New price · {FL[0]} 19,000", True), extra="justify-content: center"), k.slide("Send · 19,000"), inline=True)),
           piece("4 · Cheaper for many", "the same two fields for any item", k.strip(FL[0], f"per {FL[2]} · {n(FL[3])}", tile(FL[1], "blue", 44)),
                 row(f'<div style="width: 112px">{field("From", MANY[0], False, txt("pcs", 13, 600, SOFT))}</div>', f'<div style="flex: 1">{field("New price", n(MANY[1]), True, k.chip(n(MANY[1] - FL[3], True), "blue"))}</div>', gap=8),
                 k.dock(row(k.told("Moses", "New price", True), extra="justify-content: center"), k.slide(f"Send · {MANY[0]} or more"), inline=True)),
           piece("4 · Offer an item", "Moses answers · Listed", k.strip("Offer an item", "per pc", tile("valley", "blue", 44)),
                 k.field("Item", txt(OFFER[0], 17, 700)), field("Price", n(OFFER[1]), True),
                 steps(("NS", "You", "Offer"), ("ML", "Moses", "Lists it"), ("bell", "You", "Listed")),
                 k.dock(row(k.told("Moses", f"Offers {OFFER[0]} · {n(OFFER[1])}", True), extra="justify-content: center"), k.slide("Offer"), inline=True)), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


def done(t, sub, *more): return card(row(tile("check", "good", 44), grow(txt(t, 17, 700, GOOD), mono(sub, 12, 500, SOFT)), gap=12), *more, pad="12px")


keep = k.chip("Not sent yet", "warn", "clock")
unsent = k.banner("Not sent yet", "Kept on this phone", "warn", "wifi")
bad = lambda t: k.banner(t, "", "bad", "alert")
CH = [ask_line(c, NOW if c is gut else None) for c in CHECK]
NEWT = k.told("Moses", NEW_W)
again = k.slide("Try again", "ready", "retry")
s1 = k.states({
    "default": ask_card(k.slide(SEND_W), *CH, foot=NEWT), "pressed": ask_card(k.slide(SEND_W, "pressed"), *CH, foot=NEWT),
    "disabled": ask_card(k.slide("Type the price", "off"), *edit(0), foot=""), "sending": ask_card(k.slide("Sending", "busy"), *CH, foot=""),
    "success": k.toast(f"Sent · 1 new, {ASKS - 1} same<br>{k.told('Moses', 'New price', True, True)}") + SAVED + k.toast(f"{SAME_W}<br>{k.told('Moses', 'All same', True, True)}"),
    "error": bad("Not sent. Your prices are kept") + ask_card(again, *CH, foot=""),
    "offline": unsent + card(who("Moses asks", f"Sourcing · {ASKS} prices"), lines(*CH), pad="12px"),
    "empty": k.empty("check", "Nothing waits", f"{COUNT} prices")},
    {"default": "one changed · all same is phone 1", "pressed": "the knob follows the thumb", "disabled": "the price rubbed out", "sending": "the answer holds its place", "success": "10 s to undo · below: when all are same", "error": "nothing to type again", "offline": "sends itself when signal is back", "empty": "Moses has asked nothing"})
idock = lambda sl, told=to_moses: k.dock(told, sl, inline=True)
SI = f'Send · {n(ITEM["price"])}'
s2 = k.states({
    "default": item_field(ITEM["price"]) + idock(k.slide(SI)), "pressed": item_field(ITEM["price"]) + idock(k.slide(SI, "pressed")),
    "disabled": item_field(0) + idock(k.slide("Price or Out?", "off"), ""), "sending": item_field(ITEM["price"], "") + idock(k.slide("Sending", "busy"), ""),
    "success": k.toast(f"Sent · {n(ITEM['price'])}<br>{k.told('Moses', 'New price', True, True)}") + SAVED,
    "error": bad("Not sent. Your price is kept") + item_field(ITEM["price"]) + idock(again, ""),
    "offline": unsent + mini(mono(n(ITEM["price"]), 18)), "empty": k.empty("tag", "Nothing waits", f"{COUNT} prices")},
    {"disabled": "nothing typed yet", "success": "10 s to undo", "error": "the price stays typed", "offline": "sends itself when signal is back", "empty": "Moses wants nothing new"})
out_t = row(k.told("Moses", "Out"))
s3 = k.states({
    "default": item_open(stock(), more=False), "pressed": item_open(stock(press=True), more=False), "disabled": item_open(stock(off=True), sub=txt("Loading", 12, 700, SOFT), more=False),
    "sending": item_open(stock("Out", busy=True), sub=txt("Sending", 12, 700, SOFT), more=False),
    "success": k.toast(f"Out · {FL[0]}<br>{k.told('Moses', 'Out', True, True)}") + item_open(stock("Out"), more=False),
    "error": item_open(stock(), sub=txt("Not sent. Nothing changed", 12, 700, BAD), lead=tile("alert", "bad"), more=False, foot=pill("Try again", "navy", "retry")),
    "offline": item_open(stock("Out"), sub=row(keep), lead=tile("wifi", "warn"), more=False),
    "empty": k.empty("tag", "No prices yet") + offer_row},
    {"default": "tap Out, or Have it", "disabled": "the list is still coming", "sending": "the row holds its place", "success": "10 s to undo", "error": "nothing changed", "offline": "sends itself when signal is back", "empty": "a new supplier"})

TT = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
b = lambda key: " → ".join(map(str, TT(key)))
phones = row(k.page(1, "Moses asks 3", f"{MON} · {T1}", p1, f"All same · {b('same')}"), k.page(2, "One changed", f"{MON} · {T2}", p2, f"One new price · {b('newprice')}"),
             k.page(3, "An item Moses wants", f"{SAT} · {ITEM_T}", p3, f"Price an item · {b('item')}"), k.page(4, "Your prices", f"{MON} · {T4}", p4, f"Out · {b('stock')}"), gap=40, a="flex-start")
main = col(phones, title("1 · 2", "Moses's prices · one slide"), s1, title("3", "An item he asks for · slide"), s2, title("4", "Out / Have it · one tap"), s3, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *TT(x)) for x in ("same", "newprice", "item", "stock")])
top = col(k.ids("Comes in", [(12, "Asked"), (14, "Price saved"), (15, "Asked for an item"), (18, "Listed")], "in"),
          k.ids("Goes back", [(12, "All same"), ("13 15", "New price"), ("15 16", "Out"), (17, "Offered")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Prices", "Prices", "supplier.html · tab 2 of 3 · Namanve Sheets · mirrors Agent Clients and Find", row(main, side, gap=40, a="flex-start") + bars, h=3310, top=top))
