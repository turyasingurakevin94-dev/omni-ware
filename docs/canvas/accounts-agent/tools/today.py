"""Today: what needs Esther, what is in hand. Run: python3 today.py"""
import kit as k, day, handoffs
from kit import n, mono, txt, row, col, grow, tile, pill, card, ic
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, MINT, AMBER, MF

ICON = {"cash": "cash", "momo": "phone", "bank": "bank"}
T1, T2, T3, T3B, T4 = "09:40", "14:42", "14:45", "14:46", "16:45"
short = lambda name: name.split()[0]


# ── parts only this board has ────────────────────────────────────────────────
def accounts(at):
    """In hand, split: one bar, then a tile each. Shop cash with Denis is a place, dashed, never 'Cash'."""
    d = day.with_denis(at)
    v = {a: day.drawer(at) if a == "cash" else day.book(at, a) for a in day.ACC}
    tot = day.book(at)
    assert sum(v.values()) + d == tot
    shade = {"cash": "#FFFFFF", "momo": "#8FA0CC", "bank": "#4F5F8E"}
    bar = k.bar([(v["cash"] / tot, shade["cash"])] + ([(d / tot, AMBER)] if d else []) + [(v[a] / tot, shade[a]) for a in ("momo", "bank")], 8, "rgba(255,255,255,.12)")
    def t(a):
        return (f'<div style="flex: 1; min-width: 0; box-sizing: border-box; height: 54px; border-radius: 12px; background: rgba(255,255,255,.08); padding: 8px 10px; display: flex; flex-direction: column; justify-content: space-between">'
                f'<span style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {ON}"><span style="width: 8px; height: 8px; border-radius: 3px; background: {shade[a]}"></span>{day.ACC[a]}</span>{mono(n(v[a]), 15, 600, "#fff")}</div>')
    w = ""
    if d:
        w = (f'<div style="box-sizing: border-box; height: 48px; border-radius: 12px; border: 1.5px dashed {AMBER}; padding: 0 10px; display: flex; align-items: center; gap: 10px">{k.av("DO", 28)}'
             f'{txt("With Denis", 14, 700, "#fff", "flex: 1")}{mono("11:45", 12, 500, ON)}{mono(n(d), 16, 600, AMBER)}</div>')
    return col(bar, row(*[t(a) for a in day.ACC], gap=6), w, gap=8)


def today_hero(greet, at):
    i, o = day.money_in(at), day.money_out(at)
    move = mono(f"{n(i, True)} in", 13, 600, MINT) + (mono(f"{n(-o)} out", 13, 600, ON) if o else "")
    return k.hero(k.hello(greet, "Sat 17 Oct"), col(row(k.over("In hand"), row(move, gap=10), extra="justify-content: space-between"), k.big(n(day.book(at)), 36), gap=2), accounts(at))


def ask(lead, title, sub, right="", *foot, sub_c=FAINT):
    """A Needs-you row whose evidence and answers sit full width under it."""
    return card(col(k.line(lead, title, sub, right, sub_c), *foot, gap=8), pad="10px 12px")


def ends(a, b): return row(a, b, extra="justify-content: space-between; min-height: 24px")


def was_now(was, now, wsub="", nsub=""):
    """The bill it is on, struck, to the bill it belongs to."""
    def b(t, s, on):
        c = f"background: {GOODBG}; color: {GOOD}" if on else f"background: {TILE}; color: {SOFT}"
        return f'<span style="flex: 1; min-width: 0; height: 32px; border-radius: 10px; {c}; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px; font-weight: 700; white-space: nowrap; {"" if on else "text-decoration: line-through"}">{ic("check", 15, 2.4) if on else ""}{t}</span>'
    return row(b(was, wsub, False), ic("chev", 16, 2.4, FAINT), b(now, nsub, True), gap=6)


