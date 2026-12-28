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
YES, NEW1 = pt.says((2, "Yes")), pt.says((1, "Yes"), (1, "New price"))
BUYER = "Buyer · Mukasa Hardware"


# ── parts only this board has ────────────────────────────────────────────────
def leaf(date, s=54):
    """A day, as a page off the wall calendar."""
    d, m, mo = date.split()
    return (f'<span aria-label="{date}" style="width: {s}px; box-sizing: border-box; border: 1px solid {LINE}; flex: none; border-radius: 12px; overflow: hidden; background: #fff; display: flex; flex-direction: column; text-align: center"><span style="background: {MINT}; color: {NAVY}; font-size: 12px; font-weight: 700; line-height: 18px">{d}</span>'
            f'<span style="{MF}; font-size: 24px; font-weight: 600; color: {INK}; line-height: 28px; padding-top: 2px">{m}</span><span style="font-size: 12px; font-weight: 700; color: {SOFT}; line-height: 14px; padding-bottom: 5px">{mo}</span></span>')


def owes_hero(greet):
    """One figure: what Mukasa owes them, and the day it comes."""
    return k.hero(k.hello(greet, "Sat 17 Oct").replace("font-size: 24px", "font-size: 23px", 1), row(grow(k.over("Mukasa owes you"), k.big(n(day.owed), 34), gap=2), leaf(day.BILL["due"]), a="flex-end"), extra="padding-bottom: 16px; gap: 10px")


def chain(done=0, now=None, times=(), extra=""): return card(pt.steps(done, now, times), extra, pad="13px 4px 11px")
AT = [ANSWERED, P["off"], P["ready_at"], P["got_at"], P["checked"]]
pay = lambda: f'<div style="margin: 11px 9px 0">{pt.money_line()}</div>'
def trip(done): return pt.steps(done, done - 1, AT[:done], True)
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
    ln = "" if last else f'<span style="position: absolute; left: 33px; top: 55px; height: 27px; border-left: 2.5px dashed {MINT}"></span>'
    return f'<div style="position: relative; border-radius: 20px; background: {NAVY2}; padding: 0 12px; display: flex; align-items: center; gap: 12px; height: 64px; box-sizing: border-box">{lead}{grow(txt(a, 17, 700, "#fff", "white-space: nowrap"), txt(sub, 13, 600, ON), gap=0)}{end}{ln}</div>'
DISC = k.PEOPLE["DO"]
dot = lambda icon: f'<span style="width: 44px; height: 44px; flex: none; border-radius: 999px; background: {DISC[0]}; color: {DISC[1]}; display: flex; align-items: center; justify-content: center">{ic(icon, 25, 2.4)}</span>'
said = lambda w, i="check": f'<span style="height: 36px; min-width: 87px; box-sizing: border-box; justify-content: center; padding: 0 12px 0 9px; border-radius: 999px; background: rgba(111,220,176,.16); color: {MINT}; display: inline-flex; align-items: center; gap: 5px; font-size: 15px; font-weight: 700">{ic(i, 17, 3)}{w}</span>'
me_card = card(row(k.av("NS", 48), grow(txt("Namanve Sheets", 17, 700), mono(NUM, 13, 500, SOFT)), f'<span style="color: {GOOD}">{ic("check", 24, 3)}</span>', gap=12), pad="12px 14px")
invited = row(k.av("ML", 34), txt("Moses invited you", 14, 700, SOFT), gap=9, extra="justify-content: center; min-height: 40px")
paper = lambda top, *x: f'<div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {BG}; border-radius: 28px 28px 0 0; padding: 20px 16px 0; display: flex; flex-direction: column; gap: 14px">{"".join(x)}</div>'
p1 = k.phone(f'<div style="background: {NAVY}; height: 600px; padding: 24px 18px 0; box-sizing: border-box; display: flex; flex-direction: column">{brand()}<div style="height: 38px"></div>'
             + col(day_step(k.av("DO", 44), "Denis asks", "Buyer", said("Yes")), day_step(dot("truck"), "Denis is coming", "To collect", said("Ready")), day_step(dot("cash"), "Denis collects", "Cash or Bank", said("Paid"), True), gap=18)
             + f'<div style="height: 44px"></div><div style="font-size: 46px; font-weight: 700; line-height: 52px; letter-spacing: -.01em; color: #fff">Say Yes.<br><span style="color: {MINT}">Get paid.</span></div></div>',
             paper(546, me_card, red_btn("Open"), invited))


