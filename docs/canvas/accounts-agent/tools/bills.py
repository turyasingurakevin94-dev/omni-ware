"""Bills: what the shop has to pay, by the day it falls due. python3 bills.py writes ../Bills.dc.html."""
import re
import kit as k, day, handoffs
from kit import row, col, grow, txt, mono, n, ic, card, sec

IN = {p[0]: p for p in day.PAY}
DAYNO = 17                                     # Sat 17 Oct is day 0
T0, T1, T2, T3 = "09:40", "12:10", "12:20", "10:20"
ICON = {"cash": "cash", "bank": "bank", "momo": "phone"}


def left(at):
    """Lines still to pay at a time: [(name, amount, days from today)]. A delivery recorded at 12:10 falls due in 14 days."""
    paid = {w for t, w, v in day.PAY_MOVES if v < 0 and t <= at}
    new = [(w, v, 14) for t, w, v in day.PAY_MOVES if v > 0 and t <= at]
    return [(p[0], p[2], p[4]) for p in day.PAY if p[0] not in paid] + new


for t in (T0, T3, T1, T2):
    assert sum(x[1] for x in left(t)) == day.to_pay(t), t
DUE = [(p, next(x[1] for x in day.LINES if x[0] == T3 and x[3] == p[0])) for p in day.PAY if p[4] <= 0]    # each bill and its own account
TICKED = sum(p[2] for p, _ in DUE)
OUT = {a: sum(p[2] for p, x in DUE if x == a) for a in ("bank", "cash")}
PETER = IN["Peter Sserwadda"][2]
assert len(DUE) == 3 and TICKED == 2_344_000 == day.to_pay(T0, -99, 0) == sum(OUT.values()) and OUT["cash"] == PETER
assert day.to_pay(T3, -99, 0) == 0 and day.to_pay(T0) - TICKED == day.to_pay(T3)
WAS0 = {a: day.book(T0, a) for a in OUT}                     # 09:40: what the slide will do
NOW3 = {a: day.book(T3, a) for a in OUT}                     # 10:20: what it did
WAS3 = {a: NOW3[a] + OUT[a] for a in OUT}
assert all(WAS3[a] == WAS0[a] + sum(x[2] for x in day.LINES if T0 < x[0] < T3 and x[1] == a) for a in OUT)
AFTER = [x for x in left(T0) if x[2] >= 1]
REST = [x for x in AFTER if x[0] != "Wages"]
KATWE = AFTER[0]
assert KATWE[0] == "Katwe Fabricators" and KATWE[1:] == (380_000, 2) and TICKED + sum(x[1] for x in AFTER) == day.to_pay(T0) and left(T3) == AFTER

# Nakawa's delivery: 20 bags at the price of the bill before it
BILL_N = IN["Nakawa Cement Depot"][2]
BAGS0 = int(re.search(r"(\d+) bags", IN["Nakawa Cement Depot"][5])[1])
DELIV = next(v for t, w, v in day.PAY_MOVES if w == "Nakawa Cement Depot" and v > 0)
BAGS = int(re.search(r"Cement (\d+) bags", next(h for h in handoffs.H if h[0] == 20)[4][2])[1])
EACH = BILL_N // BAGS0
assert EACH * BAGS0 == BILL_N and EACH * BAGS == DELIV
WAGE = sum(w[2] for w in day.WAGES)
assert WAGE == IN["Wages"][2] and len(day.WAGES) == 11
BANK2 = day.book(T2, "bank")
WORKDAYS = 30  # the shop's own rule in every app today: WAGE_DAYS_PER_MONTH
HASSAN = next(w for w in day.WAGES if w[1] == "Hassan")
PAYS = [("Full pay", HASSAN[2]), ("Half pay", round(HASSAN[2] - HASSAN[2] / WORKDAYS / 2)), ("No pay", round(HASSAN[2] - HASSAN[2] / WORKDAYS))]
assert [v for _, v in PAYS] == [550_000, 540_833, 531_667]


