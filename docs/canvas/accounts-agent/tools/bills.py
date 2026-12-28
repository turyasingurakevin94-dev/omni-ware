"""Bills: what the shop has to pay, by the day it falls due. python3 bills.py writes ../Bills.dc.html."""
import re
import kit as k, day, handoffs
from kit import row, col, grow, txt, mono, n, ic, card, sec

IN = {p[0]: p for p in day.PAY}
DAYNO = 17                                     # Sat 17 Oct is day 0
T0, T1, T2, T3 = "09:40", "12:10", "12:20", "10:20"


def left(at):
    """Lines still to pay at a time: [(name, amount, days from today)]. A delivery recorded at 12:10 falls due in 14 days."""
    paid = {w for t, w, v in day.PAY_MOVES if v < 0 and t <= at}
    new = [(w, v, 14) for t, w, v in day.PAY_MOVES if v > 0 and t <= at]
    return [(p[0], p[2], p[4]) for p in day.PAY if p[0] not in paid] + new


for t in (T0, T3, T1, T2):
    assert sum(x[1] for x in left(t)) == day.to_pay(t), t
BANKED = [p for p in day.PAY if p[4] <= 0 and p[1] == "supplier"]           # the two ticked together, from Bank
TICKED = sum(p[2] for p in BANKED)
PETER = IN["Peter Sserwadda"][2]
B0, B1 = day.book(T0, "bank"), day.book(T3, "bank")
assert len(BANKED) == 2 and TICKED == 2_260_000 == B0 - B1 and TICKED + PETER == day.to_pay(T0, -99, 0)
assert day.to_pay(T3, -99, 0) == PETER and day.to_pay(T0) - TICKED == day.to_pay(T3)
WEEK = [x for x in left(T0) if 1 <= x[2] <= 6]
LATER = [x for x in left(T0) if x[2] >= 7]
W_SUM, L_SUM = sum(x[1] for x in WEEK), sum(x[1] for x in LATER)
assert TICKED + PETER + W_SUM + L_SUM == day.to_pay(T0) and PETER + W_SUM + L_SUM == day.to_pay(T3)
REST = [x for x in WEEK + LATER if x[0] != "Wages"]
assert sum(x[1] for x in REST) + IN["Wages"][2] == W_SUM + L_SUM and {x[2] for x in REST} == {2, 3, 7, 11}
assert W_SUM == day.to_pay(T0, 1, 6) and L_SUM == day.to_pay(T0, 7)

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


# ---- parts this board adds ----
def due_strip(at, h=58):
    """A column a day for 15 days: what is in hand (pale) and what falls due that day (white). What in hand can't cover hangs below, amber."""
    hand, items, w, pitch = day.book(at), left(at), 15, 320 / 15
    sc, have, bars, labs = h / hand, hand, "", ""
    for d in range(15):
        due = sum(v for _, v, o in items if max(o, 0) == d)
        cover, x = min(due, have), d * pitch + (pitch - w) / 2
        rest = have - cover
        top = h - have * sc
        if rest: bars += f'<rect x="{x:.1f}" y="{h - rest * sc:.1f}" width="{w}" height="{rest * sc:.1f}" rx="2.5" fill="rgba(255,255,255,.17)"/>'
        if cover: bars += f'<rect x="{x:.1f}" y="{top:.1f}" width="{w}" height="{max(cover * sc - (1.5 if rest else 0), 1.8):.1f}" rx="{2.5 if cover * sc > 6 else .9}" fill="#fff"/>'
        if due > cover: bars += f'<rect x="{x:.1f}" y="{h + 2}" width="{w}" height="{max((due - cover) * sc, 4):.1f}" rx="2" fill="{k.AMBER}"/>'
        if due or d == 0:
            labs += f'<span style="position: absolute; top: 0; {"left: 2px" if d == 0 else f"left: {x + w / 2 - 14:.1f}px; width: 28px; text-align: center"}; font-size: 12px; font-weight: 700; color: {"#fff" if d == 0 else k.ON}">{"Today" if d == 0 else DAYNO + d}</span>'
        have -= due
    assert have == hand - day.to_pay(at)
    gap = f'<span style="position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 700; color: {k.AMBER}"><span style="width: 8px; height: 8px; border-radius: 2px; background: {k.AMBER}"></span>{mono(n(-have), 13, 600, k.AMBER)} short · Sat 31</span>' if have < 0 else ""
    return (f'<div role="img" aria-label="Due by day against what is in hand" style="position: relative; height: {h + 28}px">{gap}'
            f'<svg width="320" height="{h + 8}" viewBox="0 0 320 {h + 8}" style="display: block">{bars}</svg><div style="position: absolute; left: 0; right: 0; bottom: 0; height: 16px">{labs}</div></div>')


