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


def today_hero(greet, at, moves=True):
    i, o = day.money_in(at), day.money_out(at)
    move = mono(f"{n(i, True)} in", 13, 600, MINT) + (mono(f"{n(-o)} out", 13, 600, ON) if o else "")
    return k.hero(k.hello(greet, "Sat 17 Oct"), col(row(k.over("In hand"), row(move if moves else "", gap=10), extra="justify-content: space-between; min-height: 18px"), k.big(n(day.book(at)), 36), gap=2), accounts(at))


def ask(lead, title, sub, right="", *foot, sub_c=FAINT):
    """A Needs-you row whose evidence and answers sit full width under it."""
    return card(col(k.line(lead, title, sub, right, sub_c), *foot, gap=8), pad="10px 12px")


def ends(a, b): return row(a, b, extra="justify-content: space-between; min-height: 24px")


def pick(label, amt, on):
    b = f"2px solid {NAVY}" if on else f"1px solid {LINE}"
    return (f'<button type="button" aria-pressed="{str(on).lower()}" style="flex: 1; min-width: 0; height: 48px; box-sizing: border-box; border: {b}; border-radius: 12px; background: #fff; color: {INK}; padding: 0 10px; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 1px">'
            f'{txt(label, 12, 700, INK if on else SOFT)}{mono(n(amt), 13, 600, INK if on else SOFT)}</button>')


def then_now(icon, label, a, b, tone=INK):
    """An account before, struck → after."""
    return (f'<div style="flex: 1; min-width: 0; height: 80px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 14px; padding: 9px 12px; display: flex; flex-direction: column; justify-content: space-between">'
            f'<span style="display: flex; align-items: center; gap: 6px; height: 18px; font-size: 12px; font-weight: 600; color: {SOFT}">{icon}{label}</span>{mono(n(a), 13, 500, FAINT, "text-decoration: line-through; line-height: 16px")}{mono(n(b), 18, 600, tone, "line-height: 22px")}</div>')


def money_steps(at):
    """Opened + in − out, stepped: Out ends where the hero's In hand is."""
    o, i, u, h = sum(day.OPEN.values()), day.money_in(at), day.money_out(at), day.book(at)
    assert o + i - u == h
    top = o + i
    def r(lbl, start, size, c, fig, fc=INK, w=600):
        return row(txt(lbl, 13, w, INK if w == 700 else SOFT, "width: 56px; flex: none"),
                   f'<span style="flex: 1; height: 12px; position: relative; border-radius: 4px; background: {TILE}"><span style="position: absolute; left: {start / top * 100:.2f}%; width: {size / top * 100:.2f}%; top: 0; bottom: 0; border-radius: 4px; background: {c}"></span></span>',
                   mono(fig, 14, 600, fc, "width: 92px; text-align: right; flex: none"), gap=8, extra="height: 24px")
    return card(col(r("Opened", 0, o, DASH, n(o)), r("In", o, i, GOOD, n(i, True), GOOD), r("Out", h, u, INK, n(-u)), gap=4), pad="10px 12px")


# ── the day's facts, read once ───────────────────────────────────────────────
LUB = next(x for x in day.LINES if x[3] == "Lubowa Builders")
LUB_BILL, LUB_OTHER = day.BILLS_OF["Lubowa Builders"]
assert LUB[2] == LUB_BILL[1]
A = day.ASK
BACK, GAVE, PAID = day.TRIP["back"], day.TRIP["asked"], day.TRIP["paid"]
REFUND = -next(x for x in day.LINES if x[4] == "refund")[2]
DUE1, DUE2 = day.to_pay(T1, -99, 0), day.to_pay(T2, -99, 0)
DUE_ROWS = [p for p in day.PAY if p[4] <= 0]
LATE = sum(p[2] for p in DUE_ROWS if p[4] < 0)
assert sum(p[2] for p in DUE_ROWS) == DUE1 == 2_344_000 and LATE == 1_240_000 and DUE2 == 0
SENDS = day.SEND
line_at = lambda t, who: next(x for x in day.LINES if x[0] == t and x[3].startswith(who))


