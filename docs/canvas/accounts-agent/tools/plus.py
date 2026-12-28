"""The Plus board: one sheet for money in, money out and moves. `python3 plus.py` writes ../Plus.dc.html."""
import kit as k, day, handoffs

n, mono, txt, row, col, ic = k.n, k.mono, k.txt, k.row, k.col, k.ic
# icons this board needs beside the kit's
k.I.update({"drop": '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z"/>', "dots": '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.500"/>',
            "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>', "tool": '<path d="M14.500 6.500a4 4 0 0 0-5.300 5.200L3.500 17.400l3.100 3.100 5.700-5.700a4 4 0 0 0 5.200-5.300l-2.600 2.600-2.500-.500-.500-2.500z"/>',
            "downarrow": '<path d="M12 5v14M6 13l6 6 6-6"/>'})
AICON = {"cash": "cash", "momo": "phone", "bank": "bank"}
IN = [("Customer", "people"), ("Loan", "coins"), ("Owner puts in", "user"), ("Asset sold", "box"), ("Other", "dots")]
OUT = [("Fuel", "fuel"), ("Transport", "truck"), ("Casual work", "tool"), ("Power", "bolt"), ("Water", "drop"), ("Airtime", "phone"), ("Asset", "box"), ("Owner takes out", "user"), ("Other", "dots")]
MOVE = [("Bank the cash", "cash", "bank"), ("Mobile to Bank", "phone", "bank"), ("Bank to Cash", "bank", "cash")]
assert (len(IN), len(OUT), len(MOVE)) == (5, 9, 3)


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
BANKED = line_of("16:40", "Cash to Bank", "bank")[2]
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
def kind(label, icon, on=False, span=1, h=54):
    """A kind of money: icon over its word. The Agent's aisle tile, small."""
    ics = f'<span style="display: flex; align-items: center; gap: 4px">{"".join(ic(i, 18, 2, "currentColor" if i != "arrow" else (k.ON if on else k.FAINT)) for i in icon)}</span>'
    st = f"background: {k.NAVY}; color: #fff; border: 1px solid {k.NAVY}; box-shadow: 0 4px 12px rgba(22,32,60,.28)" if on else f"background: #fff; color: {k.INK}; border: 1px solid {k.LINE}"
    return (f'<button type="button" aria-pressed="{"true" if on else "false"}" style="grid-column: span {span}; min-width: 0; height: {h}px; border-radius: 12px; padding: 0 1px; {st}; font-size: 12px; font-weight: 700; '
            f'letter-spacing: -.02em; line-height: 13px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px">{ics}<span>{label}</span></button>')


def group(label, icon, tone, tiles, cols, right=""):
    cap = row(f'<span style="color: {tone}; display: flex">{ic(icon, 16, 2.4)}</span>', txt(label, 15, 700), gap=6, extra="min-height: 20px; padding: 0 2px")
    if right: cap = row(cap, right, extra="justify-content: space-between")
    return col(cap, f'<div style="display: grid; grid-template-columns: repeat({cols}, 1fr); gap: 5px">{"".join(tiles)}</div>', gap=6)


def kinds(on):
    a = [kind(w, [i], on == ("in", w)) for w, i in IN]
    b = [kind(w, [i], on == ("out", w), 2 if w == "Owner takes out" else 1) for w, i in OUT]
    c = [kind(w, [x, "arrow", y], on == ("move", w)) for w, x, y in MOVE]
    return col(group("In", "in", k.GOOD, a, 5, k.round_btn("x", "white")), group("Out", "out", k.SOFT, b, 5), group("Move", "swap", "#3A3F9B", c, 3), gap=10)


def picker(name, sub, icon, tone, right=""):
    """The kind once it needs room: X + the Agent's 'who for' pill. A tap opens every kind again."""
    pill = (f'<button type="button" aria-label="{name}, change" style="flex: 1; min-width: 0; height: 56px; border: 1px solid {k.LINE}; border-radius: 16px; background: #fff; padding: 0 14px 0 8px; display: flex; align-items: center; gap: 10px; text-align: left; '
            f'color: {k.INK}; box-shadow: 0 2px 8px rgba(27,36,56,.06)">{k.tile(icon, tone)}{k.grow(txt(name, 16, 700), sub)}{ic("updown", 20, 2, k.SOFT)}</button>')
    return row(k.round_btn("x", "white"), pill, right, gap=10)