def tabs():
    """The kit's tab bar with the +'s own padding off, so it is a circle."""
    return k.tabbar("Bills").replace("position: relative; width: 64px", "position: relative; padding: 0; width: 64px")


def quiet_tabbar():
    """The tab bar under a slide: the + sits flat and navy, so the slide's knob is the one red thing."""
    t = tabs()
    for a, b in (("margin-top: -26px", "margin-top: 5px"), ("width: 64px; height: 64px", "width: 46px; height: 46px"), (f"border: 4px solid {k.BG}", "border: 0"), (f"background: {k.RED}", f"background: {k.NAVY}"), ("; box-shadow: 0 6px 20px rgba(201,58,48,.35)", "")):
        assert a in t, a
        t = t.replace(a, b)
    return t


def tick(on, label=""):
    """A 44px tick on a bill row: navy = in the slide."""
    box = f"background: {k.NAVY}; color: #fff" if on else f"background: #fff; box-shadow: inset 0 0 0 2px {k.DASH}; color: transparent"
    return f'<button type="button" role="checkbox" aria-checked="{"true" if on else "false"}" aria-label="{label}" style="width: 44px; height: 44px; margin: 0 -4px 0 -10px; flex: none; border: 0; background: none; padding: 0; display: flex; align-items: center; justify-content: center"><span style="width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; {box}">{ic("check", 17, 3)}</span></button>'


def amount(v, under="", w=600, c=k.INK):
    return col(mono(n(v), 16, w, c), under, gap=3, extra="align-items: flex-end; flex: none")


def bill_row(p, on=True, under=None):
    late = k.chip(f"{-p[4]} days late", "warn") if p[4] < 0 else txt("Due today", 12, 600, k.SOFT)
    return row(tick(on, p[0]), grow(txt(p[0], 15, 700, extra="white-space: nowrap"), mono(p[5].replace("Cement 30 bags", "Cement, 30 bags"), 12, 500, k.FAINT)), amount(p[2], late if under is None else under), gap=8, extra="min-height: 48px")


def pay_group(acct, right, rows):
    """Bills one slide pays, under the account they leave from."""
    i = {"cash": "cash", "bank": "bank", "momo": "phone"}[acct]
    hd = f'<div style="display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px; background: {k.TILE}; color: {k.SOFT}">{ic(i, 16)}{txt("From " + day.ACC[acct], 13, 700, k.INK, "flex: 1")}{right}</div>'
    return f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden">{hd}{"".join(f"""<div style="padding: 6px 12px; {"border-top: 1px solid " + k.LINE if i else ""}">{r}</div>""" for i, r in enumerate(rows))}</div>'


def due_half(icon, title, items, when):
    """Half a line: what falls due later, folded to its name, sum and day. Two sit side by side."""
    return (f'<div role="button" style="flex: 1; min-width: 0; box-sizing: border-box; height: 62px; background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; padding: 0 8px 0 12px; display: flex; align-items: center; gap: 4px">'
            f'{grow(row(ic(icon, 16, c=k.SOFT), txt(title, 14, 700), mono(when, 12, 500, k.FAINT), gap=6), mono(n(sum(x[1] for x in items)), 16), gap=4)}<span style="color: {k.SOFT}; display: flex">{ic("chev", 18)}</span></div>')


folds = lambda: row(due_half("calendar", f"Later · {len(REST)}", REST, "19–28"), due_half("people", "Wages", [x for x in LATER if x[0] == "Wages"], "Sat 31"), gap=8)


def from_acct(acct, a, b, switch=True):
    """The dock's account line: was → now, and a tap to pay from another."""
    i = {"cash": "cash", "bank": "bank", "momo": "phone"}[acct]
    sw = f'<span style="color: {k.ON}; display: flex">{ic("updown", 18)}</span>' if switch else ""
    return f'<div role="button" aria-label="Pay from {day.ACC[acct]}" style="display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 4px"><span style="color: #fff; display: flex">{ic(i, 20)}</span>{txt(day.ACC[acct], 15, 700, "#fff")}{sw}<span style="flex: 1"></span>{mono(n(a), 14, 500, k.ON)}<span style="color: {k.ON}">→</span>{mono(n(b), 16, 600, "#fff")}</div>'


