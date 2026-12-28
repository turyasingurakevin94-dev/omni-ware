"""Today: the ask answered on its card, the pickup, where it is, and signing in. Run: python3 today.py"""
import kit as k, day, handoffs, why, parts as pt
from kit import n, mono, txt, row, col, grow, tile, pill, card, ic
from kit import NAVY, NAVY2, NAVY3, TILE, LINE, DASH, INK, SOFT, ON, RED, REDDEEP, GOOD, GOODBG, WARN, WARNBG, WARNINK, MINT, MF, BG
from parts import struck, slide, SEND_AGAIN

mins = lambda a, b: (int(b[:2]) - int(a[:2])) * 60 + int(b[3:]) - int(a[3:])
ASKED, OPENED, ANSWERED, SEEN = "09:05", "09:06", "09:17", "09:16"
P, (G28, RIDGE), V = day.PICK, day.ASK, day.ITEM
WAS, NOW = RIDGE[4], day.NEW[RIDGE[0]]
T0, T1, Q1 = day.ask_total(), day.ask_total(True), G28[2] * G28[4]
FEW = P["asked"] - P["ready"]; LESS = FEW * P["price"]
assert sum(q * p for _, _, q, _, p in day.ASK) == T0 and T1 - T0 == RIDGE[2] * (NOW - WAS)
assert P["ready"] * P["price"] == day.pick_paid == day.PAID[0][1] == day.pick_asked - LESS and P["item"] == G28[0] and P["asked"] == G28[2]
NUM = "+256 7•• ••• •18"
of = f'{P["ready"]} of {P["asked"]}'
YES, NEW1 = "Yes · all 2", "1 Yes · 1 new price"
NEWP = f"New price {n(NOW)}"
BUYER = "Buyer · Mukasa Hardware"


# ── parts only this board has ────────────────────────────────────────────────
def leaf(date, s=54):
    """A day, as a page off the wall calendar."""
    d, m, mo = date.split()
    return (f'<span aria-label="{date}" style="width: {s}px; box-sizing: border-box; border: 1px solid {LINE}; flex: none; border-radius: 12px; overflow: hidden; background: #fff; display: flex; flex-direction: column; text-align: center"><span style="background: {MINT}; color: {NAVY}; font-size: 12px; font-weight: 700; line-height: 18px">{d}</span>'
            f'<span style="{MF}; font-size: 24px; font-weight: 600; color: {INK}; line-height: 28px; padding-top: 2px">{m}</span><span style="font-size: 12px; font-weight: 700; color: {SOFT}; line-height: 14px; padding-bottom: 5px">{mo}</span></span>')


def owes_hero(greet, days=False):
    """One figure: what Mukasa owes them, and the day it comes."""
    b, w = day.BILL, ""
    if days:
        a, z = 17, int(b["due"].split()[1]); assert z - a == b["days"]
        def c(i):
            last, first = i == z, i == a
            s = f"background: {MINT}; color: {NAVY}" if last else f"background: #fff; color: {NAVY}" if first else f"background: rgba(255,255,255,.1); color: {ON}"
            return f'<span style="flex: 1; height: 42px; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; {s}"><span style="font-size: 12px; font-weight: 700; line-height: 14px">{["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"][(i - a) % 7]}</span>{ic("cash", 18, 2.2) if last else mono(i, 14, 600, "inherit", "line-height: 17px")}</span>'
        w = row(*[c(i) for i in range(a, z + 1)], gap=4)
    return k.hero(k.hello(greet, "Sat 17 Oct").replace("font-size: 24px", "font-size: 23px", 1), row(grow(k.over("Mukasa owes you"), k.big(n(day.owed), 34), gap=2), leaf(b["due"]), a="flex-end"), w, extra="padding-bottom: 16px; gap: 10px")


def chain(done=0, now=None, times=(), paid=False, extra=""): return card(pt.steps(done, now, times, paid), extra, pad="10px 4px 9px")
def trip(done): return pt.steps(done, done - 1, [ANSWERED, P["off"], P["ready_at"], P["got_at"], P["checked"]][:done], done > 3, True)
def dark_btn(icon, label): return k.round_btn(icon, "dark", 44, label)
def sheet_hero(*x):
    return f'<div style="background: {NAVY3}; height: 40px"></div><div style="margin-top: -28px; background: {NAVY}; color: #fff; border-radius: 26px; padding: 10px 14px 16px; display: flex; flex-direction: column; gap: 14px"><span style="width: 40px; height: 5px; border-radius: 999px; background: #5A6688; align-self: center"></span>{"".join(x)}</div>'