def pick(label, amt, on):
    b = f"2px solid {NAVY}" if on else f"1px solid {LINE}"
    return (f'<button type="button" aria-pressed="{str(on).lower()}" style="flex: 1; min-width: 0; height: 48px; box-sizing: border-box; border: {b}; border-radius: 12px; background: #fff; color: {INK}; padding: 0 10px; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 1px">'
            f'{txt(label, 12, 700, INK if on else SOFT)}{mono(n(amt), 13, 600, INK if on else SOFT)}</button>')


def then_now(icon, label, a, b, tone=INK):
    """An account before → after."""
    return (f'<div style="flex: 1; min-width: 0; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 14px; padding: 8px 10px; display: flex; flex-direction: column; gap: 3px">'
            f'<span style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {SOFT}">{icon}{label}</span><span style="display: flex; align-items: baseline; gap: 6px">{mono(n(a), 13, 500, FAINT)}{mono("→", 13, 600, FAINT)}</span>{mono(n(b), 18, 600, tone)}</div>')


def money_steps(at):
    """Opened + in − out = in hand, as one stepped bar chart."""
    o, i, u, h = sum(day.OPEN.values()), day.money_in(at), day.money_out(at), day.book(at)
    assert o + i - u == h
    top = o + i
    def r(lbl, start, size, c, fig, fc=INK, w=600):
        return row(txt(lbl, 13, w, INK if w == 700 else SOFT, "width: 56px; flex: none"),
                   f'<span style="flex: 1; height: 12px; position: relative; border-radius: 4px; background: {TILE}"><span style="position: absolute; left: {start / top * 100:.2f}%; width: {size / top * 100:.2f}%; top: 0; bottom: 0; border-radius: 4px; background: {c}"></span></span>',
                   mono(fig, 14, 600, fc, "width: 92px; text-align: right; flex: none"), gap=8, extra="height: 24px")
    return card(col(r("Opened", 0, o, DASH, n(o)), r("In", o, i, GOOD, n(i, True), GOOD), r("Out", h, u, WARN, n(-u), WARN), r("In hand", 0, h, NAVY, n(h), INK, 700), gap=4), pad="10px 12px")


# ── the day's facts, read once ───────────────────────────────────────────────
LUB = next(x for x in day.LINES if x[3] == "Lubowa Builders")
LUB_BILL, LUB_OTHER = day.BILLS_OF["Lubowa Builders"]
assert LUB[2] == LUB_BILL[1]
A = day.ASK
BACK, GAVE, PAID = day.TRIP["back"], day.TRIP["asked"], day.TRIP["paid"]
REFUND = -next(x for x in day.LINES if x[4] == "refund")[2]
DUE1, DUE2 = day.to_pay(T1, -99, 0), day.to_pay(T2, -99, 0)
DUE_ROWS = [p for p in day.PAY if p[4] <= 0]
assert sum(p[2] for p in DUE_ROWS) == DUE1 and DUE2 == 84_000
SENDS = day.SEND
line_at = lambda t, who: next(x for x in day.LINES if x[0] == t and x[3].startswith(who))


# ── rows ─────────────────────────────────────────────────────────────────────
def lubowa(action=None, sub=None, foot=None, sub_c=FAINT, lead=None):
    return ask(lead or tile("LB", "blue"), LUB[3], sub or f"{n(LUB[2])} → {LUB_BILL[0]}", pill("Matches") if action is None else action,
               ends(row(k.frm("BO"), k.chip("No bill", "warn"), gap=6), k.told("Brian", "Corrected")) if foot is None else foot, sub_c=sub_c)


def ggaba():
    return ask(tile("GS", "blue"), A["customer"], f'{day.ACC["momo"]} · 08:55', mono(n(A["amount"]), 18), was_now(A["was"][0], A["now"][0]),
               row(k.frm("FN"), '<span style="flex: 1"></span>', pill("Leave it", "line"), pill("Correct"), gap=6))


