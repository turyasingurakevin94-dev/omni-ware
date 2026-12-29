"""The Plus board: one sheet for money in, money out and moves. `python3 plus.py` writes ../Plus.dc.html."""
import kit as k, day, handoffs
from owed import ring, tone, days_  # the age ring and its colours are the Owed board's

n, mono, txt, row, col, ic = k.n, k.mono, k.txt, k.row, k.col, k.ic
# icons this board needs beside the kit's
k.I.update({"drop": '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z"/>', "dots": '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.500"/>',
            "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>', "tool": '<path d="M14.500 6.500a4 4 0 0 0-5.300 5.200L3.500 17.400l3.100 3.100 5.700-5.700a4 4 0 0 0 5.200-5.300l-2.600 2.600-2.500-.500-.500-2.500z"/>',
            "up": '<path d="M6 15l6-6 6 6"/>', "downarrow": '<path d="M12 5v14M6 13l6 6 6-6"/>'})
AICON = {"cash": "cash", "momo": "phone", "bank": "bank"}
SHADE = {"cash": "#FFFFFF", "momo": "#8FA0CC", "bank": "#4F5F8E"}  # one colour per account, as on Today's hero bar
IN = [("Customer", "people"), ("Loan", "coins"), ("Asset sold", "box"), ("Other", "dots")]  # Owner puts in is inside Other
OUT = [("Fuel", "fuel"), ("Transport", "truck"), ("Casual", "tool")]  # the three used most, then More
MORE = [("Airtime", "phone"), ("Power, water", "bolt"), ("Asset", "box"), ("Owner", "user"), ("Other cost", "dots")]
MOVE = [("Bank the cash", "cash", "bank"), ("Mobile to Bank", "phone", "bank"), ("Bank to Cash", "bank", "cash")]
KINDS = len(IN + OUT + MORE + MOVE); assert (len(IN), len(OUT), len(MORE), len(MOVE)) == (4, 3, 5, 3)


# ---- figures -------------------------------------------------------------------------------------------------
def line_of(tm, who, acct):
    return next(x for x in day.LINES if x[0] == tm and x[3] == who and x[1] == acct)


def was_now(tm, acct):
    """An account just before and just after the line booked at tm."""
    h, m = map(int, tm.split(":")); before = f"{h:02d}:{m - 1:02d}"
    return day.book(before, acct), day.book(tm, acct), before


FUEL = -line_of("10:10", "Fuel", "cash")[2]
F0, F1, FT = was_now("10:10", "cash"); assert F0 - FUEL == F1
KYA = line_of("15:40", "Kyaligonza & Sons", "momo")[2]
K0, K1, KT = was_now("15:40", "momo"); assert K0 + KYA == K1
BANKED = line_of("16:40", "Bank the cash", "bank")[2]
C0, C1, CT = was_now("16:40", "cash"); B0, B1, _ = was_now("16:40", "bank")
assert C0 - BANKED == C1 and B0 + BANKED == B1 and day.book(CT) == day.book("16:40") and day.with_denis(CT) == 0
BARROW = 380_000 // 4  # Katwe's price for one wheelbarrow, day.PAY "4 wheelbarrows sold × 95,000"
assert any(p[0] == "Katwe Fabricators" and p[2] == 4 * BARROW and n(BARROW) in p[5] for p in day.PAY)
AT4 = "16:50"; A0 = day.book(AT4, "cash"); A1 = A0 - BARROW


def bills_at(at):
    """Open bills of each customer at 15:39: day.BILLS_OF less what the day changed. Adds up to day.owes."""
    b = {w: [list(x) for x in v] for w, v in day.BILLS_OF.items()}
    def off(w, d, v): next(x for x in b[w] if x[0] == d)[1] += v
    a = day.ASK; off(a["customer"], a["was"][0], a["amount"]); off(a["customer"], a["now"][0], -a["amount"])
    where = {"09:52": "Tue 22 Sep", "09:58": "Tue 6 Oct", "14:20": "#0545", "15:10": "Mon 5 Oct"}
    for t, w, v, _ in day.DEBT_MOVES:
        if t <= at: off(w, where[t], v)
    b = {w: [x for x in v if x[1]] for w, v in b.items()}
    assert all(sum(x[1] for x in v) == day.owes(w, at) for w, v in b.items())
    return b