# ── what is done, newest first: time, title, signed amount (None sign = a move), who hears ───
pays = [x for x in day.LINES if x[0] == "10:20"]
amt = lambda t, who: line_at(t, who)[2]
DONE = [("16:40", "Bank the cash", amt("16:40", "Bank the cash"), "move"), ("16:20", "Paid · #0560", amt("16:20", "Peter"), ("Peter",)), ("15:40", "Kyaligonza paid", amt("15:40", "Kyaligonza"), ("Grace",)),
        ("15:10", "Mukono paid", amt("15:10", "Mukono"), ("Grace",)), ("15:05", "Refund given", -REFUND, ("Grace, Ruth",)), ("14:46", "Counted · agrees", -PAID, ("Denis",)),
        ("12:10", "Bill recorded", None, ("Denis",)), ("11:45", "Gave", GAVE, ("Denis",)), ("10:20", f"Paid {len(pays)}", sum(x[2] for x in pays), ("Peter",)), ("10:10", "Fuel", amt("10:10", "Fuel"), None),
        ("09:52", "Corrected", None, ("Brian",)), ("09:50", "Corrected", None, ("Faith",)), *[("09:45", f"{s[0]} sent", None, None) for s in SENDS]]
assert [d[0] for d in DONE] == sorted((d[0] for d in DONE), reverse=True)
# every shilling Esther or Denis moved by 16:45 is in the list, once
assert sum(d[2] for d in DONE if d[2] and d[1] not in ("Bank the cash", "Gave")) == sum(x[2] for x in day.LINES if x[0] <= T4 and x[5] in ("EA", "DO") and x[4] != "move")
DONE_BY = lambda at: sum(d[0] <= at for d in DONE)


# ── rows ─────────────────────────────────────────────────────────────────────
def job(who, title, amount, change, hears, action, foot="", lead=""):
    """One Needs-you card, three lines: whose and how much; who sent it (their face leads) and what changes; who hears."""
    fig = mono(n(amount), 15, 600) if amount else ""
    l2 = f'<span style="font-size: 12px; font-weight: 600; color: {SOFT}; white-space: nowrap; line-height: 16px">{k.PEOPLE[who][2]} · {change}</span>'
    text = f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px"><span style="display: flex; align-items: center; gap: 7px; height: 19px; white-space: nowrap">{txt(title, 15, 700)}{fig}</span>{l2}{hears}</div>'
    return card(f'<div style="display: flex; align-items: center; gap: 10px">{lead or k.av(who, 40)}{text}{action}</div>', foot and f'<div style="margin-top: 10px">{foot}</div>', pad="12px")


TIGHT = "padding: 0 12px"
to = lambda a, b: f'{a} → <b style="color: {INK}">{b}</b>'


def lubowa(action=None, change=None, hears=None, foot="", lead=""):
    return job("BO", short(LUB[3]), LUB[2], change or to("No bill", LUB_BILL[0]), k.told("Brian", "Corrected") if hears is None else hears,
               pill("Matches", extra=TIGHT) if action is None else action, foot, lead)


def ggaba():
    was = f'<span style="text-decoration: line-through">{A["was"][0]}</span>'
    return job("FN", short(A["customer"]), A["amount"], to(was, A["now"][0]), k.told("Faith", "Corrected"), col(pill("Correct", extra=TIGHT), pill("Leave it", "soft", extra=TIGHT), gap=6))


def to_send():
    """One queue: the next to go is on the card, the two after it are faces."""
    a = SENDS[0]
    assert [short(s[2]) for s in SENDS[1:]] == ["Kyaligonza", "Ggaba"]
    f = "".join(f'<span style="width: 22px; height: 22px; margin-left: {-5 if i else 0}px; box-sizing: border-box; border: 1.5px solid #fff; border-radius: 999px; background: {TILE}; font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center">{t}</span>' for i, t in enumerate(("KS", "GS")))
    return job("RN", f'To send · {len(SENDS)}<span style="display: inline-flex; vertical-align: middle; margin-left: 7px">{f}</span>', 0, f'Bill, {short(a[2])} {mono(n(a[3]), 12, 600)}', k.told("Grace", "Bill sent"), pill("Send"))


def to_pay_row():
    return card(row(grow(txt("To pay today", 15, 700), mono(f"Late {n(LATE)}", 12, 600, WARN), gap=0), mono(n(DUE1) + " ›", 16, 600, INK), extra="min-height: 46px"), pad="2px 14px")


def denis_row():
    return ask(k.av("DO", 40), "Denis is back", f"{n(GAVE)} − {n(PAID)}", mono(n(BACK), 18),
               k.bar([(PAID / GAVE, DASH), (BACK / GAVE, NAVY)], 8), row(k.told("Denis", "Counted"), '<span style="flex: 1"></span>', pill("Count"), gap=10))


def refund_row(foot=None):
    return ask(tile("back2", "warn"), "Refund · Kato", "Ruth voided #0545", mono(n(REFUND), 18),
               foot or row(k.told("Grace, Ruth", "Refund given"), '<span style="flex: 1"></span>', pill("Give refund"), gap=6))