def to_send():
    """One queue: the next to go is on the row, the rest wait as faces."""
    a = SENDS[0]
    ini = "".join(f'<span style="margin-left: {-6 if i else 6}px; border-radius: 999px; border: 2px solid #fff; width: 22px; height: 22px; background: {TILE}; font-size: 9px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center">{t}</span>' for i, t in enumerate(("KS", "GS")))
    assert [s[2][0] for s in SENDS[1:]] == ["K", "G"]
    return card(k.line(tile("send", "warn"), f'<span style="display: flex; align-items: center; height: 24px">To send&nbsp;{mono(len(SENDS), 16, 600, WARN)}{ini}</span>', f"{short(a[2])} · {a[0]} {n(a[3])}", pill("Send")), pad="10px 12px")


def denis_row():
    return ask(k.av("DO", 40), "Denis is back", f"{n(GAVE)} − {n(PAID)}", mono(n(BACK), 18, 600, GOOD),
               k.bar([(PAID / GAVE, DASH), (BACK / GAVE, GOOD)], 8),
               row(mono(f"{len(day.TRIP['stops'])} stops", 12, 500, SOFT), '<span style="flex: 1"></span>', k.told("Denis", "Counted"), pill("Count"), gap=10))


def refund_row():
    return ask(tile("back2", "warn"), "Refund · Kato", "#0545 voided", mono(n(REFUND), 18, 600, WARN),
               row(k.frm("RN"), '<span style="flex: 1"></span>', pill("Give refund"), gap=10))


# ── 1 · morning ──────────────────────────────────────────────────────────────
p1 = k.phone(today_hero("Good morning, Esther", T1),
             k.body(k.sec("Needs you", str(2 + len(SENDS)), dot=True), lubowa(), ggaba(), to_send(), k.fold("To pay today", n(DUE1), WARN), gap=8, pad="10px 16px 0"), k.tabbar("Today"))

# ── 2 · afternoon ────────────────────────────────────────────────────────────
p2 = k.phone(today_hero("Good afternoon, Esther", T2),
             k.body(k.sec("Needs you", "2", dot=True), denis_row(), refund_row(), k.fold("To pay today", n(DUE2), WARN), gap=8, pad="12px 16px 0"), k.tabbar("Today"))

# ── 3 · the count ────────────────────────────────────────────────────────────
SH = [NAVY, "#5A6A9C", "#A9B4D2"]
drawer0, drawer1 = day.drawer(T3), day.drawer(T3B)
assert drawer1 - drawer0 == BACK and day.with_denis(T3) == GAVE and day.with_denis(T3B) == 0


def trip_card():
    st = "".join(f'<div style="display: flex; align-items: center; gap: 10px; min-height: 44px; border-top: 1px solid {LINE}"><span style="width: 10px; height: 10px; border-radius: 3px; background: {SH[i]}; flex: none"></span>{grow(txt(w, 14, 700), mono(o.replace(" ", " · "), 12, 500, FAINT), gap=0)}{mono(n(-v), 15)}</div>' for i, (w, v, o) in enumerate(day.TRIP["stops"]))
    assert GAVE - sum(s[1] for s in day.TRIP["stops"]) == BACK
    return card(col(row(grow(txt("Gave", 15, 700), mono("Sat 17 Oct · 11:45", 12, 500, FAINT), gap=0), mono(n(GAVE), 18)),
                    k.bar([(s[1] / GAVE, SH[i]) for i, s in enumerate(day.TRIP["stops"])] + [(BACK / GAVE, GOOD)], 12), gap=8), st,
                f'<div style="border-top: 1.5px solid {INK}; padding-top: 10px; display: flex; align-items: center; gap: 10px"><span style="width: 10px; height: 10px; border-radius: 3px; background: {GOOD}; flex: none"></span>{txt("Cash back", 15, 700, INK, "flex: 1")}{mono(n(BACK), 22, 600, GOOD)}</div>', pad="12px 14px")


