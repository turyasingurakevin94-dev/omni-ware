"""The Owed board: who owes, one customer, take a payment, ask Ruth. Figures from day.py; asserts beside each total."""
import kit as k, day, handoffs
from kit import (NAVY, NAVY2, NAVY3, BG, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, BADBG, MINT, AMBER,
                 n, mono, txt, row, col, grow, pill, chip, card, ic)

KS, GS, LB, MR, KC = "Kyaligonza & Sons", "Ggaba Stores", "Lubowa Builders", "Mukono Roofing", "Kato Construction"
INI = {KS: "KS", GS: "GS", LB: "LB", MR: "MR", KC: "KC"}
E = lambda s: s.replace("&", "&amp;")
HOLD = 21                                     # docs/canvas-cast.md
# From the Manager canvas (gen_money.py), so both phones say the same:
PROMISED = {LB: "Mon 19"}
KEPT, BROKEN = [("Mon 21 Sep", 400_000)], [("Fri 2 Oct", 1_000_000), ("Fri 9 Oct", 1_000_000)]
LIMIT, ASKED, TERMS, BUYING = 2_000_000, 3_000_000, "14 days", ("#0553", 775_000)
k.I.setdefault("call", '<path d="M6 3h4l2 5-2.500 1.500a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>')   # the Agent's phone glyph; the kit has only the handset
days_ = lambda d: "No date" if d < 0 else "today" if d == 0 else f"{d} day" + "s" * (d > 1)

M1, M3, M4 = "09:40", "15:40", "11:30"
WHO = sorted(day.DEBT, key=lambda w: -day.OLDEST[w])
OWES1 = {w: day.owes(w, M1) for w in WHO}
TOTAL = day.owed(M1); assert sum(OWES1.values()) == TOTAL
assert all(max(b[2] for b in day.BILLS_OF[w]) == day.OLDEST[w] for w in WHO)
BANDS = [("0–7 d", 0, 7, MINT), ("8–21 d", 8, 21, "#FFFFFF"), ("22–30 d", 22, 30, AMBER), ("30+ d", 31, 999, "#F0A8A0")]
NODATE = "#7E8AA8"
BAND = [sum(OWES1[w] for w in WHO if lo <= day.OLDEST[w] <= hi) for _, lo, hi, _ in BANDS]
assert sum(BAND) == TOTAL and BAND == [878_000, 2_829_000, 662_000, 2_310_000]   # as the Manager's Money tab
LATE = [w for w in WHO if day.OLDEST[w] > HOLD]
KS_BILLS = day.BILLS_OF[KS]; KS_OWES = day.owes(KS, M1); assert sum(b[1] for b in KS_BILLS) == KS_OWES
PAID = next(x for x in day.LINES if x[0] == M3 and x[3] == KS); PAY = PAID[2]; ACCT = day.ACC[PAID[1]]
CLEARS = next(b for b in KS_BILLS if b[1] == PAY); STAYS = [b for b in KS_BILLS if b is not CLEARS]
AFTER = KS_OWES - PAY; assert AFTER == day.owes(KS, M3) == sum(b[1] for b in STAYS)
CHECK = next(x[2] for x in day.LINES if x[3] == LB and x[0] <= M1); assert CHECK == 276_000 == -day.DEBT_MOVES[0][2]   # in at 09:31, no bill until 09:52
# Ggaba at 11:30: Faith's ask is corrected, so 600,000 sits on Fri 9 Oct. What it owes has not moved.
A = day.ASK; GS_OWES = day.owes(GS, M4)
GS_BILLS = [day.BILLS_OF[GS][0]] + [(A[s][0], A[s][2], 16) for s in ("was", "now") if A[s][2]]
assert sum(b[1] for b in GS_BILLS) == GS_OWES
WOULD = GS_OWES + BUYING[1]; assert WOULD == 2_390_000 and LIMIT < WOULD < ASKED
SEEN = next(x for x in day.LINES if x[3] == GS and x[1] == "momo")


# ---- parts the kit lacks -------------------------------------------------------------
def tone(d): return (SOFT, SOFT) if d < 0 else (BAD, BAD) if d > 30 else (WARN, WARN) if d > HOLD else (NAVY, SOFT) if d > 7 else (GOOD, GOOD)