# ---- parts this board adds ----
def due_strip(at):
    """One bar of everything to pay, cut by due day: white is covered by what is in hand, amber is short."""
    hand, total, items = day.book(at), day.to_pay(at), left(at)
    days, seg, labs, x, have = sorted({max(o, 0) for _, _, o in items}), "", "", 0, hand
    for d in days:
        due = sum(v for _, v, o in items if max(o, 0) == d)
        w, ok = due / total * 318, min(due, have)
        seg += f'<rect x="{x:.1f}" y="0" width="{max(w * ok / due - 2, 3):.1f}" height="12" rx="2" fill="{"#fff" if d == 0 else "rgba(255,255,255,.55)"}"/>'
        if due > ok: seg += f'<rect x="{x + w * ok / due:.1f}" y="0" width="{w * (1 - ok / due):.1f}" height="12" rx="2" fill="{k.AMBER}"/>'
        if d != 2:                             # 19 and 20 share one label
            t = "Today" if d == 0 else "19–20" if d == 3 else str(DAYNO + d)
            c = x + w / 2 - (4 if d == 3 else 0)
            labs += f'<span style="position: absolute; top: 0; {f"left: {max(c - 24, 0):.1f}px" if c > 24 else "left: 0"}; {"width: 48px; text-align: center;" if c > 24 else ""} font-size: 12px; font-weight: 700; color: {"#fff" if d == 0 else k.ON}">{t}</span>'
        x, have = x + w, have - ok
    short = total - hand
    assert abs(x - 318) < .01 and have == 0 and short > 0
    return (f'<div role="img" aria-label="To pay by due day, and what is in hand"><svg width="318" height="12" viewBox="0 0 318 12" style="display: block">{seg}</svg><div style="position: relative; height: 16px; margin-top: 5px">{labs}</div></div>'
            + row(txt("In hand", 13, 600, k.ON), mono(n(hand), 14, 600, "#fff"), '<span style="flex: 1"></span>', mono(n(short), 14, 600, k.AMBER), txt("short", 13, 700, k.AMBER), gap=6))


def tick(on, label=""):
    """A 44px tick on a bill row: navy = in the slide."""
    box = f"background: {k.NAVY}; color: #fff" if on else f"background: #fff; box-shadow: inset 0 0 0 2px {k.DASH}; color: transparent"
    return f'<button type="button" role="checkbox" aria-checked="{"true" if on else "false"}" aria-label="{label}" style="width: 44px; height: 44px; margin: 0 -4px 0 -10px; flex: none; border: 0; background: none; padding: 0; display: flex; align-items: center; justify-content: center"><span style="width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; {box}">{ic("check", 17, 3)}</span></button>'


def amount(v, under="", w=600, c=k.INK):
    return col(mono(n(v), 16, w, c), under, gap=3, extra="align-items: flex-end; flex: none")


def acct_mark(a, note=""):
    """The account a bill leaves from: a small icon and its word."""
    return f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: {k.SOFT}">{ic(ICON[a], 14)}{day.ACC[a]}</span>' if not note else note


def bill_row(p, a, on=True, note=""):
    what = "Bonus asked" if p[1] == "agent" else p[5].split(" · ")[1].capitalize()
    late = txt(f" · {-p[4]} days late", 12, 700, k.WARN) if p[4] < 0 else ""
    return row(tick(on, p[0]), grow(txt(p[0], 15, 700, extra="white-space: nowrap"), f'<span>{mono(what, 12, 500, k.FAINT)}{late}</span>'), amount(p[2], acct_mark(a, note)), gap=8, extra="min-height: 48px")