def accts(on, at, to=None, small=False):
    """The three accounts as one choice. The one picked shows was → now. small: in a state card, only the picked one shows its money."""
    out = ""
    for a, name in day.ACC.items():
        v = day.book(at, a); sel = a == on
        now = f'<span style="color: {k.FAINT}">{n(v)}</span>{ic("arrow", 12, 2.4, k.FAINT)}{n(to)}' if sel and to is not None else n(v)
        money = "" if small and not sel else f'<span style="{k.MF}; font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 4px; white-space: nowrap">{now}</span>'
        out += (f'<button type="button" aria-pressed="{"true" if sel else "false"}" style="flex: {"1 1 auto" if sel else "1 1 0" if small else "0 0 auto"}; height: 52px; border: 0; border-radius: 14px; padding: 0 {8 if sel else 2 if small else 6}px; background: {"#fff" if sel else "rgba(255,255,255,.08)"}; color: {k.NAVY if sel else k.ON}; '
                f'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px"><span style="display: flex; align-items: center; gap: {4 if small else 5}px; font-size: {12 if small and not sel else 13}px; font-weight: 700">{ic(AICON[a], 13 if small and not sel else 15)}{name}</span>'
                f'{money}</button>')
    return f'<div style="display: flex; gap: 5px">{out}</div>'


def total(name, sub, value, c="#fff"):
    return row(k.grow(txt(name, 16, 700, "#fff", "white-space: nowrap"), sub, gap=3), mono(value, 30, 600, c), extra="min-height: 44px; justify-content: space-between")


def note(t):
    return f'<span style="display: inline-flex; align-items: center; gap: 5px; font-size: 13px; font-weight: 600; color: {k.ON}">{ic("edit", 13)}{t}</span>'


def flow(a, b, c=k.ON, size=12):
    return f'<span style="{k.MF}; font-size: {size}px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{n(a)}{ic("arrow", 12, 2.4)}<span style="color: {k.MINT}">{n(b)}</span></span>'


def dock(*x, inline=False):
    return k.dock(*x, inline=inline).replace("gap: 12px; box-shadow", "gap: 10px; box-shadow")


def full(*x, gap=10):
    return f'<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: {gap}px">{"".join(x)}</div>'


# ---- 1 money out ---------------------------------------------------------------------------------------------
p1 = k.phone(full(kinds(("out", "Fuel"))),
             dock(total("Fuel", note("Ssali’s truck"), n(-FUEL)), accts("cash", FT, F1), k.keypad(44, True), k.slide(f"Slide · {n(FUEL)} out")))


# ---- 2 a customer pays ---------------------------------------------------------------------------------------
def bchip(d, v, age, on):
    old = age > 21
    c = "#fff" if on else k.INK; s = k.ON if on else (k.WARN if old else k.FAINT)
    return (f'<button type="button" aria-pressed="{"true" if on else "false"}" style="min-width: 0; height: 44px; border-radius: 12px; border: 1px solid {k.NAVY if on else k.LINE}; background: {k.NAVY if on else k.BG}; padding: 0 9px; display: flex; flex-direction: column; justify-content: center; gap: 1px; text-align: left">'
            f'{mono(n(v), 14, 600, c)}{txt(d, 12, 600, s, "white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%")}</button>')