def ring(who, d, s=44, dark=False):
    """Customer initials in a ring that fills to the 21-day mark (Agent Clients)."""
    c = AMBER if dark else tone(d)[0]
    r = s / 2 - 1.75; L = 2 * 3.14159 * r; f = min(1, d / HOLD) * L
    bg, fg = ("rgba(255,255,255,.12)", "#fff") if dark else (TILE, INK)
    return (f'<span aria-hidden="true" style="position: relative; width: {s}px; height: {s}px; flex: none; display: flex; align-items: center; justify-content: center">'
            f'<svg width="{s}" height="{s}" viewBox="0 0 {s} {s}" fill="none" stroke-width="3" style="position: absolute; inset: 0"><circle cx="{s/2}" cy="{s/2}" r="{r}" stroke="{"rgba(255,255,255,.14)" if dark else LINE}"/>'
            + ("" if d < 0 else f'<circle cx="{s/2}" cy="{s/2}" r="{r}" stroke="{c}" stroke-linecap="round" stroke-dasharray="{f:.1f} {L:.1f}" transform="rotate(-90 {s/2} {s/2})"/>') + '</svg>'
            f'<span style="width: {s-10}px; height: {s-10}px; border-radius: 999px; background: {bg}; color: {fg}; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center">{INI[who]}</span></span>')


def agebar(BAND=BAND, BANDS=BANDS, TOTAL=TOTAL, brief=False):
    """Age bar in the hero: money by oldest bill, a tick at 21 days, one figure under each band."""
    seg = "".join(f'<span style="flex: {v} 0 0; background: {c}; height: 100%"></span>' for v, (_, _, _, c) in zip(BAND, BANDS))
    at = sum(BAND[:2]) / TOTAL * 100
    cells = "".join(f'<span style="display: flex; flex-direction: column; gap: 1px"><span style="display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: {ON}; white-space: nowrap"><i style="width: 8px; height: 8px; border-radius: 3px; background: {c}"></i>{t}</span>{mono(f"{v / 1e6:.1f}M" if brief and v >= 1e6 else f"{v // 1000}K" if brief else n(v), 13, 600, "#fff")}</span>' for v, (t, _, _, c) in zip(BAND, BANDS))
    return (f'<div style="position: relative; padding-top: 20px"><span style="position: absolute; top: 0; left: 0; font-size: 12px; font-weight: 600; color: {ON}">By oldest bill</span><span style="position: absolute; top: 0; left: {at:.1f}%; transform: translateX(-50%); font-size: 12px; font-weight: 700; color: #fff; white-space: nowrap">21 days</span>'
            f'<div style="height: 12px; border-radius: 999px; overflow: hidden; display: flex; gap: 2px">{seg}</div>'
            f'<span style="position: absolute; top: 17px; left: {at:.1f}%; width: 2px; height: 18px; margin-left: -2px; background: #fff; box-shadow: 0 0 0 2px {NAVY}"></span></div>'
            f'<div style="display: flex; justify-content: space-between; margin-top: -4px">{cells}</div>')


def cells(d, first, mark):
    """One cell a day since the oldest bill, a white line at 21 days (Agent Client's rhythm track)."""
    out = ""
    for i in range(1, d + 1):
        if i == HOLD + 1: out += '<span style="width: 2px; height: 28px; background: #fff; margin: -4px 1px"></span>'
        out += f'<span style="flex: 1; height: 20px; border-radius: 3px; background: {AMBER if i > HOLD else "rgba(255,255,255,.2)"}"></span>'
    x = HOLD / d * 100
    lab = lambda t, c, s: f'<span style="position: absolute; {s}; font-size: 12px; font-weight: 600; color: {c}; white-space: nowrap">{t}</span>'
    return (f'<div><div style="display: flex; gap: 2px; align-items: center; height: 28px">{out}</div><div style="position: relative; height: 16px; margin-top: 3px">'
            f'{lab(first, ON, "left: 0")}{lab(mark, "#fff", f"left: {x:.0f}%; transform: translateX(-50%)")}{lab("today", AMBER, "right: 0")}</div></div>')