def list_card(rows):
    return f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden">{"".join(f"""<div style="padding: 5px 12px; {"border-top: 1px solid " + k.LINE if i else ""}">{r}</div>""" for i, r in enumerate(rows))}</div>'


def head_bill(title, quiet=""):
    """A section head that also takes a paper bill."""
    return row(row(txt(title, 14, 600, k.SOFT), mono(quiet, 14, 600, k.SOFT), gap=5, extra="flex: 1") if quiet else txt(title, 17, 700, extra="flex: 1"), k.pill("New bill", "soft", "bill", label="Record a paper bill"), extra="padding-left: 4px; min-height: 44px")


def due_half(icon, title, items, when):
    """Half a line: what falls due later, folded to its name, sum and day. Two sit side by side."""
    return (f'<div role="button" style="flex: 1; min-width: 0; box-sizing: border-box; height: 62px; background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; padding: 0 8px 0 12px; display: flex; align-items: center; gap: 4px">'
            f'{grow(row(ic(icon, 16, c=k.SOFT), txt(title, 14, 700, extra="white-space: nowrap"), mono(when, 12, 500, k.FAINT), gap=5), mono(n(sum(x[1] for x in items)), 16), gap=4)}<span style="color: {k.SOFT}; display: flex">{ic("chev", 18)}</span></div>')


def folds(rest, days):
    return row(due_half("calendar", f"Later · {len(rest)}", rest, days), due_half("people", "Wages", [x for x in AFTER if x[0] == "Wages"], "Sat 31"), gap=8)


def acct_line(a, was, now, dark=False):
    """One account before and after, one compact line. One style everywhere: old struck, new bold."""
    c, s = ("#fff", k.ON) if dark else (k.INK, k.FAINT)
    old = mono(n(was), 13, 500, s, "text-decoration: line-through") + f'<span style="color: {s}">→</span>' if was != now else ""
    return f'<div style="display: flex; align-items: center; gap: 8px; height: 22px"><span style="color: {s}; display: flex">{ic(ICON[a], 17)}</span>{txt(day.ACC[a], 14, 700, c)}<span style="flex: 1"></span>{old}{mono(n(now), 15, 600, c)}</div>'


def pay_dock(state="ready", label=None, inline=False, on=True):
    d = k.dock(col(*[acct_line(a, WAS0[a], WAS0[a] - (OUT[a] if on else 0), True) for a in OUT], gap=6, extra="padding: 0 4px"), k.slide(label or f"Pay {n(TICKED)}", state), inline=inline)
    d = d.replace("padding: 16px 16px 18px", f"padding: 14px 16px {14 if inline else 38}px")
    return d if inline else d.replace("bottom: 0;", "bottom: 72px;")


def person(i, name, pay, off=False):
    """One person's month as a tile you tap when they are off. The wage stays the wage; Off takes the face's place."""
    st = f"background: {k.WARNBG}; box-shadow: inset 0 0 0 2px {k.NAVY}" if off else f"background: #fff; box-shadow: inset 0 0 0 1px {k.LINE}"
    face = f'<span style="width: 28px; height: 28px; flex: none; border-radius: 999px; background: {k.NAVY}; color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center">Off</span>' if off else k.av(i, 28)
    return f'<button type="button" aria-pressed="{"true" if off else "false"}" aria-label="{name}, off" style="height: 66px; border: 0; border-radius: 14px; padding: 0 10px; {st}; color: {k.INK}; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 5px">{row(face, txt(name, 14, 700), gap=6)}{mono(n(pay), 13, 600, k.INK)}</button>'


def paper_bill():
    """The yard's count as the paper bill it makes (Agent Receipt). The total leads."""
    return (f'<div style="background: {k.TILE}; border-radius: 16px; padding: 12px"><div style="background: #fff; border-radius: 6px; padding: 16px; box-shadow: 0 4px 14px rgba(27,36,56,.12); display: flex; flex-direction: column; gap: 14px">'
            f'{row(grow(txt("Delivery", 15, 700), mono(f"Sat 17 Oct · {T1}", 12, 500, k.FAINT)), k.frm("MK"))}'
            f'<div style="border-top: 1px solid {k.LINE}; padding-top: 14px">{row(k.tile("box"), grow(txt("Cement 50 kg", 15, 700), mono(f"{BAGS} bags × {n(EACH)}", 13, 500, k.SOFT)), gap=12)}</div>'
            f'<div style="border-top: 2px solid {k.INK}; padding-top: 12px">{row(col(txt("Total", 15, 700), mono("Due Sat 31 Oct", 12, 500, k.SOFT), gap=3), k.big(n(DELIV), 32, k.INK), a="flex-end", extra="justify-content: space-between")}</div></div></div>')


# ---- 1 to pay ----
def bills_hero(at):
    return k.hero(txt("Bills", 24, 700, "#fff", "letter-spacing: -.01em; line-height: 30px"),
                  col(k.over("To pay by 31 Oct"), mono(n(day.to_pay(at)), 34, 600, "#fff", "line-height: 38px"), gap=2), due_strip(at), extra="gap: 10px; padding: 16px 20px 16px")


p1 = k.phone(bills_hero(T0), k.body(head_bill("Due today"), list_card([bill_row(p, a) for p, a in DUE]), folds(REST, "19–28"), gap=8, pad="8px 16px 0"),
             pay_dock(), k.tabbar("Bills", plus=k.NAVY))