def count_field(v, tag, tone, hot=False):
    c = {"good": MINT, "warn": AMBER, "off": ON}[tone]
    b = f"2px solid {AMBER}" if hot else "1px solid rgba(255,255,255,.3)"
    return (f'<button type="button" aria-label="Counted, tap to type" style="width: 100%; box-sizing: border-box; min-height: 60px; border-radius: 16px; border: {b}; background: rgba(255,255,255,.06); color: #fff; padding: 6px 14px; display: flex; align-items: center; gap: 10px; text-align: left">'
            f'<span style="flex: 1; display: flex; flex-direction: column; gap: 0">{txt("Counted", 12, 600, ON)}{mono(v, 24, 600, "#fff" if v != "0" else ON)}</span><span style="display: inline-flex; align-items: center; gap: 5px; color: {c}; font-size: 14px; font-weight: 700">{ic({"good": "check", "warn": "alert", "off": "edit"}[tone], 17, 2.4)}{tag}</span></button>')


def count_dock(v, tag, tone, slide, who="", inline=True, hot=False, *more):
    return k.dock(count_field(v, tag, tone, hot), *more, who, slide, inline=inline)


agrees = count_dock(n(BACK), "Agrees", "good", k.slide(f"{n(BACK)} counted"), k.told("Denis", "Counted · agrees", True), False)
p3 = k.phone(k.sheet(k.strip("Denis is back", "Trip · handed in 14:40", k.av("DO", 44)), trip_card(),
                     row(then_now(ic("cash", 15), "Cash", drawer0, drawer1, GOOD), then_now(k.av("DO", 16), "With Denis", GAVE, 0), gap=8), gap=12), agrees)

# ── 4 · nothing waits ────────────────────────────────────────────────────────
K = line_at("15:40", "Kyaligonza"); KOWES = day.owes("Kyaligonza & Sons", T4)
DONE = [  # newest first: time, title, amount, who hears it
    ("16:40", "Banked", 800_000, None), ("16:25", "Bonus paid", -line_at("16:25", "Peter")[2], ("Peter", "PS")), ("16:20", "Paid · #0560", line_at("16:20", "Peter")[2], ("Peter", "PS")),
    ("15:40", "Kyaligonza paid", K[2], ("Grace", "GA")), ("15:10", "Mukono paid", line_at("15:10", "Mukono")[2], ("Grace", "GA")), ("15:05", "Refund given", REFUND, ("Grace, Ruth", "GA")),
    ("14:46", "Counted · agrees", BACK, ("Denis", "DO")), ("12:10", "Bill recorded", 680_000, ("Denis", "DO")), ("11:45", "Gave", GAVE, ("Denis", "DO")), ("10:20", "Paid 2 bills", day.LINES[6][2] + day.LINES[7][2], None),
    ("10:10", "Fuel", 40_000, None), ("09:52", "Corrected", LUB[2], ("Brian", "BO")), ("", "Corrected", A["amount"], ("Faith", "FN")), *[("", f"{s[0]} sent", s[3], ("Grace", "GA") if s[0] == "Bill" else None) for s in SENDS]]
assert day.to_pay(T4, -99, 0) == 0 and day.with_denis(T4) == 0


def done_row(i):
    t, w, v, p = DONE[i]
    who = f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: {SOFT}">{ic("bell", 13)}{p[0]}</span>' if p else ""
    return row(mono(t, 12, 500, FAINT, "width: 38px; flex: none"), txt(w, 14, 700, INK, "white-space: nowrap"), who, '<span style="flex: 1"></span>', mono(n(v), 14), gap=8, extra="min-height: 30px")