def stat(label, v): return f'<span style="flex: 1; display: flex; flex-direction: column; gap: 3px">{txt(label, 12, 600, ON)}<span style="display: flex; align-items: center; gap: 5px; height: 22px">{v}</span></span>'


def navytop(*c, top=36, gap=12):
    """A sheet whose head is navy (Agent Client, Pay, Standing)."""
    return (f'<div style="height: {top + 30}px; background: {NAVY3}"></div><div style="position: relative; margin-top: -30px; background: {NAVY}; color: #fff; border-radius: 26px 26px 0 0; padding: 10px 20px 16px; display: flex; flex-direction: column; gap: {gap}px">'
            f'<span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.3); align-self: center"></span>{"".join(c)}</div>')


def who_head(who, d, sub, *right):
    return row(ring(who, d, 46, True), grow(txt(E(who), 17, 700, "#fff", "white-space: nowrap; overflow: hidden; text-overflow: ellipsis"), txt(sub, 12, 600, ON, "white-space: nowrap")), *right, gap=10)


def days_strip(on="", state=""):
    """Six days: the day is the button (a promise in one tap)."""
    out = ""
    for wd, dn in [("Mon", 19), ("Tue", 20), ("Wed", 21), ("Thu", 22), ("Fri", 23), ("Sat", 24)]:
        a = f"{wd} {dn}" == on
        bg, c, b, x = ("#fff", INK, f"1px solid {LINE}", "")
        if state == "off": bg, c = TILE, FAINT
        elif a: bg, c, b = {"busy": (NAVY2, "#fff", "0"), "pressed": ("#0B1224", "#fff", "0"), "warn": (WARNBG, WARNINK, f"1.5px dashed {WARN}"), "bad": ("#fff", BAD, f"2px solid {BAD}")}.get(state, (NAVY, "#fff", "0"))
        if a and state == "pressed": x = "transform: scale(.96); box-shadow: 0 0 0 4px rgba(22,32,60,.16);"
        inner = ic("spin", 20) if a and state == "busy" else mono(dn, 17, 600, c)
        out += (f'<button type="button"{" disabled" if state in ("off", "busy") else ""} aria-label="Promised {wd} {dn} Oct" style="flex: 1; height: 56px; padding: 0; border-radius: 12px; border: {b}; background: {bg}; color: {c}; {x} display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px"><span style="font-size: 12px; font-weight: 600">{wd}</span>{inner}</button>')
    return f'<div style="display: flex; gap: 6px">{out}</div>'


def bill_row(b):
    return row(k.tile("bill", "plain", 36), grow(txt(b[0], 15, 700, INK, "white-space: nowrap"), txt(days_(b[2]), 12, 700, tone(b[2])[1])), mono(n(b[1]), 15), ic("down", 18, 2, FAINT), gap=10, extra="min-height: 44px")


# ---- 1 · the list ---------------------------------------------------------------------
PROM = f'<span aria-label="Promised {PROMISED[LB]}" style="display: inline-flex; align-items: center; gap: 3px; color: {INK}">{ic("calendar", 12, 2.2)}{txt(PROMISED[LB], 12, 700, INK, "white-space: nowrap")}</span>'


def debtor(w, owes, act=None, under=None, d=None):
    d = day.OLDEST[w] if d is None else d
    sub = row(mono(n(owes), 14), txt(days_(d), 12, 700, tone(d)[1], "white-space: nowrap"), PROM if w in PROMISED and act is None else "", gap=6)
    if under is None:
        under = ""
        if w == LB: under = row(f'<span style="width: 34px; height: 8px; border-radius: 999px; overflow: hidden; display: flex; background: {WARN}"><i style="width: {CHECK / owes * 100:.0f}%; background: repeating-linear-gradient(135deg, {WARN} 0 1.5px, {WARNBG} 1.5px 4px)"></i></span>', txt(f"{n(CHECK)} being checked", 12, 700, WARNINK, "white-space: nowrap"), gap=6)
        if w == GS: under = row(f'<span style="width: 56px">{k.bar([(OWES1[GS] / LIMIT, NAVY)], 6, LINE)}</span>', txt(f"{OWES1[GS] / LIMIT * 100:.0f}% of limit", 12, 600, SOFT, "white-space: nowrap"), gap=6)
    return row(ring(w, d), grow(txt(E(w), 15, 700, INK, "white-space: nowrap"), sub, under), pill("Take", label=f"Take payment, {E(w)}") if act is None else act, gap=12, extra="min-height: 46px")