# ---- 2 one supplier ----
now_owe = sum(x[1] for x in left("12:09") if x[0] == "Nakawa Cement Depot")
assert now_owe == 0 and sum(x[1] for x in left(T1) if x[0] == "Nakawa Cement Depot") == DELIV
bill_paid = row(k.tile("check", "good"), grow(txt("Bill 0932", 15, 700), mono(f"Cement, {BAGS0} bags", 12, 500, k.FAINT)), amount(BILL_N, txt(f"Paid {T3} · Bank", 12, 700, k.GOOD)), gap=12, extra="min-height: 44px")
owe_us = row(k.tile("scale"), grow(txt("They owe us", 15, 700)), mono("0", 16, 600, k.FAINT), k.round_btn("plus", label="They owe us"), gap=12, extra="min-height: 44px")
def rec_dock(btn, inline=False):
    return k.dock(row(txt("We owe", 14, 700, "#fff"), mono(n(now_owe), 14, 500, k.ON), f'<span style="color: {k.ON}">→</span>', mono(n(DELIV), 15, 600, "#fff"), '<span style="flex: 1"></span>', k.told("Denis", "Bill recorded", True), gap=6), btn, inline=inline)
number = k.field("Bill number", txt("If there is one", 15, 600, k.FAINT), "dash", k.round_btn("camera", label="Photo of the bill"))
p2 = k.phone(k.sheet(
    k.strip("Nakawa Cement Depot", "Cement · 14 days to pay", k.tile("NC", s=44), close="back"),
    sec("Bill to record", "1", dot=True), paper_bill(), number, k.rows_card([bill_paid, owe_us]), top=24, gap=12), rec_dock(k.white_btn("Record", "check")))

# ---- 3 wages ----
def months():
    m = lambda w, s, on: f'<button type="button" aria-pressed="{"true" if on else "false"}" style="height: 44px; border: 0; border-radius: 999px; padding: 0 14px; background: {"#fff" if on else "transparent"}; color: {k.NAVY if on else k.ON}; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px; white-space: nowrap">{s}{w}</button>'
    return f'<div style="display: flex; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.1)">{m("Sept · Paid", ic("check", 15, 3, k.MINT), False)}{m("October", "", True)}</div>'


def days(on=5, off=()):
    c = ""
    for i, w in enumerate(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]):
        a = i == on
        c += f'<button type="button" aria-pressed="{"true" if a else "false"}" style="flex: 1; height: 44px; border: 0; border-radius: 12px; background: {k.NAVY if a else "#fff"}; {"" if a else f"box-shadow: inset 0 0 0 1px {k.LINE};"} color: {"#fff" if a else k.INK}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px"><span style="font-size: 12px; font-weight: 600; color: {k.ON if a else k.SOFT}">{w}</span>{mono(12 + i, 15, 600, "#fff" if a else k.INK)}</button>'
    return f'<div style="display: flex; gap: 6px">{c}</div>'


grid = lambda off="HS", ws=day.WAGES: f'<div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 7px">{"".join(person(i, nm, v, i == off) for i, nm, v in ws)}</div>'


def pay_picks(on="Full pay"):
    """Each choice with the month's wage it makes."""
    c = ""
    for w, v in PAYS:
        a = w == on
        c += f'<button type="button" role="radio" aria-checked="{"true" if a else "false"}" style="flex: 1; height: 58px; border: 0; border-radius: 14px; padding: 0; background: {"#fff" if a else "rgba(255,255,255,.1)"}; color: {k.NAVY if a else "#fff"}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px"><span style="font-size: 13px; font-weight: 700">{w}</span>{mono(n(v), 15, 600, k.NAVY if a else k.ON)}</button>'
    return f'<div style="display: flex; gap: 6px">{c}</div>'


def off_dock(btn, inline=False):
    return k.dock(row(k.av("HS", 28), txt("Hassan · off Sat 17", 15, 700, "#fff", "flex: 1"), txt("October", 13, 600, k.ON), gap=8), pay_picks(), btn, inline=inline)