BILLS = bills_at(KT)
assert sum(x[1] for v in BILLS.values() for x in v) == day.owed(KT)
KO0, KO1 = day.owes("Kyaligonza & Sons", KT), day.owes("Kyaligonza & Sons", "15:40"); assert KO0 - KYA == KO1


# ---- parts the kit lacks -------------------------------------------------------------------------------------
def kind(label, icon, tint, on=False, h=64):
    """A kind of money: its icon on the group's ground, its word under it. The Agent's aisle tile, small."""
    bg, fg = ("rgba(255,255,255,.14)", "#fff") if on else tint
    ics = f'<span style="height: 28px; min-width: 28px; box-sizing: border-box; padding: 0 {6 if len(icon) > 1 else 0}px; border-radius: 9px; background: {bg}; color: {fg}; display: flex; align-items: center; justify-content: center; gap: 4px">{"".join(ic(i, 16 if i != "arrow" else 12, 2) for i in icon)}</span>'
    tick = f'<span style="position: absolute; top: -6px; right: -6px; width: 20px; height: 20px; border-radius: 999px; background: {k.MINT}; color: {k.NAVY}; border: 2px solid {k.BG}; box-sizing: border-box; display: flex; align-items: center; justify-content: center">{ic("check", 11, 3.6)}</span>'
    st = f"background: {k.NAVY}; color: #fff; border: 1px solid {k.NAVY}; box-shadow: 0 6px 16px rgba(22,32,60,.34)" if on else f"background: #fff; color: {k.INK}; border: 1px solid {k.LINE}"
    return (f'<button type="button" aria-pressed="{"true" if on else "false"}" style="position: relative; min-width: 0; height: {h}px; border-radius: 14px; padding: 0; {st}; font-size: 13px; font-weight: {700 if on else 600}; '
            f'line-height: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; white-space: nowrap">{ics}<span data-word>{label}</span>{tick if on else ""}</button>')


def group(label, tiles, cols=4):
    return col(k.sec(label), "" if not tiles else f'<div style="display: grid; grid-template-columns: repeat({cols}, 1fr); gap: 8px">{"".join(tiles)}</div>', gap=6)


AMB, VIO, GRN = ("#FBF4EC", k.WARN), ("#F1F2FB", "#3A3F9B"), ("#F0F7F3", k.GOOD)
XB = f'<span style="position: absolute; right: 16px; top: 8px">{k.round_btn("x", "white")}</span>'


def kinds(on):
    a = [kind(w, [i], GRN, on == ("in", w)) for w, i in IN]
    b = [kind(w, [i], AMB, on == ("out", w)) for w, i in OUT] + [kind("More", ["down"], (k.TILE, k.SOFT))]
    c = [kind(w, [x, "arrow", y], VIO, on == ("move", w)) for w, x, y in MOVE]
    return XB + f'<div style="padding-top: 30px; display: flex; flex-direction: column; gap: 16px">{group("In", a)}{group("Out", b)}{group("Move", c, 3)}</div>'


def kinds_more(on):
    """More opened: every Out kind stands where In and Move stood. The dock does not move."""
    b = [kind(w, [i], AMB, on == w, 82) for w, i in OUT + MORE] + [kind("Less", ["up"], (k.TILE, k.SOFT), False, 82)]
    return XB + f'<div style="padding-top: 30px">{group("Out", b, 3)}</div>'


def picker(name, sub, icon, tone, right=""):
    """The kind once it needs room: X + the Agent's 'who for' pill. A tap opens every kind again."""
    pill = (f'<button type="button" aria-label="{name}, change" style="flex: 1; min-width: 0; height: 56px; border: 1px solid {k.LINE}; border-radius: 16px; background: #fff; padding: 0 14px 0 8px; display: flex; align-items: center; gap: 10px; text-align: left; '
            f'color: {k.INK}; box-shadow: 0 2px 8px rgba(27,36,56,.06)">{k.tile(icon, tone)}{k.grow(txt(name, 16, 700), sub)}{ic("updown", 20, 2, k.SOFT)}</button>')
    return row(k.round_btn("x", "white"), pill, right, gap=10)