p1 = k.phone(
    k.hero(row(row(txt("Owed", 26, 700, "#fff", "letter-spacing: -.01em"), mono(len(WHO), 18, 600, MINT), gap=8, a="baseline"), k.round_btn("search", "dark", label="Find a customer"), extra="justify-content: space-between"),
           k.big(n(TOTAL), 36), agebar(), extra="padding-top: 12px"),
    k.body(k.chips([("All", len(WHO)), ("Late", len(LATE)), ("Promised", len(PROMISED))], "All"),
           k.rows_card([debtor(w, OWES1[w]) for w in WHO])),
    k.tabbar("Owed"))

# ---- 2 · one customer -----------------------------------------------------------------
dot = lambda c, full: f'<i style="width: 12px; height: 12px; box-sizing: border-box; border-radius: 999px; {"background: " + c if full else "border: 2.5px solid " + c}"></i>'
STMT = next(s for s in day.SEND if s[0] == "Statement" and s[2] == KS); assert STMT[3] == KS_OWES


def statement(act=None, sub=None, t="plain", lead="bill"):
    return card(row(k.tile(lead, t, 36), grow(txt("Statement", 15, 700), sub or txt("9 Sep to today", 12, 600, SOFT)), pill("Send", icon="send") if act is None else act, gap=10), pad="8px 12px")


def promise(on="", state="", right=""):
    return card(col(row(txt("Promise", 15, 700), right or k.told("Ruth", "Promise recorded"), extra="justify-content: space-between; min-height: 24px"), days_strip(on, state), gap=8), pad="10px 12px 12px")


ks_head = who_head(KS, day.OLDEST[KS], "Grace sells here", k.round_btn("call", "dark", label="Call"), k.round_btn("x", "dark"))
p2 = k.phone(
    navytop(ks_head,
            row(k.big(n(KS_OWES), 32), f'<span style="height: 26px; padding: 0 10px; border-radius: 999px; background: {AMBER}; color: {NAVY}; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; white-space: nowrap">{day.OLDEST[KS] - HOLD} days late</span>', extra="justify-content: space-between"),
            cells(day.OLDEST[KS], "9 Sep", "21 days"),
            row(stat("Last paid", mono(n(KEPT[0][1]), 15, 600, MINT)), stat("Paid on", mono(KEPT[0][0], 14, 600, "#fff")),
                stat("Promises", dot(MINT, True) * len(KEPT) + dot("#F0A8A0", False) * len(BROKEN) + txt(f"{len(KEPT)} kept", 12, 700, "#fff", "margin-left: 2px; white-space: nowrap")), extra="border-top: 1px solid rgba(255,255,255,.14); padding-top: 10px")),
    k.body(k.sec("Bills", str(len(KS_BILLS))), k.rows_card([bill_row(b) for b in KS_BILLS]), promise(), statement(), gap=9),
    k.dock(row(f'<div style="flex: 1">{k.white_btn("Take payment", "in")}</div>', pill("Ask Ruth", "ghost", h=56), gap=8)))


# ---- 3 · take payment -----------------------------------------------------------------
def choose(on):
    """The bills are the choice, oldest first: one tick, was -> 0; the last row is all of them."""
    out = []
    for name, v, sub in [(b[0], b[1], txt(days_(b[2]), 12, 700, tone(b[2])[1])) for b in KS_BILLS] + [(f"All {len(KS_BILLS)}", KS_OWES, "")]:
        a = name == on
        box = (f'<span style="width: 28px; height: 28px; flex: none; box-sizing: border-box; border-radius: 999px; {"background: " + NAVY if a else "border: 2px solid " + DASH}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 16, 3) if a else ""}</span>')
        amt = row(mono(n(v), 14, 600, FAINT, "text-decoration: line-through;"), txt("→", 14, 600, FAINT), mono("0", 17), gap=6) if a else mono(n(v), 15)
        out.append(row(box, grow(txt(name, 15, 700), sub), amt, gap=12, extra="min-height: 44px"))
    return k.rows_card(out)