def pay_dock(state="ready", label=None, inline=False, bottom=72, acct="bank", a=B0, b=B1, top=""):
    d = k.dock(top, from_acct(acct, a, b), k.slide(label or f"Pay {n(a - b)}", state), inline=inline)
    d = d.replace("padding: 16px 16px 18px", "padding: 8px 16px 14px").replace("gap: 12px; box-shadow", "gap: 4px; box-shadow")
    return d if inline else d.replace("bottom: 0;", f"bottom: {bottom}px;")


def person(i, name, pay, off=False):
    """One person's pay as a tile you tap when they are off."""
    bg, fg = k.PEOPLE[i][:2] if i in k.PEOPLE else ("#E8EBF0", "#3D4A5C")
    face = f'<span aria-hidden="true" style="width: 26px; height: 26px; border-radius: 999px; background: {bg}; color: {fg}; font-size: 10px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none">{i}</span>'
    st = f"background: {k.WARNBG}; box-shadow: inset 0 0 0 2px {k.NAVY}" if off else f"background: #fff; box-shadow: inset 0 0 0 1px {k.LINE}"
    low = row(txt("Off", 12, 700, k.WARNINK), mono(n(pay), 13, 600, k.INK), gap=6) if off else mono(n(pay), 13, 600, k.INK)
    return f'<button type="button" aria-pressed="{"true" if off else "false"}" aria-label="{name}, off" style="height: 68px; border: 0; border-radius: 14px; padding: 0 10px; {st}; color: {k.INK}; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 5px">{row(face, txt(name, 14, 700), gap=6)}{low}</button>'


def paper_bill(tone=""):
    """The bill the yard's count makes, drawn as the paper it stands for (Agent Receipt)."""
    g = "display: grid; grid-template-columns: 56px 1fr 48px 62px; gap: 4px; align-items: baseline"
    th = lambda t, r="": f'<span style="font-size: 12px; font-weight: 700; letter-spacing: .02em; color: {k.SOFT}; {r}">{t}</span>'
    r = "text-align: right"
    return (f'<div style="background: {k.TILE}; border-radius: 16px; padding: 12px"><div style="background: #fff; border-radius: 6px; padding: 14px; box-shadow: 0 4px 14px rgba(27,36,56,.12); display: flex; flex-direction: column; gap: 10px">'
            f'{row(grow(txt("Nakawa Cement Depot", 15, 700), mono(f"Delivered 12:10", 12, 500, k.FAINT)), k.frm("MK"), a="flex-start")}'
            f'<div style="{g}; border-bottom: 1px solid {k.LINE}; padding-bottom: 6px">{th("QTY")}{th("ITEM")}{th("EACH", r)}{th("AMOUNT", r)}</div>'
            f'<div style="{g}">{mono(f"{BAGS} bags", 13)}{txt("Cement 50 kg", 13, 700)}<span style="{r}">{mono(n(EACH), 13, 500, k.SOFT)}</span><span style="{r}">{mono(n(DELIV), 13)}</span></div>'
            f'<div style="border-top: 2px solid {k.INK}; padding-top: 10px">{row(grow(txt("Total", 15, 700), mono("Due Sat 31 Oct", 12, 500, k.SOFT)), mono("UGX " + n(DELIV), 19))}</div></div></div>')


def side(label, v, on=False, btn=""):
    """Which way the money lies with one supplier."""
    return f'<div style="flex: 1; min-width: 0; background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; padding: 10px 12px; box-sizing: border-box; min-height: 68px; display: flex; align-items: center; gap: 6px">{grow(txt(label, 12, 600, k.SOFT), v, gap=4)}{btn}</div>'