wage_hero = k.hero(row(months(), '<span style="flex: 1"></span>', k.round_btn("x", "dark")),
                   row(col(k.over("Wages · 11 people"), mono(n(WAGE), 34, 600, "#fff", "line-height: 38px"), gap=2), '<span style="flex: 1"></span>', txt("Sat 31 Oct", 14, 700, k.ON, "padding-bottom: 6px"), a="flex-end"),
                   k.bar([(BANK2 / WAGE, "#fff"), (1 - BANK2 / WAGE - .005, k.AMBER)], 8, "rgba(255,255,255,.12)"),
                   row(txt("Bank", 13, 600, k.ON), mono(n(BANK2), 13, 600, "#fff"), '<span style="flex: 1"></span>', mono(n(WAGE - BANK2), 13, 600, k.AMBER), txt("more in Bank", 13, 700, k.AMBER), gap=6), extra="gap: 8px; padding: 12px 20px 14px")
p3 = k.phone(wage_hero, k.body(sec("Who was off?"), days(), grid(), gap=8, pad="8px 16px 0"), off_dock(k.white_btn("Save", "check")))

# ---- 4 after paying ----
def paid_row(p, a):
    bonus = p[1] == "agent"
    hears = k.told("Peter", "Bonus paid", done=True) if bonus else k.sees("Their app", "Paid", done=True)
    return row(f'<span style="width: 24px; height: 24px; border-radius: 999px; background: {k.GOODBG}; color: {k.GOOD}; display: flex; align-items: center; justify-content: center; flex: none">{ic("check", 16, 3)}</span>',
               grow(txt(p[0], 15, 700, extra="white-space: nowrap"), mono("September" if bonus else p[5].split(" · ")[1].capitalize(), 12, 500, k.FAINT)), amount(p[2], hears), gap=6, extra="min-height: 44px")


def paid_card():
    hd = row(grow(row(txt("Paid", 17, 700, k.GOOD), mono(T3, 13, 500, k.SOFT), gap=8, a="baseline")), mono(n(TICKED), 20, 600, k.GOOD), extra="min-height: 28px")
    out = [hd] + [paid_row(p, a) for p, a in DUE] + [col(*[acct_line(a, WAS3[a], NOW3[a]) for a in OUT], gap=4)]
    ln = "".join(f'<div style="padding: {"9px" if i in (0, 4) else "5px"} 12px; {"border-top: 1px solid " + k.LINE if i else "background: " + k.GOODBG}">{x}</div>' for i, x in enumerate(out))
    return f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden">{ln}</div>'


p4 = k.phone(bills_hero(T3), k.body(paid_card(), head_bill("Next · Mon 19 Oct ·", n(KATWE[1])), folds(REST, "19–28"), gap=12, pad="14px 16px 0"), k.tabbar("Bills"))
assert sum(x[1] for x in REST) + WAGE == day.to_pay(T3)