def ways(on):
    out = "".join(f'<button type="button" aria-pressed="{"true" if w == on else "false"}" style="flex: 1; height: 48px; border-radius: 14px; border: {"2px solid " + NAVY if w == on else "1px solid " + LINE}; background: #fff; color: {INK if w == on else SOFT}; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 7px">{ic(i, 18)}{w}</button>' for w, i in (("Cash", "cash"), ("Mobile", "phone"), ("Bank", "bank")))
    return f'<div style="display: flex; gap: 8px">{out}</div>'


TXN, PART = "14829035517", 500_000
tick = f'<span style="width: 24px; height: 24px; border-radius: 999px; background: {GOODBG}; color: {GOOD}; display: flex; align-items: center; justify-content: center">{ic("check", 15, 3)}</span>'
txn = lambda t="line", right=tick: k.field("Transaction ID", mono(TXN, 16), t, right)
was_now = card(col(row(txt("Owes", 13, 600, SOFT), row(mono(n(KS_OWES), 14, 600, FAINT, "text-decoration: line-through;"), txt("→", 14, 600, FAINT), mono(n(AFTER), 20, 600), gap=6), extra="justify-content: space-between"),
                   k.bar([(AFTER / KS_OWES, NAVY), (PAY / KS_OWES, GOOD)], 10),
                   row(txt(f"Left {AFTER / KS_OWES * 100:.0f}%", 12, 600, SOFT), txt(f"Pays {PAY / KS_OWES * 100:.0f}%", 12, 700, GOOD), extra="justify-content: space-between"), gap=7), pad="10px 14px")
SLIDE = f"Take {n(PAY)}"
p3 = k.phone(
    navytop(who_head(KS, day.OLDEST[KS], "Take payment", k.round_btn("x", "dark")),
            row(k.big(n(PAY), 38), k.round_btn("edit", "dark", label="Type another amount"), extra="justify-content: space-between"),
            gap=10),
    k.body(choose(CLEARS[0]), was_now, ways(ACCT), txn()),
    k.dock(k.told("Grace", "Paid", True), k.slide(SLIDE)))


# ---- 4 · ask Ruth ---------------------------------------------------------------------
HATCH = "repeating-linear-gradient(135deg, #8D99B5 0 5px, #5C6888 5px 10px)"


def columns(h=156):
    """Would owe beside the limit now and the limit asked, to one scale (Agent Standing's podium)."""
    f = h / ASKED
    lab = lambda t, c: txt(t, 12, 700, c, "white-space: nowrap")
    c = lambda label, inner, lc=ON: f'<span style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 5px">{lab(label, lc)}{inner}</span>'
    base = "width: 100%; box-sizing: border-box; border-radius: 12px 12px 0 0; display: flex; flex-direction: column; align-items: center; gap: 2px; padding-top: 9px"
    mid = "box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 1px"
    would = (f'<span style="width: 100%; border-radius: 12px 12px 0 0; overflow: hidden; display: flex; flex-direction: column"><span style="height: {BUYING[1] * f:.0f}px; background: {HATCH}; {mid}"><span style="background: {NAVY}; border-radius: 6px; padding: 1px 6px">{mono(n(BUYING[1]), 13, 600, "#fff")}</span></span>'
             f'<span style="height: {GS_OWES * f:.0f}px; background: #fff; border-top: 2px solid {NAVY}; {mid}">{lab("Owes", SOFT)}{mono(n(GS_OWES), 13, 600, NAVY)}</span></span>')
    return (f'<div style="display: flex; gap: 8px; align-items: flex-end">{c(f"With {BUYING[0]}", would, "#fff")}'
            f'{c("Limit now", f"""<span style="height: {LIMIT * f:.0f}px; background: rgba(255,255,255,.16); {base}">{mono(n(LIMIT), 13, 600, "#fff")}{lab(f"{n(WOULD - LIMIT)} over", AMBER)}</span>""")}'
            f'{c("Asked", f"""<span style="height: {ASKED * f:.0f}px; background: {MINT}; {base}">{mono(n(ASKED), 13, 600, NAVY)}{lab(f"{n(ASKED - WOULD)} left", NAVY)}</span>""", MINT)}</div>')