def dot(a, s=9, paper=False):
    if paper: return f'<span style="width: {s}px; height: {s}px; flex: none; border-radius: 3px; background: {PAPER[a]}"></span>'
    return f'<span style="width: {s}px; height: {s}px; box-sizing: border-box; flex: none; border-radius: 3px; background: {SHADE[a]}; border: 1px solid {k.FAINT if a == "cash" else SHADE[a]}"></span>'


def acct(a, at, to=None):
    """The one account line in a dock: where the money leaves or lands, was → now. A tap on it opens the three."""
    v = day.book(at, a)
    m = f'{mono(n(v), 13, 600, k.ON)}{ic("arrow", 13, 2.4, k.ON)}{mono(n(to), 14, 600, "#fff")}' if to is not None else mono(n(v), 14, 600, "#fff")
    return (f'<button type="button" aria-label="{day.ACC[a]}, change account" style="width: 100%; height: 46px; border: 0; border-radius: 14px; background: rgba(255,255,255,.08); color: #fff; padding: 0 12px; display: flex; align-items: center; gap: 7px; white-space: nowrap">'
            f'{dot(a)}<span style="font-size: 14px; font-weight: 700; flex: 1; text-align: left">{day.ACC[a]}</span>{m}{ic("updown", 18, 2, k.ON)}</button>')


def acct_open(on, at):
    """The same line, opened: the three accounts."""
    def one(a):
        sel = a == on
        return (f'<button type="button" aria-pressed="{"true" if sel else "false"}" style="width: 100%; height: 46px; border: 0; border-radius: 14px; background: {"#fff" if sel else "rgba(255,255,255,.08)"}; color: {k.NAVY if sel else "#fff"}; padding: 0 12px; display: flex; align-items: center; gap: 7px">'
                f'{dot(a)}<span style="font-size: 14px; font-weight: 700; flex: 1; text-align: left">{day.ACC[a]}</span>{mono(n(day.book(at, a)), 14, 600, k.NAVY if sel else "#fff")}{ic("check", 18, 2.6) if sel else ""}</button>')
    return col(*(one(a) for a in day.ACC), gap=6)


def total(name, sub, value, c="#fff"):
    left = k.grow(txt(name, 16, 700, "#fff", "white-space: nowrap") if name else "", sub, gap=2)
    return row(left, mono(value, 30, 600, c), extra="min-height: 44px; justify-content: space-between")


def link(name, icon, sub=""):
    """A quiet 44px button in the dock: the kind and its note, or a photo."""
    t = txt(name, 16, 700, "#fff") if sub else txt(name, 14, 600, "#fff")
    u = f'<span style="font-size: 13px; font-weight: 600; color: {k.ON}; display: flex; align-items: center; gap: 5px">{ic(icon, 13)}{sub}</span>' if sub else ""
    return f'<button type="button" style="align-self: flex-start; height: 44px; border: 0; background: none; color: #fff; padding: 0; display: flex; {"flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px" if sub else "align-items: center; gap: 8px"}; white-space: nowrap">{"" if sub else ic(icon, 20)}{t}{u}</button>'


FUELNOTE = link("Fuel", "edit", "Ssali’s truck")


def flow(a, b, c=k.ON, size=12):
    return f'<span style="{k.MF}; font-size: {size}px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{n(a)}{ic("arrow", 12, 2.4)}<span style="color: {k.MINT}">{n(b)}</span></span>'


def dock(*x, inline=False):
    return k.dock(*x, inline=inline).replace("gap: 12px; box-shadow", "gap: 10px; box-shadow")


def full(*x, gap=10):
    return f'<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: {gap}px">{"".join(x)}</div>'


# ---- 1 money out ---------------------------------------------------------------------------------------------
DOCK1 = dock(total("", FUELNOTE, n(-FUEL)), acct("cash", FT, F1), k.keypad(44, True), k.slide(f"Pay {n(FUEL)}"))
p1 = k.phone(full(kinds(("out", "Fuel"))).replace("12px 16px 0", "0 16px 0"), DOCK1)