def payer(w, pick=None):
    ini = "".join(x[0] for x in w.replace("& ", "").split()[:2]).upper()
    late = max(x[2] for x in BILLS[w])
    bs = [bchip("Opening" if x[0].startswith("Opening") else x[0], x[1], x[2], (w, x[0]) == pick) for x in BILLS[w]]
    if len(bs) == 1: bs.append("<span></span>")
    assert len(bs) == 2
    other = f'<button type="button" aria-label="{w}, another amount" style="height: 44px; border-radius: 12px; border: 1.5px dashed {k.DASH}; background: none; color: {k.SOFT}; display: flex; align-items: center; justify-content: center; padding: 0">{ic("edit", 17)}</button>'
    top = row(txt(w, 15, 700, k.INK, "flex: 1; min-width: 0; white-space: nowrap"), k.chip(f"{late} days", "warn") if late > 21 else mono(f"{late} days", 12, 500, k.FAINT), gap=6, extra="height: 22px")
    return row(k.tile(ini, "navy" if pick and pick[0] == w else "plain", 38), f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px">{top}<div style="display: grid; grid-template-columns: 1fr 1fr 44px; gap: 6px">{"".join(bs)}{other}</div></div>', gap=10, a="flex-start")


def idfield(v, tone="on"):
    b = {"on": "rgba(255,255,255,.22)", "bad": "#F0A8A0"}[tone]
    return f'<div style="height: 46px; box-sizing: border-box; border: 1px solid {b}; border-radius: 14px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between">{txt("Transaction ID", 13, 600, k.ON)}{mono(v, 14, 600, "#fff")}</div>'


PID = "14829035517"  # the same payment as on the Owed board
order = sorted(BILLS, key=lambda w: -day.owes(w, KT))
PICK = ("Kyaligonza & Sons", "Mon 14 Sep")
paydock = lambda inline=False, st="ready", lab=None, idt="on", a=True: dock(
    total("Kyaligonza & Sons", flow(KO0, KO1), n(KYA, True), k.MINT), accts("momo", KT, K1, inline) if a else "", idfield(PID, idt), k.slide(lab or f"Slide · {n(KYA)} in", st), inline=inline)
p2 = k.phone(full(picker("Customer", mono(f"{len(BILLS)} owe {n(day.owed(KT))}", 12, 500, k.FAINT), "people", "good", k.round_btn("search", "white", label="Find another customer")),
                  k.rows_card([payer(w, PICK) for w in order]).replace("padding: 10px 12px", "padding: 6px 10px")), paydock())


# ---- 3 bank the cash -----------------------------------------------------------------------------------------
def acard(a, v0, v1, top):
    m = max(v0, v1)
    up = v1 > v0
    parts = [(min(v0, v1) / top, k.NAVY), (abs(v1 - v0) / top, "#6FDCB0" if up else k.DASH)]
    return k.card(row(k.tile(AICON[a], "good" if up else "plain"), k.grow(txt(day.ACC[a], 15, 700), mono(n(v0), 13, 500, k.FAINT, "text-decoration: line-through")), mono(n(v1), 24, 600), gap=12),
                  k.bar(parts, 10), extra="display: flex; flex-direction: column; gap: 10px", pad="12px 14px")


arrow = (f'<div style="height: 0; display: flex; justify-content: center; align-items: center; position: relative; z-index: 1"><button type="button" aria-label="Turn round" style="height: 44px; padding: 0 16px; border-radius: 999px; border: 4px solid {k.BG}; box-sizing: content-box; background: {k.NAVY}; color: #fff; display: flex; align-items: center; gap: 8px">'
         f'{ic("downarrow", 18, 2.4)}{mono(n(BANKED), 16, 600, "#fff")}</button></div>')
SPLIT = [("cash", k.MINT), ("momo", "#8E9BB8"), ("bank", k.NAVY)]; HAND = day.book("16:40"); assert sum(day.book("16:40", a) for a, _ in SPLIT) == HAND
legend = "".join(col(f'<span style="display: inline-flex; align-items: center; gap: 5px"><span style="width: 8px; height: 8px; border-radius: 999px; background: {c}"></span>{txt(day.ACC[a], 12, 600, k.SOFT)}</span>', mono(n(day.book("16:40", a)), 13), gap=1) for a, c in SPLIT)
same = k.card(row(txt("In hand", 14, 700, k.INK, "flex: 1"), mono(n(HAND), 15, 600), k.chip("Same", "good", "check")), k.bar([(day.book("16:40", a) / HAND, c) for a, c in SPLIT]),
              f'<div style="display: flex; justify-content: space-between">{legend}</div>', extra="display: flex; flex-direction: column; gap: 8px", pad="8px 12px 10px")
p3 = k.phone(full(picker("Bank the cash", txt("Move", 12, 600, k.FAINT), "swap", "blue"), acard("cash", C0, C1, B1), arrow, acard("bank", B0, B1, B1), same, gap=14),
             dock(total("Cash to Bank", note("Slip photo").replace(k.I["edit"], k.I["camera"]), n(BANKED)), k.keypad(44, True), k.slide(f"Slide · {n(BANKED)} to Bank")))

# ---- 4 an asset bought ---------------------------------------------------------------------------------------
YEARS = 5
worth = [BARROW * (YEARS - i) / YEARS for i in range(YEARS + 1)]; assert worth[-1] == 0 and all(w == int(w) for w in worth)
yr = "".join(f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px">{mono(f"{int(w) // 1000}k" if w else "0", 12, 600, k.INK if not i else k.SOFT)}<span style="width: 100%; height: {max(3, round(80 * w / BARROW))}px; border-radius: 6px 6px 2px 2px; background: {k.NAVY if not i else "#C6CCDC"}"></span>{mono(2026 + i, 12, 500, k.FAINT)}</div>' for i, w in enumerate(worth))
p4 = k.phone(full(picker("Asset", txt("Out", 12, 600, k.FAINT), "box", "plain"), k.field("What", txt("Wheelbarrow", 17, 700), "on", k.round_btn("camera", label="Photo")),
                  k.card(row(txt("Lasts", 14, 700, k.INK, "flex: 1"), f'<div style="width: 216px">{k.seg([(f"{y} years", "") for y in (3, 5, 10)], f"{YEARS} years")}</div>'), f'<div style="display: flex; gap: 6px; height: 118px; margin-top: 12px">{yr}</div>', pad="10px 12px")),
             dock(total("Asset", note("Wheelbarrow").replace(ic("edit", 13), ""), n(-BARROW)), accts("cash", AT4, A1), k.keypad(44, True), k.slide(f"Slide · {n(BARROW)} out")))


# ---- the same sheet, two more kinds --------------------------------------------------------------------------
def mini(label, *x):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {k.SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border: 1px solid {k.LINE}; border-radius: 24px; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(x)}</div>')


loan = next(p for p in day.PAY if p[1] == "loan")
mloan = mini("4 · Loan opens", picker("Loan", txt("In", 12, 600, k.FAINT), "coins", "good"),
             k.card(k.line(k.tile("bank"), loan[0], "12 months · 20% a year", ic("edit", 18, 2, k.SOFT)), pad="8px 12px"), dock(total("Loan", "", "0", k.ON), k.slide("Type the amount", "off"), inline=True))
sold = lambda t, i, on: row(k.tile(i, "navy" if on else "plain", 38), txt(t, 15, 700, k.INK, "flex: 1"), ic("check", 20, 2.6, k.NAVY) if on else "", extra="min-height: 44px", gap=12)
msold = mini("4 · Asset sold opens", picker("Asset sold", txt("In", 12, 600, k.FAINT), "box", "good"),
             k.rows_card([sold("Ssali’s truck", "truck", False), sold("Wheelbarrow", "box", False)]).replace("padding: 10px 12px", "padding: 5px 12px"), dock(k.slide("Which one?", "off"), inline=True))

MUK = line_of("15:10", "Mukono Roofing", "bank")[2]
U0, U1, UT = was_now("15:10", "bank"); M0, M1 = day.owes("Mukono Roofing", UT), day.owes("Mukono Roofing", "15:10"); assert U0 + MUK == U1 and M0 - MUK == M1
mpart = mini("2 · Another amount · 15:10", dock(total("Mukono Roofing", flow(M0, M1), n(MUK, True), k.MINT), accts("bank", UT, U1, True), k.keypad(44, True), k.slide(f"Slide · {n(MUK)} in"), inline=True))


# ---- states --------------------------------------------------------------------------------------------------
def booked(tm, tile, name, sub, v, below=""):
    return k.card(k.line(tile, name, f"{tm} · {sub}", mono(n(v, True), 16, 600, k.GOOD if v > 0 else k.INK), below=below))


def eight(d, ok, err, off, off_lab, off_row, empty, notes):
    """d(slide state, slide label) draws the dock; the rest are the states that are more than a dock."""
    return k.states({"default": d("ready", None), "pressed": d("pressed", None), "disabled": off(off_lab), "sending": d("busy", "Sending"), "success": ok, "error": err,
                     "offline": held(off_row), "empty": empty}, notes)


def outdock(st, lab, a=True): return dock(total("Fuel", note("Ssali’s truck"), n(-FUEL)), accts("cash", FT, F1, True) if a else "", k.slide(lab or f"Slide · {n(FUEL)} out", st), inline=True)
def movedock(st, lab): return dock(total("Cash to Bank", flow(B0, B1), n(BANKED)), k.slide(lab or f"Slide · {n(BANKED)} to Bank", st), inline=True)


def failed(t, sub): return k.banner(t, sub, "bad", "alert", k.pill("Try again", "navy", "retry"))
def held(r): return k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + r


fuel = lambda b="": booked("10:10", k.tile("fuel"), "Fuel", "Cash", -FUEL, b)
kya = lambda b="": booked("15:40", k.tile("KS"), "Kyaligonza & Sons", "Mobile", KYA, b)
mv = lambda b="": booked("16:40", k.tile("swap", "blue"), "Cash to Bank", "Cash · Bank", BANKED, b).replace(n(BANKED, True), n(BANKED)).replace(f"color: {k.GOOD}; white-space", f"color: {k.INK}; white-space")
wait = k.chip("Not sent yet", "warn", "clock")

s1 = eight(outdock, k.toast(f"Fuel · {n(FUEL)}", False) + fuel(), failed("Not booked", f"No answer · {n(FUEL)} kept") + outdock("ready", None, False),
           lambda t: dock(total("Fuel", note("Ssali’s truck"), "0", k.ON), accts("cash", FT, None, True), k.slide(t, "off"), inline=True), "Type the amount", fuel(wait),
           k.empty("out", "Nothing out today", "Sat 17 Oct") + dock(total("Pick a kind", "", "0", k.ON), k.slide("Pick a kind", "off"), inline=True),
           {"default": "phones 1 and 4 · the same dock", "disabled": "how it opens · last kind, last note", "sending": "one key per slide · never booked twice", "success": "back where she was · line in the Cash book",
            "error": "nothing typed again", "offline": "sends itself, once", "empty": "first day · no last kind yet"})
s2 = eight(lambda st, lab: paydock(True, st, lab), k.toast(f"Paid · {n(KYA)}", False) + kya(k.told("Grace", "Paid")), failed("Already in", "Ggaba Stores, 08:55") + paydock(True, "off", "Check the ID", "bad", False),
           lambda t: dock(total("Customer", "", "0", k.ON), accts("cash", KT, None, True), k.slide(t, "off"), inline=True), "Who paid?", kya(wait), k.empty("people", "Nobody owes us", "", k.pill("Find", "line", "search")),
           {"default": "phone 2 · the bill carries its amount", "disabled": "before a bill is picked", "sending": "one key per slide", "success": f"{n(KO1)} left · Grace is told", "error": "one ID books once",
            "offline": "Grace is told when it sends", "empty": "Find takes a Deposit"})
s3 = eight(movedock, k.toast(f"Banked · {n(BANKED)}", False) + mv(), failed("Not booked", f"No answer · {n(BANKED)} kept") + movedock("ready", None),
           lambda t: dock(total("Cash to Bank", mono(f"Cash {n(C0)}", 12, 600, k.ON), "0", k.ON), k.slide(t, "off"), inline=True), "Type the amount", mv(wait), k.empty("bank", "Cash is banked", f"{n(C1)} in Cash"),
           {"default": "phone 3 · both accounts, one write", "disabled": "amount rubbed out", "sending": "both lines or neither", "success": "in hand stays the same", "error": "nothing typed again", "offline": "sends itself, once", "empty": "nothing to suggest"})


# ---- the board -----------------------------------------------------------------------------------------------
def t(job): a, b = handoffs.B(job); return f"{a} → {b}"
def block(title, s): return col(txt(title, 17, 700), s, gap=12)


pages = "".join([
    k.page(1, "Money out", "10:10", p1, f"Expense: taps {t('Expense')} · + · amount · slide"),
    k.page(2, "Customer", "15:40", p2, f"taps {t('Take payment, from the +')} · Mobile adds its ID"),
    k.page(3, "Bank the cash", "16:40", p3, f"taps {t('Move money')} · amount suggested"),
    k.page(4, "Asset", AT4, p4, f"bought {t('Asset bought')} · sold {t('Asset sold')} · not slid here"),
])
right = col(f'<div style="width: 360px; min-height: 780px; box-sizing: border-box; margin-top: 22px; background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>', mpart, mloan, msold, gap=26, extra="width: 360px; flex: none")
num, frm_, what = next((h[0], h[1], h[2]) for h in handoffs.H if h[0] == 12)
top = k.ids("Starts here", [(num, what)], "in") + k.ids("Goes out", [(num, "Paid · Grace " + ic("bell", 13))], "out")
JOBS = ["Expense", "Take payment, from the +", "Move money", "Other income", "Loan in", "Asset bought", "Asset sold"]
left = col(f'<div style="display: flex; gap: 40px">{pages}</div>', block("Money out · phones 1 and 4", s1), block("Customer pays · phone 2", s2), block("Bank the cash · phone 3", s3), gap=26)
inner = f'<div style="display: flex; gap: 40px; align-items: flex-start">{left}{right}</div>' + k.taps([(j, *handoffs.B(j)) for j in JOBS])
print(k.board("Plus", "The +", "accounts.html · the red + on every tab · one sheet, 17 kinds · Sat 17 Oct · mirrors Agent Find and Order", inner, h=3132, top=top))