WHY = ["Entered twice", "Returned", "Damaged", "Wrong price"]


def reasons(b, on="", state="", note=""):
    """A bill opened in place: the reason is the button (Void: entered twice; Return: the rest)."""
    out = {}
    for w in WHY:
        t = {"pressed": "pressed", "busy": "busy"}[state] if w == on else ("off" if state in ("off", "busy") else "soft")
        out[w] = pill("Sending" if t == "busy" else w, t, "spin" if t == "busy" else "", extra="padding: 0 4px; flex: 1", label=w)
    return card(col(row(k.tile("bill", "plain", 36), grow(txt(b[0], 15, 700), note or txt(days_(b[2]), 12, 700, tone(b[2])[1])), mono(n(b[1]), 15), gap=10),
                    k.told("Ruth", "Void asked"), row(out[WHY[0]]), k.told("Ruth", "Return asked"), row(*[out[w] for w in WHY[1:]], gap=6), gap=8), pad="10px 12px 12px")


ASKBTN = f"Ask Ruth · {n(ASKED)} · {TERMS}"
p4 = k.phone(
    navytop(who_head(GS, day.OLDEST[GS], "Ask Ruth", k.round_btn("x", "dark")),
            col(k.over("Would owe"), k.big(n(WOULD), 34), gap=2), columns(), gap=12).replace("padding: 10px 20px 16px", "padding: 10px 20px 0"),
    k.body(*[col(txt(t, 13, 700, SOFT, "padding: 0 4px"), k.seg([(i, "") for i in items], on), gap=5) for t, items, on in (
        ("Limit", ["2,500,000", n(ASKED), "4,000,000"], n(ASKED)), ("Days to pay", ["7 days", TERMS, "30 days"], TERMS), ("Why", ["Pays every 2 weeks", "Big order"], "Pays every 2 weeks"))], gap=9),  # late (past the hold): no reason picked, the button says "Pick why" (ACC-015)
    k.dock(k.told("Ruth", "Credit asked", True), k.white_btn(ASKBTN)))

# ---- states ---------------------------------------------------------------------------
d_ = lambda *c: k.dock(*c, inline=True)
who_told = k.told("Grace", "Paid", True)
dr = lambda *a: k.rows_card([debtor(*a)])
S1 = dict(
    default=dr(KS, KS_OWES) + d_(who_told, k.slide(SLIDE)),
    pressed=dr(KS, KS_OWES, pill("Take", "pressed")) + d_(who_told, k.slide(SLIDE, "pressed")),
    disabled=txn("bad", chip(f"Already in · Ggaba {SEEN[0]}", "bad")) + d_(k.slide("Another transaction ID", "off")),
    sending=dr(KS, KS_OWES, pill("Sending", "busy", "spin", extra="padding: 0 12px")) + d_(who_told, k.slide("Sending", "busy")),
    success=dr(KS, AFTER) + k.toast(f"Paid · {n(PAY)} · {ACCT}", undo=False) + row(k.told("Grace", "Paid", done=True), extra="padding: 0 4px"),
    error=k.banner("Not saved", f"{n(PAY)} · {ACCT} is kept here", "bad", "alert") + d_(k.slide("Try again", icon="retry")),
    offline=dr(KS, KS_OWES, chip("Not sent yet", "warn", "wifi")) + k.toast(f"{n(PAY)} · kept on this phone", undo=False, icon="wifi", tone="warn"),
    empty=k.empty("check", "Nobody owes"))
S2 = dict(
    default=promise() + statement(),
    pressed=promise("Mon 19", "pressed") + statement(pill("Send", "pressed", "send")),
    disabled=promise("", "off", chip("Being checked", "warn")) + statement(pill("Send", "off", "send")),
    sending=promise("Mon 19", "busy", txt("Sending", 13, 700, SOFT)) + statement(pill("Sending", "busy", "spin", extra="padding: 0 12px")),
    success=k.toast("Promise recorded") + row(k.told("Ruth", "Promise recorded", done=True), extra="padding: 0 4px") + statement(chip("Sent 09:43", "good", "check"), txt("Statement sent", 12, 700, GOOD), "good", "check"),
    error=promise("Mon 19", "bad", txt("Not saved", 13, 700, BAD)) + statement(pill("Try again", icon="retry"), txt("Not sent", 12, 700, BAD), "bad", "alert"),
    offline=promise("Mon 19", "warn", chip("Not sent yet", "warn", "wifi")) + statement(chip("Not sent yet", "warn", "wifi")),
    empty=k.empty("check", "All paid", "no bills · no promise"))