SHOWN = [1, 2, 3, 5, 6]
clear = card(row(f'<span style="width: 44px; height: 44px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 24, 2.6)}</span>', txt("Nothing waits", 17, 700, GOOD, "flex: 1"), mono(f"{n(day.to_pay(T4, -99, 0))} to pay today", 13, 600, GOOD), gap=12), pad="10px 14px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
p4 = k.phone(today_hero("Good afternoon, Esther", T4),
             k.body(clear, money_steps(T4), k.sec("Done today", f"{len(DONE)}", link=True), card(*[done_row(i) for i in SHOWN], pad="6px 12px"), gap=10, pad="12px 16px 0"), k.tabbar("Today"))

# ── beside the phones: where the pills lead ──────────────────────────────────
r0, r1 = day.drawer("15:04"), day.drawer("15:05")
assert r0 - r1 == REFUND


def refund_dock(sl, on="Cash", tail=None):
    return k.dock(row(grow(txt("Refund", 12, 600, ON), txt("Kato · #0545", 14, 700, "#fff")), mono(n(REFUND), 22, 600, "#fff")), k.seg([("Cash", "cash"), ("Mobile", "phone"), ("Bank", "bank")], on, True),
                  row(k.told("Grace, Ruth", "Refund given", True)) if tail is None else tail, sl, inline=True)


def piece(label, note, *inner):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


SHORT, OVER = 5_000, 20_000
side = col('<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid ' + LINE + '; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("2 · Give refund · 15:05", "Give refund 1 + slide · Cash is picked", k.strip("Kato Construction", "#0545 voided", tile("KC", "warn", 44)),
                 row(then_now(ic("cash", 15), "Cash", r0, r1), gap=8), refund_dock(k.slide("Give refund"))),
           piece("3 · Differs · type it", "the gap is booked by the same slide", count_dock(n(BACK - SHORT), f"{n(SHORT)} short", "warn", k.slide(f"{n(BACK - SHORT)} counted"), k.told("Denis, Ruth", f"{n(SHORT)} short", True), True, True, k.keypad(44, True))),
           piece("3 · Another trip · paid over", f"{handoffs.B('Pay Denis what he paid over')[0]} → {handoffs.B('Pay Denis what he paid over')[1]} · the same slide pays him",
                 card(row(grow(txt("Gave", 12, 600, SOFT), mono(n(500_000), 15)), grow(txt("Paid", 12, 600, SOFT), mono(n(500_000 + OVER), 15)), grow(txt("Paid over", 12, 600, SOFT), mono(n(OVER), 15, 600, WARN)))),
                 k.dock(row(k.av("DO", 36), grow(txt("Paid over", 12, 600, ON), k.told("Denis", f"Paid back {n(OVER)}", True)), mono(n(OVER), 22, 600, AMBER)), k.slide(f"Pay Denis {n(OVER)}"), inline=True)), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


def pressed(t):  # the knob is over the words: only the button's name keeps them
    return k.slide(t, "pressed").replace(f">{t}</span>", "></span>")


keep = k.chip("Not sent yet", "warn", "clock")
s1 = k.states({
    "default": lubowa(), "pressed": lubowa(pill("Matches", "pressed")),
    "disabled": lubowa(pill("Matches", "off"), f"{n(LUB[2])} · which bill?", row(pick(LUB_BILL[0], LUB_BILL[1], False), pick(LUB_OTHER[0], LUB_OTHER[1], False))),
    "sending": lubowa(pill("", "busy", "spin", label="Sending"), foot=ends(k.frm("BO"), txt("Sending…", 12, 700, SOFT))),
    "success": k.toast(f"Corrected · {n(LUB[2])}<br>{k.told('Brian', 'Corrected', True)}") + ggaba(),
    "error": lubowa(pill("Try again"), "Did not save", k.banner("Nothing changed", "", "bad", "alert"), BAD, tile("LB", "bad")),
    "offline": lubowa(pill("Undo", "line", "undo"), foot=ends(k.frm("BO"), keep), lead=tile("wifi", "warn")),
    "empty": clear}, {"default": "3 → 1", "pressed": "pill darkens", "disabled": "two bills fit · pick one first", "sending": "the row holds its place", "success": "10 s to undo · the next row moves up", "error": "the row stays", "offline": "sends itself when signal is back", "empty": "phone 4"})
s2 = k.states({
    "default": refund_dock(k.slide("Give refund")), "pressed": refund_dock(pressed("Give refund")),
    "disabled": refund_dock(k.slide("Cash or Mobile?", "off"), "", tail=""), "sending": refund_dock(k.slide("Sending…", "busy"), tail=""),
    "success": card(row(tile("check", "good", 44), grow(txt("Refund given", 17, 700, GOOD), mono(f"{n(REFUND)} cash · 15:05", 12, 500, SOFT))), pad="14px") + row(then_now(ic("cash", 15), "Cash", r0, r1)) + row(k.told("Grace, Ruth", "Refund given")),
    "error": k.banner("Not given. Cash did not change", "", "bad", "alert") + refund_dock(k.slide("Try again", "ready", "retry"), tail=""),
    "offline": k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + ask(tile("back2", "warn"), "Refund · Kato", "#0545 voided", mono(n(REFUND), 18, 600, WARN), row(keep)),
    "empty": k.empty("back2", "No refund waits")}, {"default": "Cash is picked", "disabled": "no account picked", "success": "books it when the cash leaves", "error": "nothing booked", "offline": "one key: it can't be paid twice"})
cnt = lambda sl, who=None: count_dock(n(BACK), "Agrees", "good", sl, k.told("Denis", "Counted · agrees", True) if who is None else who)
s3 = k.states({
    "default": cnt(k.slide(f"{n(BACK)} counted")), "pressed": cnt(pressed(f"{n(BACK)} counted")),
    "disabled": count_dock("0", "Type it", "off", k.slide("Count the cash", "off")), "sending": cnt(k.slide("Sending…", "busy"), ""),
    "success": card(row(tile("check", "good", 44), grow(txt("Counted · agrees", 17, 700, GOOD), mono(f"{n(BACK)} · {T3B}", 12, 500, SOFT))), pad="14px") + row(then_now(ic("cash", 15), "Cash", drawer0, drawer1, GOOD), then_now(k.av("DO", 16), "With Denis", GAVE, 0)) + row(k.told("Denis", "Counted · agrees")),
    "error": k.banner("Not counted. Your figure is kept", "", "bad", "alert") + cnt(k.slide("Try again", "ready", "retry"), ""),
    "offline": k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + ask(k.av("DO", 40), "Denis is back", f"{n(BACK)} · Counted", keep),
    "empty": k.empty("wallet", "Nothing with Denis")}, {"default": "3 → 2", "disabled": "the figure was cleared", "success": "a trip is counted once", "error": "nothing booked", "offline": "sends itself when signal is back"})

b = lambda j: " → ".join(map(str, handoffs.B(j)))
phones = row(k.page(1, "Morning", T1, p1, f"Matches {b('Match a mobile payment to its bill')} · Correct {b('Sales asks to correct')} · Send {b('Send a bill')}"),
             k.page(2, "Afternoon", T2, p2, f"Count {b('Count a trip’s cash'.replace('’', chr(39)))} · Give refund 1 + slide"),
             k.page(3, "Denis's cash", T3, p3, f"Count · slide {b(chr(67) + 'ount a trip' + chr(39) + 's cash')}"),
             k.page(4, "Nothing waits", T4, p4, "0 taps"), gap=40, a="flex-start")
main = col(phones, title("1 · 4", "Needs you row · Undo 10 s"), s1, title("2", "Give refund · slide"), s2, title("3", "Count · slide"), s3, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(j, *handoffs.B(j)) for j in ("Match a mobile payment to its bill", "Sales asks to correct", "Send a bill", "Count a trip's cash", "Pay Denis what he paid over")])
top = col(k.ids("Comes in", [("3 4", "Being checked"), (8, "Bill to send"), (9, "Refund"), (18, "Cash back")], "in"), k.ids("Goes back", [("3 4", "Corrected"), (8, "Bill sent"), (9, "Refund given"), (18, "Counted")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Today", "Today", "accounts.html · tab 1 of 4 · Sat 17 Oct · mirrors Agent Today", row(main, side, gap=40, a="flex-start") + bars, h=3056, top=top))