def who_strip(right=""): return row(k.av("DO", 44), grow(txt("Denis", 17, 700, "#fff"), txt(BUYER, 13, 600, ON), gap=0), right, dark_btn("x", "Close"), gap=10)
big_word = lambda icon, w, s, right="": row(f'<span style="width: 52px; height: 52px; flex: none; border-radius: 16px; background: {MINT}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic(icon, 28, 2.2)}</span>', grow(txt(w, 26, 700, "#fff", "letter-spacing: -.01em; line-height: 30px"), txt(s, 14, 600, ON), gap=0), right, gap=12)


def red_btn(t, st="ready", icon="chev"):
    s = {"ready": f"background: {RED}; color: #fff; box-shadow: 0 8px 20px rgba(201,58,48,.28)", "pressed": f"background: {REDDEEP}; color: #fff; transform: scale(.98)", "off": f"background: {TILE}; color: {SOFT}", "busy": f"background: {NAVY2}; color: #fff"}[st]
    return f'<button type="button"{" disabled" if st in ("off", "busy") else ""} style="width: 100%; height: 60px; border: 0; border-radius: 18px; font-size: 19px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; {s}">{t}{ic("spin" if st == "busy" else icon, 22, 2.6)}</button>'


def brand():
    return row(f'<span style="width: 48px; height: 48px; border-radius: 14px; background: #fff; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic("shop", 26)}</span>', grow(txt("Mukasa Hardware", 19, 700, "#fff"), txt("Supplier", 13, 700, MINT), gap=0), gap=12)


# ── 1 · open ─────────────────────────────────────────────────────────────────
def day_step(lead, a, sub, end, last=False):
    """One step of what this app does; a line joins it to the next, so it reads as a sequence, not as news."""
    ln = "" if last else f'<span style="position: absolute; left: 35px; top: 66px; height: 34px; border-left: 2.5px dashed {MINT}"></span>'
    return f'<div style="position: relative; border-radius: 20px; background: {NAVY2}; padding: 14px 16px 14px 12px; display: flex; align-items: center; gap: 14px; height: 78px; box-sizing: border-box">{lead}{grow(txt(a, 18, 700, "#fff"), txt(sub, 13, 600, ON) if sub else "", gap=1)}{end}{ln}</div>'
dot = lambda c, icon: f'<span style="width: 48px; height: 48px; flex: none; border-radius: 999px; background: {c}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic(icon, 25, 2.4)}</span>'
said = lambda w: f'<span style="height: 34px; padding: 0 12px 0 9px; border-radius: 999px; background: rgba(111,220,176,.16); color: {MINT}; display: inline-flex; align-items: center; gap: 5px; font-size: 15px; font-weight: 700">{ic("check", 17, 3)}{w}</span>'
me_card = card(row(k.av("NS", 48), grow(txt("Namanve Sheets", 17, 700), mono(NUM, 13, 500, SOFT)), f'<span style="color: {GOOD}">{ic("check", 24, 3)}</span>', gap=12), pad="12px 14px")
invited = row(k.av("ML", 34), txt("Moses invited you", 14, 700, SOFT), gap=9, extra="justify-content: center; min-height: 40px")
paper = lambda top, *x: f'<div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {BG}; border-radius: 28px 28px 0 0; padding: 20px 16px 0; display: flex; flex-direction: column; gap: 14px">{"".join(x)}</div>'
p1 = k.phone(f'<div style="background: {NAVY}; height: 580px; padding: 24px 18px 0; box-sizing: border-box; display: flex; flex-direction: column">{brand()}<div style="height: 26px"></div>'
             + col(day_step(k.av("DO", 48), "Denis asks", "Denis · Buyer", said("Yes")), day_step(dot("#F5B26B", "truck"), "Denis is coming", "", said("Ready")), day_step(dot(MINT, "cash"), "Paid", "", f'<span style="color: {MINT}">{ic("check", 24, 3)}</span>', True), gap=16)
             + f'<div style="height: 28px"></div><div style="font-size: 36px; font-weight: 700; line-height: 42px; letter-spacing: -.01em; color: #fff">Say Yes.<br><span style="color: {MINT}">Get paid.</span></div></div>',
             paper(530, me_card, red_btn("Open"), invited))