# ---- 1 to pay ----
def bills_hero(at, was=""):
    b = "In hand"
    plus = k.pill("Bill", "ghost", "plus", label="Record a paper bill")
    return k.hero(row(grow(txt("Bills", 24, 700, "#fff", "letter-spacing: -.01em")), plus, extra="min-height: 44px"),
                  row(col(k.over("To pay by 31 Oct"), mono(n(day.to_pay(at)), 32, 600, "#fff", "line-height: 36px"), gap=2), f'<span style="flex: 1"></span>',
                      col(row(f'<span style="width: 8px; height: 8px; border-radius: 2px; background: rgba(255,255,255,.3)"></span>', txt(b, 12, 600, k.ON), gap=5), mono(n(day.book(at)), 15, 600, "#fff"), gap=4, extra="align-items: flex-end"), a="flex-end"),
                  due_strip(at), extra="gap: 8px; padding: 14px 20px 14px")


peter_row = lambda right: row(tick(False, "Peter Sserwadda"), grow(txt("Peter Sserwadda", 15, 700), mono("Bonus asked · September", 12, 500, k.FAINT)), right, gap=8, extra="min-height: 48px")
p1 = k.phone(bills_hero(T0), k.body(
    pay_group("bank", mono(n(TICKED), 13, 600, k.INK), [bill_row(p) for p in BANKED]),
    pay_group("cash", "", [peter_row(amount(PETER, txt("Due today", 12, 600, k.SOFT)))]),
    folds(), gap=9, pad="10px 16px 0"), pay_dock(), quiet_tabbar())

# ---- 2 one supplier ----
now_owe = sum(x[1] for x in left("12:09") if x[0] == "Nakawa Cement Depot")
assert now_owe == 0 and sum(x[1] for x in left(T1) if x[0] == "Nakawa Cement Depot") == DELIV
bill_paid = row(k.tile("check", "good"), grow(txt("Bill 0932", 15, 700), mono(f"Cement, {BAGS0} bags", 12, 500, k.FAINT)), amount(BILL_N, txt("Paid 10:20 · Bank", 12, 700, k.GOOD)), gap=12, extra="min-height: 44px")
owe_sides = lambda a: row(side("We owe", mono(n(a), 20)), side("They owe us", mono("0", 20, 600, k.FAINT), btn=k.round_btn("plus", label="They owe us")), gap=8)
def rec_dock(btn, inline=False, now=True):
    return k.dock(k.dock_total(col(txt("We owe", 13, 600, k.ON), k.told("Denis", "Bill recorded", True), gap=4), row(mono(n(now_owe), 16, 500, k.ON), f'<span style="color: {k.ON}">→</span>', mono(n(DELIV), 22, 600, "#fff"), gap=8)), btn, inline=inline)
number = k.field("Bill number", txt("If there is one", 15, 600, k.FAINT), "dash", k.round_btn("camera", label="Photo of the bill"))
p2 = k.phone(k.sheet(
    k.strip("Nakawa Cement Depot", "Cement · 14 days to pay", k.tile("NC", s=44), close="back"),
    owe_sides(now_owe), sec("Bill to record", "1", dot=True), paper_bill(), number, sec("Bills", "1"), card(bill_paid), top=24, gap=10), rec_dock(k.white_btn(f"Record {n(DELIV)}", "check")))

# ---- 3 wages ----
def cover_bar():
    gap = WAGE - BANK2
    return col(k.bar([(BANK2 / WAGE, "#fff"), (gap / WAGE - .005, k.AMBER)], 10, "rgba(255,255,255,.12)"),
               row(txt("Bank", 12, 600, k.ON), mono(n(BANK2), 13, 600, "#fff"), '<span style="flex: 1"></span>', mono(n(gap), 13, 600, k.AMBER), txt("to find", 12, 700, k.AMBER), gap=6), gap=8)


def months():
    m = lambda w, s, on: f'<button type="button" aria-pressed="{"true" if on else "false"}" style="height: 44px; border: 0; border-radius: 999px; padding: 0 14px; background: {"#fff" if on else "transparent"}; color: {k.NAVY if on else k.ON}; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px; white-space: nowrap">{s}{w}</button>'
    return f'<div style="display: flex; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.1)">{m("Sept · Paid", ic("check", 15, 3, k.MINT), False)}{m("October", "", True)}</div>'