# ---- 2 a customer pays ---------------------------------------------------------------------------------------
def bchip(d, v, age, on):
    c, s = ("#fff", k.ON) if on else (k.INK, tone(age)[1])
    return (f'<button type="button" aria-pressed="{"true" if on else "false"}" style="min-width: 0; height: 52px; border-radius: 12px; border: 1px solid {k.NAVY if on else k.LINE}; background: {k.NAVY if on else k.BG}; padding: 0 12px; display: flex; flex-direction: column; justify-content: center; gap: 2px; text-align: left">'
            f'{mono(n(v), 15, 600, c)}{txt(d, 12, 600, s, "white-space: nowrap")}</button>')


def payer(w, pick=None):
    """One customer, one figure: a tap takes their oldest bill. The one picked opens to its bills and another amount."""
    late = max(x[2] for x in BILLS[w]); owes = day.owes(w, KT)
    top = row(ring(w, late), k.grow(txt(w.replace("&", "&amp;"), 15, 700, k.INK, "white-space: nowrap"), txt(days_(late), 12, 700, tone(late)[1])), mono(n(owes), 15, 600), gap=12, extra="min-height: 46px")
    if not pick or pick[0] != w: return top
    bs = "".join(bchip(x[0], x[1], x[2], x[0] == pick[1]) for x in BILLS[w]); assert len(BILLS[w]) == 2
    other = f'<button type="button" aria-label="{w}, another amount" style="height: 52px; border-radius: 12px; border: 1.5px dashed {k.DASH}; background: none; color: {k.SOFT}; display: flex; align-items: center; justify-content: center; padding: 0">{ic("edit", 18)}</button>'
    return col(top, f'<div style="display: grid; grid-template-columns: 1fr 1fr 52px; gap: 8px">{bs}{other}</div>', gap=8)


def idfield(v, tone="on"):
    b = {"on": "rgba(255,255,255,.22)", "bad": "#F0A8A0"}[tone]
    return f'<div style="height: 46px; box-sizing: border-box; border: 1px solid {b}; border-radius: 14px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between">{txt("Transaction ID", 13, 600, k.ON)}{mono(v, 14, 600, "#fff")}</div>'


PID = "14829035517"  # the same payment as on the Owed board
order = sorted(BILLS, key=lambda w: -max(x[2] for x in BILLS[w]))  # oldest first, the Owed board's rule
PICK = ("Kyaligonza & Sons", "Mon 14 Sep")
paydock = lambda inline=False, st="ready", lab=None, idt="on", a=True: dock(
    total("Kyaligonza & Sons", flow(KO0, KO1), n(KYA, True), k.MINT), acct("momo", KT, K1) if a else "", idfield(PID, idt), k.told("Grace", "Paid", True) if a else "", k.slide(lab or f"Take {n(KYA)}", st), inline=inline)
p2 = k.phone(full(picker("Customer", mono(f"{len(BILLS)} owe {n(day.owed(KT))}", 12, 500, k.FAINT), "people", "good", k.round_btn("search", "white", label="Find another customer")),
                  k.rows_card([payer(w, PICK) for w in order]).replace("padding: 10px 12px", "padding: 8px 12px")), paydock())


# ---- 3 bank the cash -----------------------------------------------------------------------------------------
PAPER = SHADE | {"cash": k.NAVY}  # white Cash can't be seen on a pale track: navy on all three of this phone's bars


def track(parts): return k.bar(parts, 12)


LANDED = f"repeating-linear-gradient(135deg, {SHADE['bank']} 0 3px, #C9D0E4 3px 7px)"


def acard(a, v0, v1, top):
    """An account before and after, both to one scale. What just landed is hatched; what left is empty track."""
    parts = [(min(v0, v1) / top, PAPER[a])] + ([((v1 - v0) / top, LANDED)] if v1 > v0 else [])
    return k.card(row(k.tile(AICON[a]), k.grow(txt(day.ACC[a], 15, 700), mono(n(v0), 13, 500, k.FAINT, "text-decoration: line-through")), mono(n(v1), 24, 600), gap=12),
                  track(parts), extra="display: flex; flex-direction: column; gap: 10px", pad="12px 14px")