# ── 2 · PIN ──────────────────────────────────────────────────────────────────
def dots(f, tone="#fff", here=True):
    return row(*[f'<span style="width: 64px; height: 72px; box-sizing: border-box; border-radius: 16px; border: 2px solid {"#fff" if here and i == f else tone if tone != "#fff" else "transparent"}; background: {NAVY2}; display: flex; align-items: center; justify-content: center">' + (f'<span style="width: 16px; height: 16px; border-radius: 999px; background: {tone}"></span>' if i < f else f'<span style="width: 2px; height: 28px; background: #fff"></span>' if here and i == f else "") + '</span>' for i in range(4)], gap=12, extra="justify-content: center")


def pin_pad(h=52):
    """The one pad (kit.keypad); 000 has no use in a PIN, so its place holds a plain eye that shows the digits."""
    s = k.keypad(h, True); a = s.index(">000</button>"); b = s.rindex("<button", 0, a)
    return s[:b] + f'<button type="button" aria-label="Show the PIN" style="height: {h}px; border: 0; background: none; color: {ON}; display: flex; align-items: center; justify-content: center">{ic("eye", 22, 1.8)}</button>' + s[a + len(">000</button>"):]


me_row = f'<div style="border-radius: 20px; background: {NAVY2}; padding: 11px 16px 11px 12px; display: flex; align-items: center; gap: 12px">{k.av("NS", 48)}{grow(txt("Namanve Sheets", 17, 700, "#fff"), mono(NUM, 13, 500, ON))}<span style="color: {ON}">{ic("edit", 18, 2)}</span></div>'
new_pin = lambda asked=False: card(row(k.av("ML", 44), grow(txt("New PIN asked" if asked else "Ask for a new PIN", 16, 700, GOOD if asked else INK), txt("Moses has it" if asked else "Moses sends it · WhatsApp", 13, 600, SOFT), gap=1), ic("check", 22, 3, GOOD) if asked else ic("chev", 20, 2, SOFT), gap=12, extra="min-height: 48px"), pad="8px 12px")
pin_box = lambda f, *x, tone="#fff", here=True: f'<div style="background: {NAVY}; border-radius: 24px; padding: 18px 12px; display: flex; flex-direction: column; align-items: center; gap: 12px">{dots(f, tone, here)}{"".join(x)}</div>'
p2 = k.phone(f'<div style="background: {NAVY}; height: 710px; padding: 24px 18px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 42px">{brand()}{me_row}{col(txt("Your PIN", 26, 700, "#fff"), dots(3), gap=16, extra="align-items: center")}{pin_pad()}</div>',
             paper(652, new_pin()))

# ── 3 · an ask waits ─────────────────────────────────────────────────────────
asks = lambda m=None, title="Denis asks", sub="Buyer · 2 items", **a: pt.face_head("DO", title, sub, mins(ASKED, OPENED) if m is None else m, **a)
LINES = [pt.line(*l, h=78) for l in day.ASK]
yes_foot = lambda sl=None, mode="card", who="Denis": pt.foot(sl or slide(YES), who, "", "Total", T0, mode=mode)
yes_card = lambda ft=None: pt.ask_card(asks(), LINES, ft or yes_foot())
p3 = k.phone(owes_hero("Good morning, Namanve"), k.body(yes_card(), chain(extra=pay()), gap=14, pad="16px 16px 0"), k.tabbar("Today", {"Today": 1}))

# ── 4 · one line differs ─────────────────────────────────────────────────────
UP = [1_000, 2_000, 3_000]; assert WAS + UP[2] == NOW
ups = lambda on=f"+{n(UP[2])}", pad=True: pt.typed([f"+{n(u)}" for u in UP], on) if pad else pt.quick([f"+{n(u)}" for u in UP], on)
line4 = card(pt.line(*G28, h=60), pad="0 10px")
foot4 = lambda sl, extra="", mode="inline", who="Denis, Moses", total=T1: pt.foot(sl, who, "", "", total, extra, mode)
p4 = k.phone(k.body(asks(mins(ASKED, SEEN), lead=k.round_btn("x", "white", 44), s=44), line4, pt.editor(*RIDGE, new=NOW), gap=9, pad="12px 16px 0"), foot4(slide(NEW1), ups(), "dock"))