# ── 2 · PIN ──────────────────────────────────────────────────────────────────
def dots(f, tone=NAVY, here=True):
    return row(*[f'<span style="width: 60px; height: 64px; box-sizing: border-box; border-radius: 16px; border: {"2.5px solid " + tone if i < f or (here and i == f) else "1.5px solid " + DASH}; background: #fff; display: flex; align-items: center; justify-content: center">' + (f'<span style="width: 16px; height: 16px; border-radius: 999px; background: {tone}"></span>' if i < f else f'<span style="width: 2px; height: 28px; background: {NAVY}"></span>' if here and i == f else "") + '</span>' for i in range(4)], gap=12, extra="justify-content: center")


def pin_pad(h=50):
    """The one pad (kit.keypad); 000 has no use in a PIN, so the same key shows the digits."""
    s = k.keypad(h, True); a = s.index('font-size: 22px; font-weight: 600">000</button>')
    assert a > 0
    return s.replace(">000</button>", f' aria-label="Show the PIN">{ic("eye", 24)}</button>').replace('font-weight: 600" aria', 'font-weight: 600" aria')


me_row = card(row(k.av("NS", 48), grow(txt("Namanve Sheets", 17, 700), mono(NUM, 13, 500, SOFT)), f'<span style="color: {SOFT}">{ic("edit", 19, 2.2)}</span>', gap=12), pad="10px 14px")
new_pin = lambda asked=False: card(row(k.av("ML", 40), grow(txt("New PIN asked" if asked else "Ask for a new PIN", 15, 700, GOOD if asked else INK), txt("Moses has it" if asked else "Moses sends it", 13, 600, SOFT), gap=1), ic("check", 22, 3, GOOD) if asked else ic("chev", 20, 2, SOFT), gap=12, extra="min-height: 44px"), pad="8px 12px")
pin_box = lambda f, *x, tone=NAVY, here=True: col(dots(f, tone, here), *x, gap=12, extra="align-items: center; padding: 4px 0")
p2 = k.phone(f'<div style="background: {NAVY}; border-radius: 0 0 28px 28px; padding: 24px 18px 20px">{brand()}</div>',
             k.body(me_row, col(txt("Your PIN", 24, 700), dots(3), gap=18, extra="align-items: center; padding: 18px 0 20px"), new_pin(), gap=16, pad="16px 16px 0"), k.dock(pin_pad(62)))

# ── 3 · an ask waits ─────────────────────────────────────────────────────────
asks = lambda m=None, title="Denis asks", sub="Buyer · 2 items", **a: pt.face_head("DO", title, sub, mins(ASKED, OPENED) if m is None else m, **a)
LINES = [pt.line(*l) for l in day.ASK]
yes_foot = lambda sl=None, mode="card", who="Denis": pt.foot(sl or slide(YES), who, YES, "This ask", T0, mode=mode)
yes_card = lambda ft=None: pt.ask_card(asks(), LINES, ft or yes_foot())
p3 = k.phone(owes_hero("Good morning, Namanve"), k.body(yes_card(), chain(0, 0), gap=9, pad="10px 16px 0"), k.tabbar("Today", {"Today": 1}))

# ── 4 · one line differs ─────────────────────────────────────────────────────
UP = [1_000, 2_000, 3_000]; assert WAS + UP[2] == NOW
ups = lambda on=f"+{n(UP[2])}": pt.quick([f"+{n(u)}" for u in UP], on)
WAITS = "New price waits for Denis"
line4 = card(pt.line(*G28, fields=False), pad="1px 10px")
foot4 = lambda sl, extra="", mode="inline", who="Denis, Moses", total=T1: pt.foot(sl, who, NEWP, "This ask", total, extra, mode)
p4 = k.phone(k.body(asks(mins(ASKED, SEEN), lead=k.round_btn("x", "white", 44), s=44), line4, pt.editor(*RIDGE, new=NOW, note=WAITS), gap=10, pad="14px 16px 0"),
             foot4(slide(NEW1), ups() + k.keypad(46, True), "dock"))


# ── 5 · Denis is coming ──────────────────────────────────────────────────────
def cells(have, asked, cols=20, h=25):
    return f'<div aria-hidden="true" style="display: grid; grid-template-columns: repeat({cols},1fr); gap: 3px">' + "".join(f'<span style="height: {h}px; border-radius: 3px; box-sizing: border-box; {"background: " + NAVY if i < have else f"border: 1.5px dashed {WARN}; background: {WARNBG}"}"></span>' for i in range(asked)) + '</div>'