arrow = (f'<div style="height: 0; display: flex; justify-content: center; align-items: center; position: relative; z-index: 1; margin: -9px 0"><span style="flex: none; height: 32px; padding: 0 14px; border-radius: 999px; box-shadow: 0 0 0 3px {k.BG}; background: {k.NAVY}; color: #fff; display: flex; align-items: center; gap: 7px">'
         f'{ic("downarrow", 16, 2.4)}{mono(n(BANKED), 15, 600, "#fff")}</span></div>')
HAND = day.book("16:40"); assert sum(day.book("16:40", a) for a in day.ACC) == HAND
legend = "".join(col(row(dot(a, paper=True), txt(w, 12, 600, k.SOFT), gap=5), mono(n(day.book("16:40", a)), 13), gap=1) for a, w in day.ACC.items())
hand = k.card(row(txt("In hand", 14, 700, k.INK, "flex: 1"), mono(n(HAND), 17, 600)), track([(day.book("16:40", a) / HAND, PAPER[a]) for a in day.ACC]),
              f'<div style="display: flex; justify-content: space-between">{legend}</div>', extra="display: flex; flex-direction: column; gap: 10px", pad="12px 14px")
p3 = k.phone(full(picker("Bank the cash", txt("Move", 12, 600, k.FAINT), "swap", "blue"), acard("cash", C0, C1, B1), arrow, acard("bank", B0, B1, B1), hand, gap=18),
             dock(total("", link("Slip photo", "camera"), n(BANKED)), k.keypad(44, True), k.slide("Bank the cash")))

# ---- 4 an asset bought ---------------------------------------------------------------------------------------
YEARS = 5; YEARLY = BARROW // YEARS; assert YEARLY * YEARS == BARROW
p4 = k.phone(full(picker("Asset", txt("Out", 12, 600, k.FAINT), "box", "warn"), k.field("What", txt("Wheelbarrow", 18, 700), "on", k.round_btn("camera", label="Photo")),
                  k.card(txt("Lasts", 15, 700), k.seg([(f"{y} years", "") for y in (3, 5, 10)], f"{YEARS} years"), row(mono(n(YEARLY), 18, 600), txt(f"a year, to {2026 + YEARS}", 14, 600, k.SOFT), gap=7, a="baseline"), extra="display: flex; flex-direction: column; gap: 16px", pad="18px 16px"), gap=20),
             dock(total("Cost", "", n(-BARROW)), acct("cash", AT4, A1), k.keypad(44, True), k.slide(f"Pay {n(BARROW)}")))


# ---- the same sheet, two more kinds --------------------------------------------------------------------------
def mini(label, *x):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {k.SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border: 1px solid {k.LINE}; border-radius: 24px; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(x)}</div>')


loan = next(p for p in day.PAY if p[1] == "loan")
mloan = mini("4 · Loan opens", k.card(k.line(k.tile("bank"), loan[0], "12 months · 20% a year", k.round_btn("edit", label="Change the loan")), pad="8px 12px"), dock(total("Loan", "", "0", k.ON), k.slide("Type the amount", "off"), inline=True))
sold = lambda t, i, on: row(k.tile(i, "navy" if on else "plain", 38), txt(t, 15, 700, k.INK, "flex: 1"), ic("check", 20, 2.6, k.NAVY) if on else "", extra="min-height: 44px", gap=12)
msold = mini("4 · Asset sold opens", k.rows_card([sold("Ssali’s truck", "truck", False), sold("Wheelbarrow", "box", False)]).replace("padding: 10px 12px", "padding: 5px 12px"))

MUK = line_of("15:10", "Mukono Roofing", "bank")[2]
U0, U1, UT = was_now("15:10", "bank"); M0, M1 = day.owes("Mukono Roofing", UT), day.owes("Mukono Roofing", "15:10"); assert U0 + MUK == U1 and M0 - MUK == M1
mpart = mini("2 · Another amount · 15:10", dock(total("Mukono Roofing", flow(M0, M1), n(MUK, True), k.MINT), acct("bank", UT, U1), k.keypad(44, True), k.told("Grace", "Paid", True), k.slide(f"Take {n(MUK)}"), inline=True))