# ── 5 · Denis is coming ──────────────────────────────────────────────────────
def cells(have, asked, h=29):
    """One cell a sheet, in tens, so 56 can be counted."""
    c = lambda i: f'<span style="height: {h}px; border-radius: 3px; box-sizing: border-box; {"background: " + NAVY if i < have else f"border: 1.5px dashed {WARN}; background: {WARNBG}"}"></span>'
    tens = [f'<div style="display: grid; grid-template-columns: repeat(10,1fr); gap: 3px">{"".join(c(i) for i in range(t, min(t + 10, asked)))}</div>' for t in range(0, asked, 10)]
    return f'<div aria-hidden="true" style="display: grid; grid-template-columns: 1fr 1fr; gap: 7px 12px">{"".join(tens)}</div>'


EDIT = ic("edit", 16, 2.3)
def setter(v, typing=False):
    b = lambda i, l: f'<button type="button" aria-label="{l}" style="width: 64px; height: 64px; flex: none; border: 0; border-radius: 18px; background: {TILE}; color: {INK}; display: flex; align-items: center; justify-content: center">{ic(i, 26, 2.4)}</button>'
    f = f'<button type="button" style="flex: 1; height: 64px; padding: 0; box-sizing: border-box; border: 2px solid {NAVY}; border-radius: 18px; background: #fff; display: flex; align-items: baseline; justify-content: center; gap: 7px; line-height: 60px">{mono(v, 36)}{f"<span style={chr(34)}width: 2px; height: 34px; align-self: center; border-radius: 2px; background: {NAVY}{chr(34)}></span>" if typing else ""}{mono("of " + str(P["asked"]), 16, 500, SOFT)}{"" if typing else f"<span style={chr(34)}align-self: center; display: flex{chr(34)}>{EDIT}</span>"}</button>'
    return row(b("minus", "One less"), f, b("plus", "One more"), gap=8)


def ready_card(v, typing=False):
    miss = P["asked"] - v
    return card(col(row(tile("roof", "blue", 48), grow(txt(P["item"], 17, 700), mono(f"{n(P['price'])} each", 13, 500, SOFT)), short_chip(miss) if miss and v else out_chip if not v else "", gap=12), setter(v, typing), "" if typing else cells(v, P["asked"]), gap=16), pad="14px 12px 14px")


out_chip = f'<span style="flex: none; height: 32px; padding: 0 12px 0 9px; border-radius: 999px; background: {pt.REDSOFT}; color: {pt.REDDEEP}; font-size: 15px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px">{ic("ban", 16, 2.6)}Out</span>'
short_chip = lambda m: f'<span style="flex: none; height: 32px; padding: 0 12px; border-radius: 999px; background: {WARNBG}; color: {WARNINK}; font-size: 15px; font-weight: 700; display: inline-flex; align-items: center">{m} short</span>'
foot5 = lambda sl, v=P["ready"], mode="inline", who="Denis", pad="": pt.foot(sl, who, "", "Total", v * P["price"] if v else None, pad, mode=mode, was=day.pick_asked if v < P["asked"] else None)
p5 = k.phone(sheet_hero(who_strip(dark_btn("call", "Call Denis")), big_word("truck", "Coming", f'Set off <span style="{MF}">{P["off"]}</span> · {mins(P["off"], "11:50")} min ago'), trip(2), pt.money_line(dark=True)),
             k.body(ready_card(P["ready"]), gap=12, pad="18px 16px 0"), foot5(slide(f"Ready · {of}"), mode="dock"))


# ── 6 · where it is ──────────────────────────────────────────────────────────
def paid_card():
    return card(row(tile("cash", "good", 52), grow(txt("Paid · Cash", 14, 700, GOOD), mono(n(day.pick_paid), 26, 600, GOOD, "line-height: 30px"), gap=1), col(k.av("DO", 28), mono(P["got_at"], 12, 500, SOFT), gap=3, extra="align-items: center"), gap=12), pad="12px", extra=f"background: {GOODBG}; border-color: #BFE3CC").replace(f"background: {GOODBG}; color: {GOOD}; display", f"background: #fff; color: {GOOD}; display")