def setter(v):
    b = lambda i, l: f'<button type="button" aria-label="{l}" style="width: 64px; height: 64px; flex: none; border: 0; border-radius: 18px; background: {TILE}; color: {INK}; display: flex; align-items: center; justify-content: center">{ic(i, 26, 2.4)}</button>'
    f = f'<button type="button" style="flex: 1; height: 64px; padding: 0; box-sizing: border-box; border: 2px solid {NAVY}; border-radius: 18px; background: #fff; display: flex; align-items: baseline; justify-content: center; gap: 7px; line-height: 60px">{mono(v, 36)}{mono("of " + str(P["asked"]), 16, 500, SOFT)}</button>'
    return row(b("minus", "One less"), f, b("plus", "One more"), gap=8)


def ready_card(v):
    miss = P["asked"] - v
    tail = f'<div style="border-top: 1px solid {LINE}; padding-top: 11px; display: flex; align-items: center; gap: 8px">{k.chip(f"{miss} short", "warn")}{mono(f"{miss} × {n(P["price"])}", 13, 500, SOFT, "flex: 1")}{mono(n(-miss * P["price"]), 16, 600, WARNINK)}</div>' if miss and v else ""
    return card(col(row(tile("roof", "blue", 48), grow(txt(P["item"], 17, 700), mono(f"{P['asked']} × {n(P['price'])}", 13, 500, SOFT)), mono(n(day.pick_asked), 16), gap=12), setter(v), cells(v, P["asked"]), tail, gap=14), pad="14px 12px 12px")


foot5 = lambda sl, v=P["ready"], mode="inline", who="Denis": pt.foot(sl, who, f"{v} of {P['asked']}", "Denis pays cash", v * P["price"], mode=mode)
p5 = k.phone(sheet_hero(who_strip(dark_btn("call", "Call Denis")), big_word("truck", "Coming", f'Set off <span style="{MF}">{P["off"]}</span> · {mins(P["off"], "11:50")} min'), trip(2)),
             k.body(ready_card(P["ready"]), gap=12, pad="16px 16px 0"), foot5(slide(f"Ready · {of}"), mode="dock"))


# ── 6 · where it is ──────────────────────────────────────────────────────────
def paid_card():
    return card(row(tile("cash", "good", 52), grow(txt("Paid · Cash", 14, 700, GOOD), mono(n(day.pick_paid), 26, 600, GOOD, "line-height: 30px"), gap=1), col(k.av("DO", 28), mono(P["got_at"], 12, 500, SOFT), gap=3, extra="align-items: center"), gap=12), pad="12px", extra=f"background: {GOODBG}; border-color: #BFE3CC").replace(f"background: {GOODBG}; color: {GOOD}; display", f"background: #fff; color: {GOOD}; display")


def counts():
    """The same goods in each hand: whose count, how many. The bars end level when they agree."""
    def r(who, w, v, c, short=0):
        chip = f'<span style="position: absolute; right: 0; top: -5px">{k.chip(f"{short} short", "warn")}</span>' if short else ""
        return row(k.av(who, 30), txt(w, 14, 700, INK, "width: 74px; flex: none; white-space: nowrap"), f'<span style="flex: 1; height: 14px; border-radius: 7px; background: {TILE}; position: relative"><span style="position: absolute; left: 0; top: 0; bottom: 0; width: {v / P["asked"] * 100:.1f}%; background: {c}; border-radius: 7px"></span>{chip}</span>', mono(v, 19, 600, GOOD if c == GOOD else INK, "width: 28px; text-align: right"), gap=8, extra="height: 49px")
    return card(row(tile("roof", "blue", 44), txt(P["item"], 16, 700, INK, "flex: 1"), k.chip(f"{FEW} short", "warn"), gap=12, extra="padding-bottom: 6px"), r("DO", "Asked", P["asked"], DASH), r("NS", "Ready", P["ready"], NAVY), r("DO", "Collected", P["ready"], NAVY), r("MK", "Checked in", P["ready"], GOOD), pad="12px 12px 6px")


call = pill("Call Denis", "line", "call", 48, "flex: 1")
quiet = lambda tone="": f'<span style="flex: 1">{why.quiet(tone)}</span>'
feet = lambda tone="": row(call, quiet(tone), gap=8)
p6 = k.phone(sheet_hero(who_strip(), big_word("shop", "Checked in", f'<span style="{MF}">{P["ready"]}</span> · agrees · Musa', k.av("MK", 40)), trip(5)),
             k.body(paid_card(), counts(), gap=12, pad="14px 16px 0"), f'<div style="position: absolute; left: 16px; right: 16px; bottom: 18px">{feet()}</div>')