KB = next(b for b in day.BILLS_OF[KC] if b[0] == "#0545"); TWIN = next(b for b in day.BILLS_OF[KC] if b[0] == "#0544"); assert TWIN[1] == KB[1] + 200_000
rt = k.told("Ruth", "Credit asked", True)
S3 = dict(
    default=reasons(KB) + d_(rt, k.white_btn(ASKBTN)),
    pressed=reasons(KB, "Entered twice", "pressed") + d_(rt, k.white_btn(ASKBTN, state="pressed")),
    disabled=reasons(KB, "", "off", note=txt("Void asked", 12, 700, WARN)) + d_(rt, k.white_btn("Pick a limit", state="off")),
    sending=reasons(KB, "Entered twice", "busy") + d_(rt, k.white_btn("Sending", state="busy")),
    success=k.toast("Void asked · #0545") + k.toast("Credit asked") + row(k.told("Ruth", "Void asked", done=True), k.told("Ruth", "Credit asked", done=True), gap=14, extra="padding: 0 4px"),
    error=k.need(k.tile("alert", "bad"), "Void asked", "", pill("Try again", icon="retry"), txt("Not sent · #0545", 12, 700, BAD)) + k.need(k.tile("alert", "bad"), "Credit asked", "", pill("Try again", icon="retry"), txt(f"Not sent · {n(ASKED)}", 12, 700, BAD)),
    offline=k.need(k.tile("wifi", "warn"), "Void asked · #0545", "", chip("Not sent yet", "warn"), txt("Kept on this phone", 12, 600, SOFT)) + k.need(k.tile("wifi", "warn"), "Credit asked", "", chip("Not sent yet", "warn"), txt(f"{n(ASKED)} · {TERMS}", 12, 600, SOFT)),
    empty=k.empty("check", "Nothing asked of Ruth"))


def lab(t): return f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
def block(t, d, notes): return col(f'<div style="font-size: 17px; font-weight: 700">{t}</div>', k.states(d, notes), gap=10)
def piece(t, *c, note=""): return col(lab(t), f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(c)}</div>', mono(note, 12, 500, SOFT, "white-space: normal"), gap=8)


tap = lambda j: "{} → {}".format(*handoffs.B(j))
phones = row(
    k.page(1, "Who owes", M1, p1, f"Take payment {tap('Take payment, from who owes')}"),
    k.page(2, "Kyaligonza &amp; Sons", "09:42", p2, f"Promise {tap('Promise to pay')} · Statement {tap('Send a statement')} · Void {tap('Ask Ruth to void')}"),
    k.page(3, "Take payment", M3, p3, f"This one 6 taps · shortest {tap('Take payment, from who owes')}"),
    k.page(4, "Ask Ruth", M4, p4, "Limit 4 taps · not possible before"), gap=40, a="flex-start")