# ---- the eight states, three times ----
three_due = lambda on=True, note="": list_card([bill_row(p, a, on, note) for p, a in DUE])
flat = lambda w, c: txt(w, 12, 700, c)
S1 = k.states({
    "default": three_due() + pay_dock(inline=True),
    "pressed": three_due() + pay_dock("pressed", inline=True),
    "disabled": three_due(False) + pay_dock("off", "Tick a bill", inline=True, on=False),
    "sending": three_due(True, flat("Paying…", k.SOFT)) + pay_dock("busy", "Paying…", inline=True),
    "success": paid_card(),
    "error": k.banner("Not paid. Nothing moved.", "", "bad", "alert") + three_due() + pay_dock(label="Try again", inline=True),
    "offline": three_due(True, flat("Not sent yet", k.WARNINK)) + k.banner("No signal", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": k.empty("check", "Nothing to pay today", f"Next: Mon 19 Oct · {n(KATWE[1])}"),
}, {"default": "due by today = ticked, each from its own account", "pressed": "drag to the end", "disabled": "nothing ticked", "sending": "one write, all or nothing", "success": "bell = Peter's push · eye = the supplier's app", "error": "all or nothing · ticks are kept", "offline": "sends itself, once", "empty": "ticks come back on the due day"})
one = lambda r, lead="plain": card(k.line(k.tile("truck" if lead == "plain" else {"good": "check", "bad": "alert", "warn": "wifi"}[lead], lead), f"Cement 50 kg, {BAGS} bags", f"From Musa · {T1}", r), pad="10px 12px")
S2 = k.states({
    "default": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn("Record", "check"), True),
    "pressed": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn("Record", "check", "pressed"), True),
    "disabled": one(k.chip("No price", "warn")) + k.field("Price each", mono("0", 18, 600, k.FAINT), "on") + k.dock(k.white_btn("Type the price", "", "off"), inline=True),
    "sending": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn("Recording…", "", "busy"), True),
    "success": one(amount(DELIV, flat("Due 31 Oct", k.SOFT)), "good") + k.toast("Bill recorded") + row(k.told("Denis", "Bill recorded", done=True)),
    "error": one(mono(n(DELIV), 16), "bad") + k.banner("Not recorded", "The count is kept", "bad", "alert") + k.dock(k.white_btn("Try again", "retry"), inline=True),
    "offline": one(amount(DELIV, flat("Not sent yet", k.WARNINK)), "warn") + k.banner("No signal", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": k.empty("check", "No bill to record", "Nakawa Cement Depot"),
}, {"default": "1 tap · from the yard's count", "pressed": "a tap, not a slide: no money leaves", "disabled": "no price known for the goods", "sending": "", "success": "Undo 10 s", "error": "one bill per delivery", "offline": "sends itself, once", "empty": "nothing waits from the yard"})
three = lambda off="HS": grid(off, day.WAGES[-3:])
S3 = k.states({
    "default": three() + off_dock(k.white_btn("Save", "check"), True),
    "pressed": three() + off_dock(k.white_btn("Save", "check", "pressed"), True),
    "disabled": three("") + k.dock(k.white_btn("Tap who was off", "", "off"), inline=True),
    "sending": three() + off_dock(k.white_btn("Saving…", "", "busy"), True),
    "success": three() + k.toast("Hassan · off Sat 17"),
    "error": three() + k.banner("Not saved", "Hassan is still picked", "bad", "alert") + k.dock(k.white_btn("Try again", "retry"), inline=True),
    "offline": three() + k.banner("Not sent yet", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": k.empty("people", "Nobody is on wages yet", "Joseph sets each person's pay"),
}, {"default": "Full pay is already on", "pressed": "", "disabled": "today is already picked", "sending": "", "success": "Undo 10 s · Full pay: nothing changes", "error": "the pick is kept", "offline": "sends itself, once", "empty": "a new shop"})

b = lambda j: "taps %d → %d" % handoffs.B(j)
pages = [k.page(1, "To pay", T0, p1, f"Pay a supplier: {b('Pay a supplier')}"), k.page(2, "One supplier", T1, p2, f"Delivery's bill: {b('Record a delivery' + chr(39) + 's bill')}"),
         k.page(3, "Wages", T2, p3, f"One day off: {b(chr(79) + 'ne person' + chr(39) + 's day off')}"), k.page(4, "After paying", T3, p4, f"Pay a bonus: {b('Pay a bonus')}")]
scores = f'<div style="width: 360px; flex: none; margin-top: 22px; height: 780px; box-sizing: border-box; background: #fff; border: 1px solid {k.LINE}; border-radius: 24px; padding: 16px"><!--SCORES--></div>'
block = lambda t, s: col(txt(t, 17, 700), s, gap=12)
H = {h[0]: h for h in handoffs.H}
top = row(k.ids("Comes in", [(25, H[25][3]), (23, H[23][3]), (20, H[20][3]), (21, "Extra goods kept"), (22, H[22][3])], "in"), k.ids("Goes back", [(20, "Bill recorded"), (23, "Bonus paid")], "out"), gap=12)
jobs = ["Pay a supplier", "Record a delivery's bill", "Record a paper bill by hand", "Supplier credit", "Pay a bonus", "Goods left with us, sold", "Wages and rent", "One person's day off"]
inner = (row(*pages, scores, gap=40, a="flex-start") + block("The slide · phones 1 and 4", S1) + block("Record · phone 2", S2) + block("Save a day off · phone 3", S3) + k.taps([(j.replace(" by hand", ""), *handoffs.B(j)) for j in jobs]))
if __name__ == "__main__":
    import sys
    print(k.board("Bills", "Bills", "accounts.html · tab 3 of 4 · Sat 17 Oct · mirrors Agent Money", inner, h=int(sys.argv[1]) if len(sys.argv) > 1 else 3470, top=top))