# ── 7 · nothing waits ────────────────────────────────────────────────────────
clear = card(row(f'<span style="width: 34px; height: 34px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 22, 3)}</span>', txt("Nothing waits for you", 17, 700, GOOD, "flex: 1"), gap=12), pad="8px 12px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
go = ic("chev", 17, 2.2, SOFT)
def two_line(w, a, sub, fig, t, h=48):
    return row(k.av(w, 34), grow(txt(a, 15, 700, INK, "white-space: nowrap"), txt(sub, 12, 600, SOFT, "white-space: nowrap"), gap=0), col(fig, mono(t, 12, 500, SOFT, "line-height: 15px"), gap=0, extra="align-items: flex-end"), go, gap=10, extra=f"min-height: {h}px")
def group(rows): return card(*[f'<div style="{"border-top: 1px solid " + LINE if i else ""}">{r}</div>' for i, r in enumerate(rows)], pad="1px 10px 1px 12px")
WAITING = [("DO", "New price", RIDGE[0], row(struck(WAS, 12), mono(n(NOW), 15), gap=6), ANSWERED), ("ML", "New price", V["name"], mono(n(V["price"]), 15), "10:25")]
DONE = [("MK", "Checked in", P["item"], mono(P["ready"], 15), P["checked"]), ("DO", "Collected · Paid", "Cash", mono(n(day.pick_paid, True), 15, 600, GOOD), P["got_at"]),
        ("DO", "Ready", P["item"], mono(of, 15), P["ready_at"]), ("DO", "Yes", P["item"], mono(G28[2], 15), ANSWERED)]
assert [d[4] for d in DONE] == sorted((d[4] for d in DONE), reverse=True)
waiting = lambda: k.sec("Waiting on Mukasa", str(len(WAITING))) + group([two_line(*w) for w in WAITING])
p7 = k.phone(owes_hero("Good evening, Namanve", days=True), k.body(clear, waiting(), k.sec("Done today", str(len(DONE))), group([two_line(*d, h=50) for d in DONE]), gap=9, pad="12px 16px 0"), k.tabbar("Today"))


# ── beside the phones ────────────────────────────────────────────────────────
def piece(label, note, *inner):
    return col(f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


said_card = lambda who, t, sub, right="", tone=INK: card(row(k.av(who, 44), grow(txt(t, 17, 700, tone), sub if sub.startswith("<") else txt(sub, 13, 600, SOFT), gap=2), right, gap=12))
named = lambda *ls: pt.things(*[(l[1], l[0], l[2]) for l in ls])
lock = (f'<div style="position: relative; width: 360px; height: 780px; box-sizing: border-box; border-radius: 32px; overflow: hidden; background: {NAVY3}; padding: 34px 14px 0; display: flex; flex-direction: column; gap: 10px"><div style="text-align: center">{mono(ASKED, 60, 500, "#fff", "line-height: 66px")}<br>{txt("Saturday 17 October", 15, 600, "#D5DBEA")}</div><div style="height: 10px"></div>'
        + pt.notice("DO", "Denis asks", named(*day.ASK) + f'<div style="border-top: 1px solid {LINE}; padding-top: 7px; display: flex; justify-content: space-between">{txt("This ask", 13, 700, SOFT)}{mono(n(T0), 15)}</div>', [YES, "Open"])
        + f'<div style="text-align: center; line-height: 0">{ic("down", 20, 2.4, ON)}</div>' + pt.done(YES, "Denis") + '<div style="height: 14px"></div>'
        + pt.notice("DO", "Denis is coming", named(G28), [f"Ready · {P['asked']}", "Fewer"], P["off"]) + '</div>')
gone_line = f'<div style="padding: 10px 0">{row(tile(RIDGE[1], "plain", 44), grow(txt(RIDGE[0], 15, 700, SOFT, "text-decoration: line-through")), k.chip("Not needed", "blue", "ban"), gap=8)}</div>'
not_needed = piece("3 · Not needed", "one line dropped · the slide follows", pt.ask_card(asks(4, sub="Buyer · 1 item"), [pt.line(*G28), gone_line], pt.foot(slide(f"Yes · {G28[2]}"), "Denis", f"Yes · {G28[2]}", "This ask", Q1)))
again = piece("3 · Asked again", "30 min with no answer · the clock turns solid", pt.ask_card(asks(30, "Denis asks again"), LINES, yes_foot()))
later = piece("5 · Not today · Mon", "Denis puts the pickup off", said_card("DO", "Not today · Mon", f"{P['item']} · {P['asked']}", leaf("Mon 19 Oct")))
HAVE = 40; SHORT = f"Short {HAVE} of {G28[2]}"
short = piece("4 · Not all of it", "tap 60 · 40 · slide", pt.editor(*G28, have=HAVE, focus="qty"), pt.foot(slide(f"1 Yes · {SHORT}"), "Denis", SHORT, "This ask", T0 - (G28[2] - HAVE) * G28[4], pt.quick(["50", "40", "30"], "40"), "inline"))
out = piece("3 · One is Out", "Out · slide · on the Today card", pt.ask_card(asks(), [pt.line(*G28), pt.line(*RIDGE, on="Out")], pt.foot(slide("1 Yes · 1 Out"), "Denis", f"Out · {RIDGE[0]}", "This ask", Q1)))
back = piece("6 · Goes back to you", "from the yard, with Denis's next trip", card(row(tile("back2", "warn", 44), grow(txt("Goes back to you", 16, 700), txt(f"{RIDGE[0]} · next trip", 13, 600, SOFT)), mono(2, 24), gap=12)))
was_now = lambda a, z, w: row(mono(a, 14, 500, SOFT, "text-decoration: line-through"), mono(f"→ {z}", 17), txt(w, 13, 600, SOFT), gap=6)
fixed = piece("6 · Corrected", "Denis agrees with you", said_card("DO", "Corrected", was_now(54, P["ready"], "Checked in"), f'<span style="color: {GOOD}">{ic("check", 24, 3)}</span>', GOOD))
kept = piece("6 · Kept as it was", "Denis does not", said_card("DO", "Kept as it was", f"{mono(n(day.pick_paid), 15)}", k.round_btn("call", "plain", 44, "Call Denis")))
old = piece("7 · Old price kept", "Moses says no to the new price", said_card("ML", "Old price kept", row(txt("Valley gutter 2.4 m", 13, 600, SOFT), mono("41,000", 15), gap=8)))
invite = piece("1 · The invite", "WhatsApp · from Moses", card(row(tile("whats", "good", 44), grow(txt("Mukasa Hardware", 15, 700), txt("Open your app", 13, 600, SOFT)), ic("link", 20, 2.2, SOFT), gap=12)))
asked_pin = piece("2 · After the tap", "Moses gets: New PIN asked", new_pin(True))
paid_line = row(ic("cash", 18, 2, GOOD), mono(n(day.pick_paid), 18, 600, GOOD), txt("Paid · Cash", 13, 700, SOFT), gap=7)
taken = piece("5 · Collected · Paid", "a push at the stall · 0 taps", pt.notice("DO", f"Collected · {P['ready']}", paid_line, when=P["got_at"]))
counted = piece("5 · Checked in", "a push from the yard · 0 taps", pt.notice("MK", f"Checked in · {P['ready']}", row(ic("check", 18, 3, GOOD), txt("Agrees", 15, 700, GOOD), gap=6), when=P["checked"]))


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


no_signal = k.banner("No signal", "Opens when it is back", "warn", "wifi")
undo = lambda lead, t, sub: card(row(lead, grow(txt(t, 16, 700, INK, "white-space: nowrap"), sub), pill("Undo", "line", "undo"), gap=10))
bone = lambda w, h, r=6: f'<span style="width: {w}px; height: {h}px; border-radius: {r}px; background: {TILE}; flex: none"></span>'
skel = f'<div style="padding: 9px 0 10px; display: flex; flex-direction: column; gap: 8px">{row(bone(44, 44, 12), bone(110, 14), gap=8)}{row(bone(128, 40, 12), bone(166, 40, 12), gap=8)}</div>'
END = "sends itself when signal is back"
s1 = k.states({
    "default": me_card + red_btn("Open"), "pressed": me_card + red_btn("Open", "pressed"), "disabled": k.banner("This link is old", "", "warn", "link") + red_btn("Open", "off") + card(row(k.av("ML", 40), txt("Moses · Sourcing", 15, 700, INK, "flex: 1"), pill("Ask"), gap=12)),
    "sending": me_card + red_btn("Opening", "busy"), "success": k.toast('<span style="font-size: 16px">You are in</span>', False) + clear, "error": k.banner("It did not open", "", "bad", "alert") + me_card + red_btn("Try again", icon="retry"),
    "offline": no_signal + me_card + red_btn("Open", "off"), "empty": k.empty("link", "No link", "", pill("Use PIN"))}, {"default": "the link · Open", "disabled": "used once, or over 7 days", "sending": "never a green tick", "success": "lands on Today", "offline": "opens when signal is back", "empty": "leads to phone 2"})
wh = lambda t, c=INK: txt(t, 15, 700, c)
s2 = k.states({
    "default": pin_box(3), "pressed": pin_box(4, here=False), "disabled": k.banner("PIN locked", "", "bad", "lock") + pin_box(0, here=False) + new_pin(),
    "sending": pin_box(4, row(ic("spin", 20, 2.4), wh("Opening")), here=False), "success": pin_box(4, row(ic("check", 20, 3, GOOD), wh("You are in", GOOD)), tone=GOOD, here=False),
    "error": pin_box(4, wh("Wrong PIN · 4 tries left", k.BAD), tone=k.BAD, here=False) + new_pin(), "offline": no_signal + pin_box(4, here=False), "empty": pin_box(0)},
    {"default": "three of four typed", "pressed": "the fourth opens it · no button", "disabled": "5 wrong tries", "error": "the number is kept", "offline": "opens when signal is back", "empty": "nothing typed"})
change = f'<div style="border-top: 1px solid {LINE}; margin: 11px 8px 0; padding-top: 10px; display: flex; align-items: center; justify-content: space-between">{txt("Until Denis sets off", 13, 600, SOFT)}{pill("Change", "line", "edit")}</div>'
s3 = k.states({
    "default": yes_card(), "pressed": yes_card(yes_foot(slide(YES, "pressed"))), "disabled": pt.ask_card(asks(), [skel, skel], pt.foot(slide("Loading", "off"))),
    "sending": yes_card(yes_foot(slide("Sending", "busy"), who="")), "success": pt.done(YES, "Denis") + chain(1, None, [OPENED], extra=change),
    "error": pt.error() + yes_card(yes_foot(SEND_AGAIN(), who="")), "offline": pt.offline() + undo(k.av("DO", 44), YES, mono(n(T0), 13, 500, SOFT)), "empty": clear},
    {"default": "7 taps today · 1 slide", "disabled": "the lines are still coming", "success": "10 s to undo", "error": "every line stays as set", "offline": END, "empty": "phone 7"})
ed4 = lambda **a: pt.editor(*RIDGE, **{"new": NOW, **a})
priced = row(struck(WAS), mono(f"→ {n(NOW)}", 15), gap=6)
s4 = k.states({
    "default": ed4() + foot4(slide(NEW1), ups()), "pressed": ed4() + foot4(slide(NEW1, "pressed"), ups()),
    "disabled": ed4(new="") + pt.foot(slide("Type the price", "off"), extra=ups(None), mode="inline"), "sending": ed4(focus="") + foot4(slide("Sending", "busy"), who=""),
    "success": pt.done(NEW1, "Denis, Moses") + group([f'<div style="padding: 8px 0">{row(tile("roof", "blue", 44), grow(txt(G28[0], 15, 700), mono(G28[2], 13, 500, SOFT)), k.chip("Yes", "good", "check"), gap=10)}</div>', f'<div style="padding: 8px 0">{row(tile("ridge", "blue", 44), grow(txt(RIDGE[0], 15, 700), priced), k.chip("With Denis", "warn", "clock"), gap=10)}</div>']),
    "error": pt.error() + ed4(focus="") + foot4(SEND_AGAIN(), who=""), "offline": pt.offline() + undo(tile("ridge", "blue", 44), RIDGE[0], priced),
    "empty": pt.editor(*RIDGE, focus="") + yes_foot(mode="inline")}, {"default": "typed, or one quick tap", "disabled": "the price is rubbed out", "success": "60 is Yes now · the price waits", "error": f"the {n(NOW)} stays", "offline": END, "empty": "nothing differs yet"})
R = f"Ready · {of}"
s5 = k.states({
    "default": ready_card(P["ready"]) + foot5(slide(R)), "pressed": ready_card(P["ready"]) + foot5(slide(R, "pressed")), "disabled": ready_card(0) + foot5(slide("How many?", "off"), 0, who=""),
    "sending": foot5(slide("Sending", "busy"), who=""), "success": pt.done(R, "Denis") + chain(3, None, [ANSWERED, P["off"], P["ready_at"]]),
    "error": pt.error() + foot5(SEND_AGAIN(), who=""), "offline": pt.offline() + undo(tile("roof", "blue", 44), R, mono(n(day.pick_paid), 13, 500, SOFT)), "empty": k.empty("truck", "No one is coming")},
    {"default": "starts at 60 · set to 56", "disabled": "none set", "success": "Denis knows before he loads", "error": "the 56 stays", "offline": END})
NR = why.says(why.CASH)
s6 = k.states({
    "default": feet() + why.panel("DO", why.CASH, inline=True), "pressed": why.panel("DO", why.CASH, "pressed", inline=True), "disabled": said_card("DO", "Not right", f"How much · {n(day.pick_paid)}", k.chip("With Denis", "warn", "clock")) + feet("off"),
    "sending": why.panel("DO", why.CASH, "sending", inline=True), "success": pt.done(NR, "Denis"), "error": pt.error() + why.panel("DO", why.CASH, "kept", inline=True),
    "offline": pt.offline() + undo(tile("alert", "warn", 44), "Not right", txt(f"How much · {n(day.pick_paid)}", 12, 600, SOFT, "white-space: nowrap")), "empty": k.empty("shop", "Nothing on its way")},
    {"default": "Not right opens it · the reason is the button", "disabled": "one question at a time", "success": "10 s to undo", "offline": END})

# ── the board ────────────────────────────────────────────────────────────────
b = lambda key: f"{handoffs.B[key][4]} → {handoffs.B[key][5][0]}"
c = lambda key: f"{handoffs.cheapest(handoffs.B[key])} → {sum(handoffs.B[key][5])}"
r1 = row(k.page(1, "Open", "08:40", p1, f"{b('open')} · the link, then Open"), k.page(2, "PIN", "08:41", p2, "number kept · 4 digits · no button"),
         k.page(3, "An ask waits", OPENED, p3, f"Yes {b('yes')} · one is Out {b('out')}"), k.page(4, "One line differs", SEEN, p4, f"{b('price')} · with opening it"), k.page(5, "Denis is coming", "11:50", p5, f"{c('ready')} · fewer {c('fewer')}"), gap=40, a="flex-start")
scores = col('<div style="height: 14px"></div>', f'<div style="width: 360px; height: 780px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>', gap=8)
r2 = row(k.page(6, "Where it is", "14:56", p6, "0 taps · Not right 1 + why"), k.page(7, "Nothing waits", "17:10", p7, f"{b('paid')} · paid when? the first figure"), scores,
         k.page("3 · 5", "On the lock screen", ASKED, lock, "Yes, Ready and Fewer, without opening"), col(not_needed, later, gap=18), gap=40, a="flex-start")
def block(num, t, s, *side): return row(col(title(num, t), s, gap=20, extra="width: 1560px; flex: none"), col(*side, gap=18, extra="padding-top: 48px"), gap=40, a="flex-start")
main = block("1", "Open", s1, invite, asked_pin) + block("2", "PIN", s2, old, back) + block("3 · 7", "Yes · the ask on Today", s3, out, again) + block("4", "Send · one line differs", s4, short) + block("5", "Ready", s5, taken, counted) + block("6", "Not right", s6, fixed, kept)
bars = k.taps([(handoffs.B[x][1], handoffs.cheapest(handoffs.B[x]), sum(handoffs.B[x][5])) for x in ("yes", "out", "short", "price", "ready", "fewer")])
top = col(k.ids("Comes in", [(25, "Open"), (1, "Asked"), (5, "Asked again"), (6, "Not needed"), (7, "Coming"), (8, "Not today"), (9, "Collected · Paid"), (10, "Checked in"), (11, "Goes back to you")], "in"),
          k.ids("Goes back", [(25, "In the app"), (26, "New PIN"), (1, "Yes"), (2, "Short"), (3, "Out"), (4, "New price"), (7, "Ready"), ("9 10", "Not right")], "out"), gap=8, extra="align-items: flex-end")
if __name__ == "__main__":
    print(k.board("Today", "Today", "supplier.html · tab 1 of 3 · Sat 17 Oct · mirrors Agent Today", r1 + r2 + main + bars, h=7126, top=top))