def counts():
    """The same goods in each hand: whose count, how many. What was short stands at Ready, where it arose; the shop's own count agrees."""
    def r(who, w, sub, v, c, tone=SOFT):
        have, all_ = v / P["asked"] * 100, v == P["asked"]
        bar = f'<span style="flex: 1; height: 16px; display: flex; gap: 2px"><span style="width: {have:.1f}%; background: {c}; border-radius: {"6px" if all_ else "6px 0 0 6px"}"></span>{"" if all_ else f"<span style={chr(34)}flex: 1; box-sizing: border-box; border: 1.5px dashed {WARN}; background: {WARNBG}; border-radius: 0 6px 6px 0{chr(34)}></span>"}</span>'
        return row(k.av(who, 36), col(txt(w, 14, 700, INK, "white-space: nowrap; line-height: 18px"), txt(sub, 13, 700, tone, "line-height: 17px"), gap=0, extra="width: 74px; flex: none"), bar, mono(v, 20, 600, GOOD if c == GOOD else INK, "width: 28px; text-align: right"), gap=9, extra=f"height: 60px; border-top: 1px solid {LINE}")
    return card(row(tile("roof", "blue", 44), grow(txt(P["item"], 17, 700), mono(f"{n(P['price'])} each", 13, 500, SOFT)), gap=12, extra="padding-bottom: 10px"),
                r("DO", "Asked", "Denis", P["asked"], "#A9B4D2"), r("NS", "Ready", f"{FEW} short", P["ready"], NAVY, WARNINK), r("DO", "Collected", "Denis", P["ready"], NAVY), r("MK", "Checked in", "Agrees", P["ready"], GOOD, GOOD), pad="12px 12px 2px")


feet = lambda tone="": why.quiet(tone, "DO")
p6 = k.phone(sheet_hero(who_strip(dark_btn("call", "Call Denis")), big_word("shop", "Checked in", "Musa · Store"), trip(5)),
             k.body(paid_card(), counts(), gap=12, pad="16px 16px 0"), f'<div style="position: absolute; left: 16px; right: 16px; bottom: 16px">{feet()}</div>')