def days(on=5, off=()):
    c = ""
    for i, w in enumerate(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]):
        a = i == on
        c += f'<button type="button" aria-pressed="{"true" if a else "false"}" style="flex: 1; height: 48px; border: 0; border-radius: 12px; background: {k.NAVY if a else "#fff"}; {"" if a else f"box-shadow: inset 0 0 0 1px {k.LINE};"} color: {"#fff" if a else k.INK}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px"><span style="font-size: 12px; font-weight: 600; color: {k.ON if a else k.SOFT}">{w}</span>{mono(12 + i, 15, 600, "#fff" if a else k.INK)}</button>'
    return f'<div style="display: flex; gap: 6px">{c}</div>'


HASSAN = next(w for w in day.WAGES if w[1] == "Hassan")
grid = lambda off="HS", ws=day.WAGES: f'<div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 6px">{"".join(person(i, nm, v, i == off) for i, nm, v in ws)}</div>'
def off_dock(btn, inline=False, pick="Full pay"):
    return k.dock(row(grow(txt("Hassan · off Sat 17", 15, 700, "#fff")), mono(n(HASSAN[2]), 18, 600, "#fff"), gap=8), k.seg([("Full pay", ""), ("Half pay", ""), ("No pay", "")], pick, dark=True), btn, inline=inline).replace("padding: 16px 16px 18px", "padding: 14px 16px 16px").replace("gap: 12px; box-shadow", "gap: 10px; box-shadow")
wage_hero = k.hero(row(months(), '<span style="flex: 1"></span>', k.round_btn("x", "dark")),
                   row(col(k.over("Wages · 11 people"), mono(n(WAGE), 32, 600, "#fff", "line-height: 36px"), gap=2), '<span style="flex: 1"></span>', col(txt("Due", 12, 600, k.ON), txt("Sat 31 Oct", 15, 700, "#fff"), gap=3, extra="align-items: flex-end"), a="flex-end"),
                   cover_bar(), extra="gap: 10px; padding: 14px 20px 16px")
p3 = k.phone(wage_hero, k.body(sec("Who was off?", "1"), days(), grid(), gap=8, pad="8px 16px 0"), off_dock(k.white_btn("Save", "check")))

# ---- 4 after paying ----
def paid_row(p):
    return row(f'<span style="width: 26px; height: 26px; border-radius: 999px; background: {k.GOODBG}; color: {k.GOOD}; display: flex; align-items: center; justify-content: center; flex: none">{ic("check", 16, 3)}</span>',
               grow(txt(p[0], 15, 700, extra="white-space: nowrap"), mono(p[5].split(" · ")[1].capitalize(), 12, 500, k.FAINT)), amount(p[2], k.sees("Their app", "Paid")), gap=10, extra="min-height: 48px")


def was_now(a, b):
    """An account before and after, on one bar: the part that left is hatched."""
    hatch = f"repeating-linear-gradient(135deg, {k.DASH} 0 3px, {k.TILE} 3px 6px)"
    return col(row(ic("bank", 18), txt("Bank", 14, 700), '<span style="flex: 1"></span>', mono(n(a), 13, 500, k.FAINT, "text-decoration: line-through"), "→", mono(n(b), 16), gap=8), k.bar([(b / a, k.NAVY), ((a - b) / a - .004, hatch)], 8), gap=8)


def paid_card(rows=True):
    hd = row(grow(row(txt("Paid", 17, 700, k.GOOD), mono(T3, 13, 500, k.SOFT), gap=8, a="baseline")), mono(n(TICKED), 20, 600, k.GOOD), extra="min-height: 28px")
    out = [hd] + [paid_row(p) for p in BANKED] + [was_now(B0, B1)]
    ln = "".join(f'<div style="padding: {"10px" if i in (0, 3) else "6px"} 12px; {"border-top: 1px solid " + k.LINE if i else "background: " + k.GOODBG}">{x}</div>' for i, x in enumerate(out))
    return f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden">{ln}</div>'


p4 = k.phone(bills_hero(T3), k.body(paid_card(), sec("Still to pay today", n(day.to_pay(T3, -99, 0))),
    card(row(k.av("PS", 40), grow(txt("Peter Sserwadda", 15, 700, extra="white-space: nowrap"), mono(f"Bonus asked · {n(PETER)}", 12, 500, k.FAINT)), k.pill("Pay"), gap=12, extra="min-height: 44px"), pad="8px 12px"),
    folds(), gap=11, pad="14px 16px 0"), tabs())