def offered(name, last): return k.grow(txt(name, 16, 700, "#fff"), row(row(ic("edit", 13), txt("Note", 13, 600, k.ON), gap=5, extra=f"color: {k.ON}"), f'<span style="padding: 0 9px; border: 1px dashed rgba(255,255,255,.4); border-radius: 999px; font-size: 13px; font-weight: 600; line-height: 20px; color: {k.ON}">{last}</span>', gap=12), gap=2)


# ACC-008 to 011, 28 Dec 2026
mfold = mini("1 · Last time was behind More", f'<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px">{"".join([kind(w, [i], AMB) for w, i in OUT[:2]] + [kind("Airtime", ["phone"], AMB, True), kind("More", ["down"], (k.TILE, k.SOFT))])}</div>',
             dock(row(offered("Airtime", "MTN for the yard"), mono("0", 30, 600, k.ON), extra="min-height: 44px"), k.slide("Type the amount", "off"), inline=True)) + mono("More stays · a tap takes the last note", 12, 500, k.SOFT)
mshut = mini("Any slide that books money · the day is closed", dock(row(f'<div style="flex: 1; min-width: 0">{k.slide("Closed", "off")}</div>', f'<button type="button" style="flex: none; height: 56px; padding: 0 18px; border: 0; border-radius: 999px; background: #fff; color: {k.NAVY}; font-size: 15px; font-weight: 700">Open again</button>', gap=8), inline=True))
mopen = mini("1 · ⇕ opens the accounts", dock(acct_open("cash", FT), inline=True))
mmore = col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {k.SOFT}">1 · More opened · same height</div>',
            f'<div style="height: 442px; overflow: hidden; border-bottom: 1.5px dashed {k.DASH}">{k.phone(full(kinds_more("Fuel")).replace("12px 16px 0", "0 16px 0"), DOCK1)}</div>')  # cut under the dock's first row; the rest is phone 1
mother = mini("1 · In · Other opens", dock(total("Other", row(ic("edit", 13), txt("Note", 13, 600, k.ON), gap=5, extra=f"color: {k.ON}"), "0", k.ON), k.seg([("Other", "dots"), ("Owner puts in", "user")], "Other", True), acct("bank", FT), k.slide("Type the amount", "off"), inline=True))


# ---- states --------------------------------------------------------------------------------------------------
def booked(tm, tile, name, sub, v, below=""):
    return k.card(k.line(tile, name, f"{tm} · {sub}", mono(n(v, True), 16, 600, k.GOOD if v > 0 else k.INK), below=below))


def eight(d, ok, err, off, off_lab, off_row, empty, notes):
    """d(slide state, slide label) draws the dock; the rest are the states that are more than a dock."""
    return k.states({"default": d("ready", None), "pressed": d("pressed", None), "disabled": off(off_lab), "sending": d("busy", "Sending"), "success": ok, "error": err,
                     "offline": held(off_row), "empty": empty}, notes)


def outdock(st, lab, a=True): return dock(total("", FUELNOTE, n(-FUEL)), acct("cash", FT, F1) if a else "", k.slide(lab or f"Pay {n(FUEL)}", st), inline=True)
def movedock(st, lab): return dock(total("Bank the cash", flow(B0, B1), n(BANKED)), k.slide(lab or "Bank the cash", st), inline=True)


def failed(t, sub): return k.banner(t, sub, "bad", "alert")  # the slide below is the retry
def held(r): return k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + r


fuel = lambda b="": booked("10:10", k.tile("fuel"), "Fuel", "Cash", -FUEL, b)
kya = lambda b="": booked("15:40", k.tile("KS"), "Kyaligonza & Sons", "Mobile", KYA, b)
mv = lambda b="": booked("16:40", k.tile("swap", "blue"), "Bank the cash", "Cash · Bank", BANKED, b).replace(n(BANKED, True), n(BANKED)).replace(f"color: {k.GOOD}; white-space", f"color: {k.INK}; white-space")
wait = k.chip("Not sent yet", "warn", "clock")