# ── 7 · nothing waits ────────────────────────────────────────────────────────
clear = card(row(f'<span style="width: 38px; height: 38px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 24, 3)}</span>', txt("Nothing waits", 18, 700, GOOD, "flex: 1"), gap=12), pad="9px 12px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
go = ic("chev", 17, 2.2, SOFT)
def group(rows): return card(*[f'<div style="{"border-top: 1px solid " + LINE if i else ""}">{r}</div>' for i, r in enumerate(rows)], pad="1px 10px 1px 12px")
def wait_row(who, name, icon, was, fig): return row(tile(icon, "blue", 44), grow(txt(name, 15, 700, INK, "white-space: nowrap"), row(pt.held(who)), gap=5), col(was, mono(n(fig), 18), gap=4, extra="align-items: flex-end"), go, gap=10, extra="min-height: 72px")
WAITING = [("DO", RIDGE[0], "ridge", struck(WAS, 14), NOW), ("ML", V["name"], "valley", txt("New price", 13, 600, SOFT, "white-space: nowrap"), V["price"])]
assert AT == sorted(AT)
waiting = col(k.sec("With Mukasa", str(len(WAITING))), group([wait_row(*w) for w in WAITING]), gap=8)
def ring(v, all_, s=104, w=9):
    """The day's result, as the Agent's goal ring: green for what went, amber for what was short."""
    rad = (s - w) / 2; c = 2 * 3.14159 * rad; go_, gap = v / all_ * c, 3
    return (f'<span style="position: relative; width: {s}px; height: {s}px; flex: none"><svg width="{s}" height="{s}" viewBox="0 0 {s} {s}" aria-hidden="true"><g fill="none" stroke-width="{w}" transform="rotate(-90 {s / 2} {s / 2})"><circle cx="{s / 2}" cy="{s / 2}" r="{rad}" stroke="{GOOD}" stroke-dasharray="{go_ - gap:.1f} {c:.1f}"/>'
            f'<circle cx="{s / 2}" cy="{s / 2}" r="{rad}" stroke="#F5B26B" stroke-dasharray="{c - go_ - gap:.1f} {c:.1f}" stroke-dashoffset="-{go_:.1f}"/></g></svg>'
            f'<span style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center">{mono(v, 30, 600, INK, "line-height: 32px")}{txt(f"of {all_}", 13, 700, SOFT)}</span></span>')
job = card(row(ring(P["ready"], P["asked"]), grow(row(txt(P["item"], 16, 700, INK, "flex: 1"), go), mono(n(day.pick_paid), 27, 600, GOOD, "line-height: 34px"), row(ic("cash", 18, 2.2, GOOD), txt("Paid · Cash", 14, 700, GOOD), gap=6), gap=3), gap=16),
           f'<div style="border-top: 1px solid {LINE}; margin-top: 14px; padding-top: 12px">{pt.steps_done(("Yes", AT[0]), ("Checked in", AT[-1]))}</div>', pad="14px")
p7 = k.phone(owes_hero("Good evening, Namanve"), k.body(clear, waiting, col(k.sec("Done today", "1"), job, gap=8), gap=16, pad="16px 16px 0"), k.tabbar("Today"))


# ── beside the phones ────────────────────────────────────────────────────────
def piece(label, note, *inner):
    return col(f'<div style="font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


said_card = lambda who, t, sub, right="", tone=INK: card(row(k.av(who, 44), grow(txt(t, 17, 700, tone), sub if sub.startswith("<") else txt(sub, 13, 600, SOFT), gap=2), right, gap=12))
named = lambda *ls: pt.things(*[(l[1], l[0], l[2]) for l in ls])
lock = (f'<div style="position: relative; width: 360px; height: 780px; box-sizing: border-box; border-radius: 32px; overflow: hidden; background: {NAVY3}; padding: 34px 14px 0; display: flex; flex-direction: column; gap: 10px"><div style="text-align: center">{mono(ASKED, 60, 500, "#fff", "line-height: 66px")}<br>{txt("Saturday 17 October", 15, 600, "#D5DBEA")}</div><div style="height: 10px"></div>'
        + pt.notice("DO", "Denis asks", named(*day.ASK) + f'<div style="border-top: 1px solid {LINE}; padding-top: 7px; display: flex; justify-content: space-between">{txt("Total", 13, 700, SOFT)}{mono(n(T0), 15)}</div>', [YES, "Open"])
        + f'<div style="text-align: center; line-height: 0">{ic("down", 20, 2.4, ON)}</div>' + pt.done(YES, "Denis") + '<div style="height: 14px"></div>'
        + pt.notice("DO", "Denis is coming", named(G28), [f"Ready · {P['asked']}", "Fewer"], P["off"]) + '</div>')
gone_line = f'<div style="padding: 10px 0">{row(tile(RIDGE[1], "plain", 44), grow(txt(RIDGE[0], 15, 700, SOFT, "text-decoration: line-through")), k.chip("Not needed", "blue", "ban"), gap=8)}</div>'
not_needed = piece("3 · Not needed", "one line dropped · the slide follows", pt.ask_card(asks(4, sub="Buyer · 1 item"), [pt.line(*G28), gone_line], pt.foot(slide(f"Yes · {G28[2]}"), "Denis", "", "Total", Q1)))
again = piece("3 · Asked again", "30 min with no answer · the clock turns solid", pt.ask_card(asks(30, "Denis asks again"), LINES, yes_foot()))
later = piece("5 · Not today · Mon", "Denis puts the pickup off", said_card("DO", "Not today · Mon", f"{P['item']} · {P['asked']}", leaf("Mon 19 Oct")))
HAVE = 40
short = piece("4 · Not all of it", "tap 60 · 40 · slide · Denis reads Short · 40 of 60", pt.editor(*G28, have=HAVE, focus="qty"), pt.foot(slide(pt.says((1, "Yes"), (1, "Short"))), "Denis", "", "Total", T0 - (G28[2] - HAVE) * G28[4], pt.quick(["50", "40", "30"], "40"), "inline"))
out = piece("3 · One is Out", "Out · slide · on the Today card", pt.ask_card(asks(), [pt.line(*G28), pt.line(*RIDGE, on="Out")], pt.foot(slide(pt.says((1, "Yes"), (1, "Out"))), "Denis", "", "Total", Q1)))
back = piece("6 · Goes back to you", "from the yard, with Denis's next trip", card(row(tile("back2", "warn", 44), grow(txt("Goes back to you", 16, 700), txt(f"{RIDGE[0]} · next trip", 13, 600, SOFT)), row(mono(2, 24), txt("pcs", 13, 600, SOFT), gap=4, a="baseline"), gap=12)))
LEFT_OUT = day.pick_paid - 20_000                                # the cash was 20,000 less than the paper; the 56 sheets are right
fixed = piece("6 · Corrected", "they said How much · Denis agrees", said_card("DO", "Corrected", row(struck(day.pick_paid, 14), mono(f"→ {n(LEFT_OUT)}", 17), gap=6), f'<span style="color: {GOOD}">{ic("check", 24, 3)}</span>', GOOD))
kept = piece("6 · Kept as it was", "they said How much · Denis does not", said_card("DO", "Kept as it was", f"{mono(n(day.pick_paid), 15)}", k.round_btn("call", "plain", 44, "Call Denis")))
old = piece("7 · Old price kept", "Moses says no to the new price", said_card("ML", "Old price kept", row(txt("Valley gutter 2.4 m", 13, 600, SOFT), mono("41,000", 15), gap=8)))
invite = piece("1 · The invite", "WhatsApp · from Moses", card(row(tile("whats", "good", 44), grow(txt("Mukasa Hardware", 15, 700), txt("Open your app", 13, 600, SOFT)), ic("link", 20, 2.2, SOFT), gap=12)))
asked_pin = piece("2 · After the tap", "Moses gets: New PIN asked", new_pin(True))
paid_line = row(ic("cash", 18, 2, GOOD), mono(n(day.pick_paid), 18, 600, GOOD), txt("Paid · Cash", 13, 700, SOFT), gap=7)
fewer = piece("5 · Fewer", "Fewer on the push opens this · 56 · slide", ready_card(P["ready"], True), foot5(slide(f"Ready · {of}"), pad=k.keypad(52, True)))
none = piece("5 · None ready", "0 of 60 is an answer: Out", ready_card(0), foot5(slide("Out"), 0))
taken = piece("5 · Collected · Paid", "a push at the stall · 0 taps", pt.notice("DO", f"Collected · {P['ready']}", paid_line, when=P["got_at"]))
counted = piece("5 · Checked in", "a push from the yard · 0 taps", pt.notice("MK", f"Checked in · {P['ready']}", row(ic("check", 18, 3, GOOD), txt("Agrees", 15, 700, GOOD), gap=6), when=P["checked"]))


# taps: always both sides together, a call or WhatsApp (the cheaper) → this app
c = lambda key: f"by phone {handoffs.cheapest(handoffs.B[key])} → {sum(handoffs.B[key][5])}"


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


no_signal = k.banner("No signal", "Opens when it is back", "warn", "wifi")
undo = lambda lead, t, sub: card(row(lead, grow(txt(t, 16, 700, INK, "white-space: nowrap"), sub), pill("Undo", "line", "undo"), gap=10))
bone = lambda w, h, r=6: f'<span style="width: {w}px; height: {h}px; border-radius: {r}px; background: {TILE}; flex: none"></span>'
skel = row(bone(44, 44, 12), col(bone(98, 13), bone(82, 11), gap=9), '<span style="flex: 1"></span>', bone(124, 48, 14), gap=10, extra="min-height: 78px")
END = "sends itself when signal is back"
s1 = k.states({
    "default": me_card + red_btn("Open"), "pressed": me_card + red_btn("Open", "pressed"), "disabled": k.banner("This link is old", "", "warn", "link") + red_btn("Open", "off") + card(row(k.av("ML", 40), txt("Moses · Sourcing", 15, 700, INK, "flex: 1"), pill("Ask"), gap=12)),
    "sending": me_card + red_btn("Opening", "busy"), "success": k.toast('<span style="font-size: 16px">You are in</span>', False) + clear, "error": k.banner("It did not open", "", "bad", "alert") + me_card + red_btn("Try again", icon="retry"),
    "offline": no_signal + me_card + red_btn("Open", "off"), "empty": k.empty("link", "No link", "", pill("Use PIN"))}, {"default": "the link · Open", "disabled": "used once, or over 7 days", "sending": "never a green tick", "success": "lands on Today", "offline": "opens when signal is back", "empty": "leads to phone 2"})
wh = lambda t, c="#fff": txt(t, 15, 700, c)
s2 = k.states({
    "default": pin_box(3), "pressed": pin_box(4, here=False), "disabled": k.banner("PIN locked", "", "bad", "lock") + pin_box(0, here=False) + new_pin(),
    "sending": pin_box(4, row(ic("spin", 20, 2.4, "#fff"), wh("Opening")), here=False), "success": pin_box(4, row(ic("check", 20, 3, MINT), wh("You are in", MINT)), tone=MINT, here=False),
    "error": pin_box(4, wh("Wrong PIN · 4 tries left", "#F0A8A0"), tone="#F0A8A0", here=False) + new_pin(), "offline": no_signal + pin_box(4, here=False), "empty": pin_box(0)},
    {"default": "three of four typed", "pressed": "the fourth opens it · no button", "disabled": "5 wrong tries", "error": "the number is kept", "offline": "opens when signal is back", "empty": "nothing typed"})
change = f'<div style="border-top: 1px solid {LINE}; margin: 11px 8px 0; padding-top: 10px; display: flex; align-items: center; justify-content: space-between">{txt("Until Denis sets off", 13, 600, SOFT)}{pill("Change", "line", "edit")}</div>'
s3 = k.states({
    "default": yes_card(), "pressed": yes_card(yes_foot(slide(YES, "pressed"))), "disabled": pt.ask_card(asks(), [skel, skel], pt.foot(slide("Loading", "off"))),
    "sending": yes_card(yes_foot(slide("Sending", "busy"), who="")), "success": pt.done(YES, "Denis") + chain(1, None, [OPENED], extra=change),
    "error": pt.error() + yes_card(yes_foot(SEND_AGAIN(), who="")), "offline": pt.offline() + undo(k.av("DO", 44), YES, mono(n(T0), 13, 500, SOFT)), "empty": clear},
    {"default": c("yes"), "disabled": "the lines are still coming", "success": "10 s to undo", "error": "every line stays as set", "offline": END, "empty": "phone 7"})
ed4 = lambda **a: pt.editor(*RIDGE, **{"new": NOW, **a})
priced = row(struck(WAS), mono(f"→ {n(NOW)}", 15), gap=6)
s4 = k.states({
    "default": ed4() + foot4(slide(NEW1), ups(pad=False)), "pressed": ed4() + foot4(slide(NEW1, "pressed"), ups(pad=False)),
    "disabled": ed4(new="") + pt.foot(slide("Type the price", "off"), extra=ups(None, False), mode="inline"), "sending": ed4(focus="") + foot4(slide("Sending", "busy"), who=""),
    "success": pt.done(NEW1, "Denis, Moses") + group([f'<div style="padding: 8px 0">{row(tile("roof", "blue", 44), grow(txt(G28[0], 15, 700), mono(G28[2], 13, 500, SOFT)), k.chip("Yes", "good", "check"), gap=10)}</div>', f'<div style="padding: 8px 0">{row(tile("ridge", "blue", 44), grow(txt(RIDGE[0], 15, 700), col(priced, pt.held("DO", "ML"), gap=5, extra="align-items: flex-start"), gap=3), gap=10)}</div>']),
    "error": pt.error() + ed4(focus="") + foot4(SEND_AGAIN(), who=""), "offline": pt.offline() + undo(tile("ridge", "blue", 44), RIDGE[0], priced),
    "empty": pt.editor(*RIDGE, focus="") + yes_foot(mode="inline")}, {"default": "typed, or one quick tap", "disabled": "the price is rubbed out", "success": "60 is Yes now · the price waits", "error": f"the {n(NOW)} stays", "offline": END, "empty": "nothing differs yet"})
R = f"Ready · {of}"
s5 = k.states({
    "default": ready_card(P["ready"]) + foot5(slide(R)), "pressed": ready_card(P["ready"]) + foot5(slide(R, "pressed")), "disabled": card(skel, pad="4px 12px") + pt.foot(slide("Loading", "off"), mode="inline"),
    "sending": foot5(slide("Sending", "busy"), who=""), "success": pt.done(R, "Denis") + chain(3, None, [ANSWERED, P["off"], P["ready_at"]]),
    "error": pt.error() + foot5(SEND_AGAIN(), who=""), "offline": pt.offline() + undo(tile("roof", "blue", 44), R, mono(n(day.pick_paid), 13, 500, SOFT)), "empty": k.empty("truck", "No one is coming")},
    {"default": "starts at 60 · set to 56", "disabled": "the pickup is still coming", "success": "Denis knows before he loads", "error": "the 56 stays", "offline": END})
s6 = k.states({
    "default": feet() + why.panel("DO", why.CASH, inline=True), "pressed": why.panel("DO", why.CASH, "pressed", inline=True), "disabled": said_card("DO", "How much", mono(n(day.pick_paid), 15), pt.held("DO")) + feet("off"),
    "sending": why.panel("DO", why.CASH, "sending", inline=True), "success": why.sent("DO", "how much"), "error": pt.error() + why.panel("DO", why.CASH, "kept", inline=True),
    "offline": pt.offline() + undo(tile("alert", "warn", 44), "Not right", txt(f"How much · {n(day.pick_paid)}", 12, 600, SOFT, "white-space: nowrap")), "empty": k.empty("shop", "Nothing on its way")},
    {"default": "Not right opens it · the reason is the button", "disabled": "one question at a time", "success": "10 s to undo", "offline": END})

# ── the board ────────────────────────────────────────────────────────────────
r1 = row(k.page(1, "Open", "08:40", p1, f"{sum(handoffs.B['open'][5])} taps · the link, Open"), k.page(2, "PIN", "08:41", p2, "number kept · 4 digits · no button"),
         k.page(3, "An ask waits", OPENED, p3, f"{c('yes')} · one is Out {c('out')[9:]}"), k.page(4, "One line differs", SEEN, p4, c("price")), k.page(5, "Denis is coming", "11:50", p5, f"{c('ready')} · fewer {c('fewer')[9:]}"), gap=40, a="flex-start")
scores = col('<div style="height: 14px"></div>', f'<div style="width: 360px; height: 780px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>', gap=8)
r2 = row(k.page(6, "Where it is", "14:56", p6, f"Not right · {c('bill')}"), k.page(7, "Nothing waits", "17:10", p7, f"{c('paid')} · paid when?"), scores,
         k.page("3 · 5", "On the lock screen", ASKED, lock, "Yes, Ready and Fewer, without opening"), col(not_needed, later, gap=18), gap=40, a="flex-start")
def block(num, t, s, *side): return row(col(title(num, t), s, gap=20, extra="width: 1560px; flex: none"), col(*side, gap=18, extra="padding-top: 48px"), gap=40, a="flex-start")
main = block("1", "Open", s1, invite, asked_pin) + block("2", "PIN", s2, old, back) + block("3 · 7", "Yes · the ask on Today", s3, out, again) + block("4", "Send · one line differs", s4, short, taken, counted) + block("5", "Ready", s5, fewer, none) + block("6", "Not right", s6, fixed, kept)
bars = k.taps([(handoffs.B[x][1], handoffs.cheapest(handoffs.B[x]), sum(handoffs.B[x][5])) for x in ("yes", "out", "short", "price", "ready", "fewer")])
top = col(k.ids("Comes in", [(25, "Open"), (1, "Asked"), (5, "Asked again"), (6, "Not needed"), (7, "Coming"), (8, "Not today"), (9, "Collected · Paid"), (10, "Checked in"), (11, "Goes back to you")], "in"),
          k.ids("Goes back", [(25, "In the app"), (26, "New PIN"), (1, "Yes"), (2, "Short"), (3, "Out"), (4, "New price"), (7, "Ready"), ("9 10", "Not right")], "out"), gap=8, extra="align-items: flex-end")
if __name__ == "__main__":
    print(k.board("Today", "Today", "supplier.html · tab 1 of 3 · Sat 17 Oct · mirrors Agent Today", r1 + r2 + main + bars, h=7350, top=top))