answers = lambda t, c, i, sub: card(row(k.av("RN", 40), grow(txt(t, 15, 700, INK, "white-space: nowrap"), sub), k.tile(i, c, 36), gap=10), pad="10px 12px")
OWES4 = {w: day.owes(w, M3) for w in WHO}; assert sum(OWES4.values()) == day.owed(M3)
LEFT = [b for b in day.BILLS_OF[LB] if b[0] != "Tue 22 Sep"]; OLD4 = {**day.OLDEST, LB: max(b[2] for b in LEFT)}
assert OLD4[LB] == 11 and sum(b[1] for b in LEFT) - 56_250 == OWES4[LB]   # less the credit note, #0547
right = col(
    f'<div style="width: 360px; min-height: 780px; box-sizing: border-box; margin-top: 22px; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
    piece("2 · a bill, opened · 14:05", reasons(KB, note=txt("200,000 of 320,000 paid", 12, 600, SOFT)), note="Kato's bill twice: #0544 and #0545"),
    piece("4 · Ruth answers · 11:41 and 14:20", answers(f"Limit {n(ASKED)}", "good", "check", txt(f"{TERMS} · Ggaba", 12, 600, SOFT)), answers("Cash only", "plain", "cash", txt("the other answer", 12, 600, SOFT)),
          answers("Voided · #0545", "good", "check", mono(f"{n(day.owes(KC, '14:05'))} → {n(day.owes(KC, '14:20'))}", 12, 600, SOFT)), answers("Kept as billed", "plain", "bill", txt("the other answer", 12, 600, SOFT)), note="Kato owes · 200,000 refund goes to Today"),
    piece("1 · the list after · 15:40", k.rows_card([debtor(w, OWES4[w], "", "", OLD4[w]) for w in sorted(WHO, key=lambda w: -OLD4[w])]), row(txt("Owed", 13, 600, SOFT), mono(n(day.owed(M3)), 16), extra="justify-content: space-between; padding: 0 4px"), note="Lubowa's Tue 22 Sep is paid: 11 days now"),
    # An opening balance typed with no day (ACC-004, 28 Dec 2026): not new, not late. Its own part, last, and an empty ring.
    piece("1 and 2 · an old debt with no date",
          f'<div style="background: {NAVY}; border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 12px">{agebar([*BAND, 1_200_000], [*BANDS, ("No date", 0, 0, NODATE)], TOTAL + 1_200_000, True)}</div>',
          k.rows_card([debtor(GS, 1_200_000, None, "", -1)]),
          f'<div style="background: {NAVY}; border-radius: 16px; padding: 14px">{row(k.big(n(1_200_000), 32), f"""<span style="height: 26px; padding: 0 10px; border-radius: 999px; background: rgba(255,255,255,.14); color: #fff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; white-space: nowrap">No date</span>""", extra="justify-content: space-between")}</div>',
          note="no day track; the statement says Up to today"),
    piece("3 · as it opens", choose(KS_BILLS[0][0]), ways("Cash"), d_(who_told, k.slide(f"Take {n(KS_BILLS[0][1])}")), note="oldest bill, Cash: 3 taps from Today"),
    piece("3 · another amount", k.field("Amount", mono(n(PART), 22), "on"), k.keypad(44), row(txt("Owes", 13, 600, SOFT), row(mono(n(KS_OWES), 13, 600, FAINT, "text-decoration: line-through;"), txt("→", 14, 600, FAINT), mono(n(KS_OWES - PART), 16), gap=6), extra="justify-content: space-between; padding: 0 4px"), note="goes on the oldest bill first"), gap=22)
if __name__ == "__main__":
    inner = (f'<div style="display: flex; gap: 40px; align-items: flex-start">' + col(phones, block("Take payment · phones 1, 2 and 3", S1, {"disabled": "an ID is used once", "error": "nothing moved · slide again", "offline": "sends itself", "success": f"owes {n(AFTER)} in both apps"}),
             block("Promise and statement · phone 2", S2, {"default": "the day is the button", "error": "tap the day again", "offline": "sends itself", "success": "Undo 10 s", "disabled": "until the balance is put right"}),
             block("Ask Ruth · a bill opened on phone 2, a limit on phone 4", S3, {"default": "the reason is the button", "success": "Undo 10 s", "disabled": "asked once until Ruth answers", "offline": "sends itself"}), gap=26) + right + "</div>"
             + k.taps([(a, *handoffs.B(b)) for a, b in (("Take payment", "Take payment, from who owes"), ("Statement", "Send a statement"), ("Promise", "Promise to pay"), ("Void", "Ask Ruth to void"), ("Return", "Ask Ruth for a credit note"))]))
    top = row(k.ids("Comes in", [(1, "Paid"), (13, f"Limit {n(ASKED)} · {TERMS}"), (14, "Voided")], "in"),
              k.ids("Goes back", [(12, "Paid"), (13, "Credit asked"), (14, "Void asked · Return asked"), (15, "Promise recorded")], "out"), gap=12)
    print(k.board("Owed", "Owed", "accounts.html · tab 2 of 4 · Sat 17 Oct · mirrors Agent Clients", inner, h=3440, top=top))