s1 = eight(outdock, k.toast(f"Fuel · {n(FUEL)}", False) + fuel(), failed("Not booked", f"No answer · {n(FUEL)} kept") + outdock("ready", None, False),
           lambda t: dock(total("", FUELNOTE, "0", k.ON), acct("cash", FT), k.slide(t, "off"), inline=True), "Type the amount", fuel(wait),
           k.empty("out", "Nothing out today", "Sat 17 Oct") + dock(total("Pick a kind", "", "0", k.ON), k.slide("Pick a kind", "off"), inline=True),
           {"default": "phones 1 and 4 · the same dock", "disabled": "how it opens · last kind, last note", "sending": "one key per slide · never booked twice", "success": "back where she was · line in the Cash book",
            "error": "nothing typed again", "offline": "sends itself, once", "empty": "first day · no last kind yet"})
s2 = eight(lambda st, lab: paydock(True, st, lab), k.toast(f"Paid · {n(KYA)}", False) + kya(k.told("Grace", "Paid", done=True)), failed("Already in", "Ggaba Stores, 08:55") + paydock(True, "off", "Another transaction ID", "bad", False),
           lambda t: dock(total("Customer", "", "0", k.ON), acct("cash", KT), k.slide(t, "off"), inline=True), "Who paid?", kya(wait), k.empty("people", "Nobody owes us", "", k.pill("Find", "line", "search")),
           {"default": "phone 2 · the bill carries its amount", "disabled": "before a bill is picked", "sending": "one key per slide", "success": f"{n(KO1)} left · Grace is told", "error": "one ID books once",
            "offline": "Grace is told when it sends", "empty": "Find takes a Deposit"})
s3 = eight(movedock, k.toast(f"Bank the cash · {n(BANKED)}", False) + mv(), failed("Not booked", f"No answer · {n(BANKED)} kept") + movedock("ready", None),
           lambda t: dock(total("Bank the cash", mono(f"Cash {n(C0)}", 12, 600, k.ON), "0", k.ON), k.slide(t, "off"), inline=True), "Type the amount", mv(wait), k.empty("bank", "Cash is banked", f"{n(C1)} in Cash"),
           {"default": "phone 3 · both accounts, one write", "disabled": "amount rubbed out", "sending": "both lines or neither", "success": "in hand stays the same", "error": "nothing typed again", "offline": "sends itself, once", "empty": "nothing to suggest"})


# ---- the board -----------------------------------------------------------------------------------------------
def t(job): a, b = handoffs.B(job); return f"{a} → {b}"
def block(title, s): return col(txt(title, 17, 700), s, gap=12)


pages = "".join([
    k.page(1, "Money out", "10:10", p1, f"Expense: taps {t('Expense')} · + · amount · slide"),
    k.page(2, "Customer", "15:40", p2, f"taps {t('Take payment, from the +')} · other bill +1 · Mobile’s ID +1"),
    k.page(3, "Bank the cash", "16:40", p3, f"taps {t('Move money')} · amount suggested"),
    k.page(4, "Asset", AT4, p4, f"bought {t('Asset bought')} · sold {t('Asset sold')} · not slid here"),
])
right = col(f'<div style="width: 360px; min-height: 780px; box-sizing: border-box; margin-top: 22px; background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>', mmore, mfold, mshut, mopen, mother, mpart, mloan, msold, gap=24, extra="width: 360px; flex: none")
num, frm_, what = next((h[0], h[1], h[2]) for h in handoffs.H if h[0] == 12)
top = k.ids("Starts here", [(num, what)], "in") + k.ids("Goes out", [(num, "Paid · Grace " + ic("bell", 13))], "out")
JOBS = ["Expense", "Take payment, from the +", "Move money", "Other income", "Loan in", "Asset bought", "Asset sold"]
left = col(f'<div style="display: flex; gap: 40px">{pages}</div>', block("Money out · phones 1 and 4", s1), block("Customer pays · phone 2", s2), block("Bank the cash · phone 3", s3), gap=26)
inner = f'<div style="display: flex; gap: 40px; align-items: flex-start">{left}{right}</div>' + k.taps([(j, *handoffs.B(j)) for j in JOBS])
print(k.board("Plus", "The +", f"accounts.html · the red + on every tab · one sheet, {KINDS} kinds · Sat 17 Oct · mirrors Agent Find and Order", inner, h=3660, top=top))