# ── 1 · morning ──────────────────────────────────────────────────────────────
p1 = k.phone(today_hero("Good morning, Esther", T1),
             k.body(k.sec("Needs you", str(2 + len(SENDS)), dot=True), lubowa(), ggaba(), to_send(), to_pay_row(), gap=10, pad="12px 16px 0"), k.tabbar("Today"))

# ── 2 · afternoon ────────────────────────────────────────────────────────────
p2 = k.phone(today_hero("Good afternoon, Esther", T2),
             k.body(k.sec("Needs you", "2", dot=True), denis_row(), refund_row(), k.fold("Done today", str(DONE_BY(T2))), gap=8, pad="12px 16px 0"), k.tabbar("Today"))

# ── 3 · the count ────────────────────────────────────────────────────────────
SH = [NAVY, "#5A6A9C", "#A9B4D2"]
drawer0, drawer1 = day.drawer(T3), day.drawer(T3B)
assert drawer1 - drawer0 == BACK and day.with_denis(T3) == GAVE and day.with_denis(T3B) == 0


def trip_card():
    st = "".join(f'<div style="display: flex; align-items: center; gap: 10px; min-height: 52px; border-top: 1px solid {LINE}"><span style="width: 10px; height: 10px; border-radius: 3px; background: {SH[i]}; flex: none"></span>{grow(txt(w, 14, 700), mono(o.replace(" ", " · "), 12, 500, FAINT), gap=0)}{mono(n(-v), 15)}</div>' for i, (w, v, o) in enumerate(day.TRIP["stops"]))
    assert GAVE - sum(s[1] for s in day.TRIP["stops"]) == BACK
    return card(col(row(grow(txt("Gave", 15, 700), mono("Sat 17 Oct · 11:45", 12, 500, FAINT), gap=0), mono(n(GAVE), 18)),
                    k.bar([(s[1] / GAVE, SH[i]) for i, s in enumerate(day.TRIP["stops"])] + [(BACK / GAVE, MINT)], 12), gap=8, extra="padding-bottom: 12px"), st,
                f'<div style="border-top: 1.5px solid {INK}; min-height: 46px; display: flex; align-items: center">{txt("Paid", 15, 700, INK, "flex: 1")}{mono(n(-PAID), 18)}</div>', pad="12px 14px 4px")


def count_field(label, v, right, hot=False, key=False):
    """The figure of a count. Before she counts it is what should come back, with Differs beside it."""
    b = f"2px solid {AMBER}" if hot else "1px solid rgba(255,255,255,.3)"
    sq = f'<span style="width: 10px; height: 10px; border-radius: 3px; background: {MINT}"></span>' if key else ""
    return (f'<div style="box-sizing: border-box; min-height: 64px; border-radius: 16px; border: {b}; background: rgba(255,255,255,.06); padding: 6px 8px 6px 14px; display: flex; align-items: center; gap: 10px">'
            f'<span style="flex: 1; display: flex; flex-direction: column">{row(sq, txt(label, 12, 600, ON), gap=6)}{mono(v, 24, 600, "#fff" if v != "0" else ON)}</span>{right}</div>')


def tag(t, icon, c): return f'<span style="display: inline-flex; align-items: center; gap: 5px; padding-right: 6px; color: {c}; font-size: 14px; font-weight: 700">{ic(icon, 17, 2.4)}{t}</span>'
def expected(right=None): return count_field("Cash back", n(BACK), pill("Differs", "ghost", "edit") if right is None else right, key=True)


HEARS = k.told("Denis", "Counted", True)
ask_count = k.dock(expected(), HEARS, k.slide(f"{n(BACK)} counted"))
p3 = k.phone(k.sheet(k.strip("Denis is back", "Trip · handed in 14:40", k.av("DO", 44)), trip_card(),
                     row(then_now(ic("cash", 15), "Cash", drawer0, drawer1), then_now(k.av("DO", 18), "With Denis", GAVE, 0), gap=8), gap=12), ask_count)

# ── 4 · nothing waits ────────────────────────────────────────────────────────
def done_row(d):
    t, w, v, p = d
    mv = p == "move"
    who = "" if not p else "" if mv else f'<span style="display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-size: 12px; font-weight: 600; color: {SOFT}">{ic("bell", 13)}{p[0]}</span>'
    mv = mv or w == "Gave"  # still ours: a move, not money out (ACC-014)
    fig = row(ic("swap", 14, 2, "#3A3F9B"), mono(n(abs(v)), 14, 600, "#3A3F9B"), gap=5) if mv else mono(n(v, True), 14, 600, GOOD if v > 0 else INK)
    return row(mono(t, 12, 500, FAINT, "width: 35px; flex: none"), txt(w, 14, 700, INK, "white-space: nowrap; width: 102px; flex: none"), f'<span style="flex: 1; min-width: 0; display: flex">{who}</span>', fig, gap=6, extra="min-height: 30px")