# ---- the eight states, three times ----
two = lambda on=True, u=None: pay_group("bank", mono(n(TICKED if on else 0), 13), [bill_row(p, on, u) for p in BANKED])
flat = lambda w, c: txt(w, 12, 700, c)
S1 = k.states({
    "default": two() + pay_dock(inline=True),
    "pressed": two() + pay_dock("pressed", inline=True),
    "disabled": two(False) + pay_dock("off", "Tick a bill", inline=True, a=B0, b=B0),
    "sending": two(True, flat("Paying…", k.SOFT)) + pay_dock("busy", "Paying…", inline=True),
    "success": paid_card(),
    "error": two() + k.banner("Not paid. Nothing left Bank.", "", "bad", "alert") + pay_dock(label="Try again", inline=True),
    "offline": two(True, flat("Not sent yet", k.WARNINK)) + k.banner("No signal", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": k.empty("check", "Nothing to pay today", f"Next: Mon 19 Oct · {n(WEEK[0][1])}"),
}, {"default": "due by today = ticked", "pressed": "drag to the end", "disabled": "nothing ticked", "sending": "one write, all or nothing", "success": "slide = no Undo · their app shows Paid", "error": "ticks are kept", "offline": "sends itself, once", "empty": "ticks come back on the due day"})
one = lambda r, lead="plain": card(k.line(k.tile("truck" if lead == "plain" else {"good": "check", "bad": "alert", "warn": "wifi"}[lead], lead), f"Cement 50 kg, {BAGS} bags", f"From Musa · {T1}", r), pad="10px 12px")
S2 = k.states({
    "default": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn(f"Record {n(DELIV)}", "check"), True),
    "pressed": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn(f"Record {n(DELIV)}", "check", "pressed"), True),
    "disabled": one(k.chip("No price", "warn")) + k.field("Price each", mono("0", 18, 600, k.FAINT), "on") + k.dock(k.white_btn("Type the price", "", "off"), inline=True),
    "sending": one(mono(n(DELIV), 16)) + rec_dock(k.white_btn("Recording…", "", "busy"), True),
    "success": one(amount(DELIV, flat("Due 31 Oct", k.SOFT)), "good") + k.toast("Bill recorded") + row(k.told("Denis", "Bill recorded")),
    "error": one(mono(n(DELIV), 16), "bad") + k.banner("Not recorded", "The count is kept", "bad", "alert") + k.dock(k.white_btn("Try again", "retry"), inline=True),
    "offline": one(amount(DELIV, flat("Not sent yet", k.WARNINK)), "warn") + k.banner("No signal", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": owe_sides(0) + k.empty("check", "No bill to record", "Nakawa Cement Depot"),
}, {"default": "1 tap · from the yard's count", "pressed": "a tap, not a slide: no money leaves", "disabled": "no price known for the goods", "sending": "", "success": "Undo 10 s", "error": "one bill per delivery", "offline": "sends itself, once", "empty": "nothing waits from the yard"})
three = lambda off="HS": grid(off, day.WAGES[-3:])
S3 = k.states({
    "default": three() + off_dock(k.white_btn("Save", "check"), True),
    "pressed": three() + off_dock(k.white_btn("Save", "check", "pressed"), True),
    "disabled": three("") + k.dock(k.white_btn("Tap who was off", "", "off"), inline=True),
    "sending": three() + off_dock(k.white_btn("Saving…", "", "busy"), True),
    "success": three() + k.toast("Hassan · off Sat 17"),
    "error": three() + k.banner("Not saved", "Hassan is still ticked", "bad", "alert") + k.dock(k.white_btn("Try again", "retry"), inline=True),
    "offline": three() + k.banner("Not sent yet", "Kept on this phone", "warn", "wifi", k.pill("Undo", "line", "undo")),
    "empty": k.empty("people", "Nobody is on wages yet", "Joseph sets each person's pay"),
}, {"default": "Full pay is already on", "pressed": "", "disabled": "today is already picked", "sending": "", "success": "Undo 10 s · pay stays " + n(HASSAN[2]), "error": "the pick is kept", "offline": "sends itself, once", "empty": "a new shop"})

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
    print(k.board("Bills", "Bills", "accounts.html · tab 3 of 4 · Sat 17 Oct · mirrors Agent Money", inner, h=int(sys.argv[1]) if len(sys.argv) > 1 else 3355, top=top))