SHOWN = 5
more = f'<button type="button" style="width: 100%; height: 44px; padding: 0; border: 0; border-top: 1px solid {LINE}; background: none; display: flex; align-items: center; justify-content: space-between; color: {INK}; font-size: 14px; font-weight: 700"><span>{len(DONE) - SHOWN} more</span>{ic("chev", 18, 2, FAINT)}</button>'
clear = card(row(f'<span style="width: 36px; height: 36px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 24, 2.6)}</span>', txt("Nothing waits", 17, 700, GOOD, "flex: 1"), mono(f"{n(day.to_pay(T4, -99, 0))} to pay today", 13, 600, GOOD), gap=12), pad="9px 14px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
p4 = k.phone(today_hero("Good afternoon, Esther", T4, moves=False),
             k.body(clear, money_steps(T4), k.sec("Done today", str(len(DONE))), card(*[done_row(d) for d in DONE[:SHOWN]], more, pad="5px 10px 0"), gap=10, pad="12px 16px 0"), k.tabbar("Today"))

# ── beside the phones: where the pills lead ──────────────────────────────────
r0, r1 = day.drawer("15:04"), day.drawer("15:05")
assert r0 - r1 == REFUND


def refund_dock(sl, on="Cash", tail=None):
    return k.dock(row(grow(txt("Refund", 12, 600, ON), txt("Kato · #0545", 14, 700, "#fff")), mono(n(REFUND), 22, 600, "#fff")), k.seg([("Cash", "cash"), ("Mobile", "phone"), ("Bank", "bank")], on, True),
                  k.told("Grace, Ruth", "Refund given", True) if tail is None else tail, sl, inline=True)


def piece(label, note, *inner):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


SHORT, OVER = 5_000, 20_000
side = col('<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid ' + LINE + '; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("2 · Give refund · 15:05", "Give refund 1 + slide · Cash is picked", k.strip("Kato Construction", "#0545 voided", tile("KC", "warn", 44)),
                 row(then_now(ic("cash", 15), "Cash", r0, r1), gap=8), refund_dock(k.slide("Give refund"))),
           piece("3 · Differs · type it", "the gap is booked by the same slide", k.dock(count_field("Counted", n(BACK - SHORT), tag(f"{n(SHORT)} short", "alert", "#F0A8A0"), True), k.keypad(44, True), k.told("Denis, Ruth", f"{n(SHORT)} short", True), k.slide(f"{n(BACK - SHORT)} counted"), inline=True)),
           piece("3 · Another trip · paid over", f"{handoffs.B('Pay Denis what he paid over')[0]} → {handoffs.B('Pay Denis what he paid over')[1]} · the same slide pays him",
                 card(row(grow(txt("Gave", 12, 600, SOFT), mono(n(500_000), 15)), grow(txt("Paid", 12, 600, SOFT), mono(n(500_000 + OVER), 15)), grow(txt("Paid over", 12, 600, SOFT), mono(n(OVER), 15, 600, WARN)))),
                 k.dock(row(k.av("DO", 36), grow(txt("Paid over", 12, 600, ON), k.told("Denis", f"Paid back {n(OVER)}", True)), mono(n(OVER), 22, 600, AMBER)), k.slide(f"Pay Denis {n(OVER)}"), inline=True)), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


keep = k.chip("Not sent yet", "warn", "clock")
s1 = k.states({
    "default": lubowa(), "pressed": lubowa(pill("Matches", "pressed", extra=TIGHT)),
    "disabled": lubowa(pill("Matches", "off", extra=TIGHT), "Which bill?", "", foot=row(pick(LUB_BILL[0], LUB_BILL[1], False), pick(LUB_OTHER[0], LUB_OTHER[1], False))),
    "sending": lubowa(pill("", "busy", "spin", label="Sending"), hears=txt("Sending", 12, 700, SOFT)),
    "success": k.toast(f"Corrected · {n(LUB[2])}<br>{k.told('Brian', 'Corrected', True, True)}") + ggaba(),
    "error": lubowa(pill("Try again", extra=TIGHT), change=f'<b style="color: {BAD}">Not saved</b>', hears=txt("Nothing changed", 12, 700, INK), lead=tile("alert", "bad")),
    "offline": lubowa(pill("Undo", "line", "undo"), hears=row(keep), lead=tile("wifi", "warn")),
    "empty": clear}, {"default": "3 → 1", "pressed": "pill darkens", "disabled": "two bills fit · pick one first", "sending": "the row holds its place", "success": "10 s to undo · the next row moves up", "error": "the row stays", "offline": "sends itself when signal is back", "empty": "phone 4"})
s2 = k.states({
    "default": refund_dock(k.slide("Give refund")), "pressed": refund_dock(k.slide("Give refund", "pressed")),
    "disabled": refund_dock(k.slide("Cash or Mobile?", "off"), "", tail=""), "sending": refund_dock(k.slide("Sending", "busy"), tail=""),
    "success": card(row(tile("check", "good", 44), grow(txt("Refund given", 17, 700, GOOD), mono(f"{n(REFUND)} cash · 15:05", 12, 500, SOFT))), pad="14px") + row(then_now(ic("cash", 15), "Cash", r0, r1)) + row(k.told("Grace, Ruth", "Refund given", done=True)),
    "error": k.banner("Not given. Cash did not change", "", "bad", "alert") + refund_dock(k.slide("Try again", "ready", "retry"), tail=""),
    "offline": k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + refund_row(row(keep)),
    "empty": k.empty("back2", "No refund waits")}, {"default": "Cash is picked", "disabled": "no account picked", "success": "books it when the cash leaves", "error": "nothing booked", "offline": "one key: it can't be paid twice"})
cnt = lambda sl, right=None, who=HEARS: k.dock(expected(right), who, sl, inline=True)
s3 = k.states({
    "default": cnt(k.slide(f"{n(BACK)} counted")), "pressed": cnt(k.slide(f"{n(BACK)} counted", "pressed")),
    "disabled": k.dock(count_field("Counted", "0", tag("Type it", "edit", ON), True), k.slide("Count the cash", "off"), inline=True), "sending": cnt(k.slide("Sending", "busy"), "", ""),
    "success": card(row(tile("check", "good", 44), grow(txt("Counted · agrees", 17, 700, GOOD), mono(f"{n(BACK)} · {T3B}", 12, 500, SOFT))), pad="14px") + row(then_now(ic("cash", 15), "Cash", drawer0, drawer1, GOOD), then_now(k.av("DO", 18), "With Denis", GAVE, 0)) + row(k.told("Denis", "Counted · agrees", done=True)),
    "error": k.banner("Not counted. Nothing booked", "", "bad", "alert") + cnt(k.slide("Try again", "ready", "retry"), who=""),
    "offline": k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + ask(k.av("DO", 40), "Denis is back", f"{n(BACK)} · Counted", keep),
    "empty": k.empty("wallet", "Nothing with Denis")}, {"default": "3 → 2", "disabled": "Differs tapped · nothing typed yet", "success": "a trip is counted once", "error": "nothing booked", "offline": "sends itself when signal is back"})

b = lambda j: " → ".join(map(str, handoffs.B(j)))
phones = row(k.page(1, "Morning", T1, p1, f"Matches {b('Match a mobile payment to its bill')} · Correct {b('Sales asks to correct')} · Send {b('Send a bill')}"),
             k.page(2, "Afternoon", T2, p2, f"Count {b('Count a trip’s cash'.replace('’', chr(39)))} · Give refund 1 + slide"),
             k.page(3, "Denis's cash", T3, p3, f"Count · slide {b(chr(67) + 'ount a trip' + chr(39) + 's cash')}"),
             k.page(4, "Nothing waits", T4, p4, "0 taps"), gap=40, a="flex-start")
main = col(phones, title("1 · 4", "Needs you row · Undo 10 s"), s1, title("2", "Give refund · slide"), s2, title("3", "Count · slide"), s3, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(j, *handoffs.B(j)) for j in ("Match a mobile payment to its bill", "Sales asks to correct", "Send a bill", "Count a trip's cash", "Pay Denis what he paid over")])
top = col(k.ids("Comes in", [("3 4", "Being checked"), (8, "Bill to send"), (9, "Refund"), (18, "Cash back")], "in"), k.ids("Goes back", [("3 4", "Corrected"), (8, "Bill sent"), (9, "Refund given"), (18, "Counted")], "out"), gap=8, extra="align-items: flex-end")
print(k.board("Today", "Today", "accounts.html · tab 1 of 4 · Sat 17 Oct · mirrors Agent Today", row(main, side, gap=40, a="flex-start") + bars, h=3070, top=top))
