"""Money: how much Mukasa owes them, the day it comes, and the proof. Run: python3 money.py"""
import sys, types
import kit as k, day, handoffs
from kit import n, mono, txt, row, col, grow, tile, pill, card, chip, ic, av
from kit import NAVY, NAVY2, NAVY3, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, BADBG, MINT, AMBER, MF
try: import scores                                                  # the lead's; until it exists the mark stays in the card
except ImportError: sys.modules["scores"] = types.SimpleNamespace(panel=lambda f: "<!--SCORES-->")

B, L, H = day.BILL, day.LEFT, {h[0]: h for h in handoffs.H}
ACC = {"Cash": "cash", "Mobile": "phone", "Bank": "bank"}
PAY_DAY, PAY_TIME, PAY_ACC = day.PAY_AT
TODAY, T1, T2 = "Sat 17 Oct", "15:00", "15:01"
TXN = "FT26297841"                                                  # sample bank reference: not in day.py
FIXED = 72                                                          # hand-off 20: Corrected · Bill 2207 · 2,736,000
OWINO = dict(name="Owino Plumbing", bill="Bill 118", item="PVC pipe", qty=16, price=28_000, due="Tue 20 Oct", never=1)   # Accounts day.PAY
FEE = ("September", 20_000)                                         # sample commission: not in day.py
k.akit.PEOPLE["OP"] = (*k.NS, OWINO["name"], "Supplier")
sold, shelf = L["sold"], L["left"] - L["sold"]
due4, still = sold * L["price"], shelf * L["price"]
taken, next_bill = OWINO["never"] * OWINO["price"], OWINO["qty"] * OWINO["price"]
short = lambda d: d.split(" ", 1)[1]                                # "Sat 24 Oct" -> "24 Oct"
dom = lambda d: int(d.split()[1])
assert day.owed == B["qty"] * B["price"] and n(day.owed) in H[19][5][2] and n(day.owed) in H[21][5][2] and B["due"] in H[19][5][2]
assert n(FIXED * B["price"]) in H[20][5][2] and n(due4) in H[23][5][2] and sold + shelf == L["left"]
assert n(taken) in H[22][5][2] and next_bill == 448_000 and dom(B["due"]) - dom(TODAY) == B["days"] and dom(B["due"]) - dom(B["came"]) == B["terms"]
assert PAY_DAY == B["due"]
LATE = "Tue 27 Oct"                                                 # the panel that shows the word "late 3 days"
k.akit.I["wbarrow"] = '<path d="M3 6h13l-2.500 8H7z"/><path d="M13.500 14L22 9M15.500 13l1.500 7"/><circle cx="7" cy="18" r="2.500"/>'
OCT = day.MONTHS[-1][1]


# ── parts only this board has ────────────────────────────────────────────────
def days(start, end, word, today=TODAY):
    """Day cells from the start to the day it is paid: gone, today, still to come. The money sits on its day; late days follow it."""
    a, t, b = dom(start), dom(today), dom(end)
    late = "".join(f'<span style="flex: 1; height: 22px; border-radius: 6px; background: {AMBER}"></span>' for _ in range(b, t))
    c = AMBER if late else MINT
    cell = lambda d: "#8FA0CC" if d < t else "#fff" if d == t else "rgba(255,255,255,.14)"
    out = "".join(f'<span style="flex: 1; height: 22px; border-radius: 6px; background: {cell(d)}"></span>' for d in range(a, b))
    pos = (t - a + .5) / (b - a) * 100
    return col(row(out, f'<span style="width: 32px; height: 32px; flex: none; border-radius: 10px; background: {c}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic("coins", 18)}</span>', late, gap=4),
               f'<div style="position: relative; height: 16px; font-size: 12px; font-weight: 600; color: {ON}"><span style="position: absolute; left: 0">{word} {short(start)}</span>{"" if late else f'<span style="position: absolute; left: calc((100% - 36px) * {pos / 100:.4f}); transform: translateX(-50%); color: #fff; font-weight: 700">today</span>'}<span style="position: absolute; right: 0; color: {c}; font-weight: 700">{"today" if late else short(end)}</span></div>', gap=6)


def owed_hero(who, amount, due, start, word, today=TODAY, extra=""):
    left = dom(due) - dom(today)
    c = AMBER if left < 0 else MINT
    return k.hero(k.hello("Money", today, "Live", who),
                  col(k.over("Mukasa owes you"), k.big(n(amount), 42), gap=2),
                  row(row(ic("calendar", 22, 2, c), txt(due, 22, 700, "#fff"), gap=10), txt(f"late {-left} days" if left < 0 else f"in {left} days", 15, 700, c), extra="justify-content: space-between"),
                  days(start, due, word, today), extra=extra)


def track(steps, dark=True):
    """Where it is: [(icon, word, when, done | now | next)]. A line is green once both its ends are done."""
    c = {"done": (("rgba(111,220,176,.18)", MINT) if dark else (GOODBG, GOOD)), "now": (AMBER, NAVY), "next": ("transparent", ON if dark else FAINT)}
    out = ""
    for i, (icon, w, when, st) in enumerate(steps):
        bg, fg = c[st]
        ring = f"border: 1.5px solid {('rgba(255,255,255,.3)' if dark else DASH)};" if st == "next" else ""
        ln = f'<span style="position: absolute; top: 17px; right: calc(50% + 21px); width: calc(100% - 42px); height: 2px; background: {(MINT if dark else GOOD) if st == "done" else ("rgba(255,255,255,.2)" if dark else LINE)}"></span>' if i else ""
        wc = (AMBER if dark else WARN) if st == "now" else ("#fff" if dark else INK) if st == "done" else (ON if dark else SOFT)
        out += (f'<div style="flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px">{ln}<span style="width: 36px; height: 36px; box-sizing: border-box; border-radius: 999px; {ring} background: {bg}; color: {fg}; display: flex; align-items: center; justify-content: center; margin-bottom: 4px">{ic("check" if st == "done" else icon, 18, 2.4 if st == "done" else 2)}</span>'
                f'{txt(w, 12, 700, wc, "white-space: nowrap")}{mono(when, 12, 500, ON if dark else SOFT)}</div>')
    return f'<div style="display: flex">{out}</div>'


def navy_sheet(*c):
    """A sheet whose top is the hero (Agent Track)."""
    return (f'<div style="height: 60px; background: {NAVY3}"></div><div style="margin-top: -28px; background: {NAVY}; color: #fff; border-radius: 26px 26px 28px 28px; padding: 10px 18px 18px; display: flex; flex-direction: column; gap: 14px">'
            f'<span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.25); align-self: center"></span>{"".join(c)}</div>')


def why(who, reasons, words="", state="", pick=0, foot="", close=True):
    """Not right, open: each fact they can dispute is a button; one tap sends it to the one who can fix it."""
    out = ""
    for i, (icon, w, v) in enumerate(reasons):
        on = i == pick and state in ("pressed", "sending", "kept")
        dim = state == "off" or (state in ("sending", "kept") and not on)
        bg, fg, vc, bd = ("#fff", NAVY, SOFT, "#fff") if on else ("transparent", ON, ON, "rgba(255,255,255,.16)") if dim else ("rgba(255,255,255,.1)", "#fff", ON, "rgba(255,255,255,.34)")
        ex = "transform: scale(.97); box-shadow: 0 0 0 4px rgba(255,255,255,.22);" if on and state == "pressed" else ""
        out += (f'<button type="button"{" disabled" if state in ("off", "sending") else ""} style="min-width: 0; height: 62px; box-sizing: border-box; border: 1.5px solid {bd}; border-radius: 16px; background: {bg}; color: {fg}; padding: 0 8px 0 11px; display: flex; align-items: center; gap: 9px; text-align: left; {ex}">'
                f'{ic("spin" if on and state == "sending" else icon, 20)}<span style="min-width: 0; display: flex; flex-direction: column; gap: 2px">{txt(w, 15, 700, fg, "white-space: nowrap")}{mono(v, 12, 500, vc) if any(ch.isdigit() for ch in v[:1]) or v == TXN else txt(v, 12, 600, vc, "white-space: nowrap")}</span></button>')
    x = k.round_btn("down", "dark", label="Close") if close else ""
    return k.dock(row(av(who, 40, "rgba(255,255,255,.3)"), grow(txt("Not right?", 18, 700, "#fff"), k.told(who_name(who), words or "Not right", True)), x, gap=12),
                  f'<div style="display: grid; grid-template-columns: {1.25 if reasons is WHY_PAID else 1}fr 1fr; gap: 8px">{out}</div>', foot, inline=not close)


who_name = lambda w: k.PEOPLE[w][2]
WHY_BILL = [("scale", "How many", f'{B["qty"]} pcs'), ("tag", "Price", n(B["price"])), ("calendar", "Day", B["due"]), ("box", "Item", B["item"])]
WHY_PAID = [("bank", "Not in the bank", TXN), ("coins", "How much", n(day.owed))]
WHY_CASH = [("coins", "How much", n(day.pick_paid)), ("scale", "How many", f'{day.PICK["ready"]} pcs')]
WHY_LEFT = [("shop", "Sold", str(sold)), ("box", "On the shelf", str(shelf)), ("tag", "Price", n(L["price"])), ("calendar", "Day", L["due"])]
not_right = f'<button type="button" style="width: 100%; height: 52px; box-sizing: border-box; border: 1.5px solid {NAVY}; border-radius: 999px; background: #fff; color: {INK}; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px">{ic("alert", 18)}Not right</button>'


def bill_row(right="", chips="", icon=None, tone="warn"):
    """The bill as a row, led by the day it is paid."""
    wd, d, m = B["due"].split()
    lead = icon or f'<span style="width: 44px; height: 48px; flex: none; border-radius: 12px; background: {TILE}; display: flex; flex-direction: column; align-items: center; justify-content: center">{mono(d, 17, 600)}{txt(m, 12, 600, SOFT)}</span>'
    sub = txt(f'{B["item"]} · {B["qty"]}', 13, 600, SOFT, "white-space: nowrap")
    return card(row(lead, grow(txt(f'Bill {B["no"]}', 15, 700), sub, chips and f'<div style="margin-top: 4px">{chips}</div>'), right or row(mono(n(day.owed), 16, 600), ic("chev", 18, 2, SOFT), gap=6), gap=12), pad="9px 12px")


def months():
    """Paid to them by month; this month is solid and named."""
    top = max(v for _, v in day.MONTHS); last = len(day.MONTHS) - 1
    b = "".join(f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; height: 92px">{mono(f"{v / 1e6:.1f}M", 12, 600, INK if i == last else SOFT)}<span style="width: 100%; height: {v / top * 50:.0f}px; border-radius: 7px; background: {GOOD if i == last else "#D9D4CA"}"></span>{txt(m, 12, 700 if i == last else 600, INK if i == last else SOFT)}</div>' for i, (m, v) in enumerate(day.MONTHS))
    a, of = day.ONTIME
    cells = "".join(f'<span style="flex: 1; height: 10px; border-radius: 4px; background: {GOOD if i < a else AMBER}"></span>' for i in range(of))
    return card(row(txt("Paid in October", 14, 700, SOFT), row(mono(n(OCT), 18, 600, GOOD), ic("chev", 18, 2, SOFT), gap=6), extra="justify-content: space-between"),
                f'<div style="display: flex; gap: 8px; margin-top: 6px">{b}</div>',
                f'<div style="border-top: 1px solid {LINE}; margin-top: 10px; padding-top: 10px">{row(txt("On time", 13, 700), row(cells, gap=3, extra="flex: 1"), mono(f"{a} of {of}", 13, 600), gap=10)}</div>', pad="10px 12px")


def paid_row(p):
    d, v, acc, who, what = p
    when = f'<b style="color: {GOOD}">Today</b>' if d == TODAY else short(d)
    face = row(av("DO" if who == "Denis" else "EA", 18), txt(who, 12, 600, SOFT), gap=5)
    return row(tile(ACC[acc], "good"), grow(txt(acc, 15, 700), f'<span style="font-size: 12px; font-weight: 600; color: {SOFT}; white-space: nowrap">{when} · {what}</span>'), col(mono(n(v), 15, 600), face, gap=3, extra="align-items: flex-end"), gap=12, extra="min-height: 42px")


# ── the four phones ──────────────────────────────────────────────────────────
p1 = k.phone(owed_hero("NS", day.owed, B["due"], B["came"], "Came"),
             k.body(bill_row(), months(), k.rows_card([paid_row(p) for p in day.PAID[:2]]), gap=8), k.tabbar("Money"))

paper = card(row(grow(txt("Namanve Sheets", 16, 700), txt(f"For {day.SHOP}", 12, 600, SOFT)), col(txt("Came", 12, 600, SOFT), mono(B["came"], 13, 600), gap=2, extra="align-items: flex-end")),
             f'<div style="margin-top: 12px; padding: 12px 0; border-top: 1px solid {LINE}">{row(tile(B["icon"], "plain", 40), grow(txt(B["item"], 15, 700), mono(f"{B['qty']} × {n(B['price'])}", 13, 500, SOFT)), mono(n(B["qty"] * B["price"]), 15, 600), gap=12)}</div>',
             f'<div style="border-top: 2px solid {INK}; padding: 10px 0 12px">{row(txt("Total", 15, 700), mono(n(day.owed), 20), extra="justify-content: space-between")}</div>',
             f'<div style="background: {GOODBG}; color: {GOOD}; border-radius: 12px; padding: 8px 10px">{row(av("MK", 28, "#fff"), txt("Musa counted", 14, 700, GOOD, "flex: 1"), mono(B["qty"], 17, 600, GOOD), chip("Agrees", "good", "check"), gap=8)}</div>', pad="14px")
strip2 = k.strip(f'Bill {B["no"]}', "From Esther · Accounts", av("EA", 40, "rgba(255,255,255,.3)"), dark=True, close="back")
p2 = k.phone(navy_sheet(strip2, row(k.big(n(day.owed), 30), f'<span style="height: 28px; padding: 0 11px; border-radius: 999px; background: {MINT}; color: {NAVY}; font-size: 13px; font-weight: 700; display: flex; align-items: center; white-space: nowrap">in {B["days"]} days</span>', extra="justify-content: space-between"),
                        track([("truck", "Came", short(B["came"]), "done"), ("check", "Checked in", str(B["qty"]), "done"), ("calendar", "Due", short(B["due"]), "now"), ("coins", "Paid", "—", "next")])),
             k.body(paper), why("EA", WHY_BILL))

tick = f'<span style="width: 68px; height: 68px; border-radius: 999px; background: {MINT}; color: {NAVY}; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 8px rgba(111,220,176,.16)">{ic("check", 34, 3)}</span>'
fact = lambda lead, label, value, right="": row(lead, grow(txt(label, 12, 600, SOFT), value), right, gap=12, extra="min-height: 44px")
nil = card(row(grow(txt("Mukasa owes you", 12, 600, SOFT), row(mono(n(day.owed), 15, 500, SOFT, "text-decoration: line-through"), ic("chev", 16, 2, SOFT), mono("0", 24, 600, GOOD), gap=8)), chip("On time", "good", "check")), pad="10px 14px")
octo = card(row(txt("Paid in October", 14, 700, SOFT), mono(n(OCT + day.owed), 17, 600), extra="justify-content: space-between; min-height: 24px"),
            f'<div style="margin-top: 8px">{k.bar([(OCT / (OCT + day.owed), "#9DB9AB"), (day.owed / (OCT + day.owed), GOOD)], 10)}</div>',
            row(mono(n(OCT), 12, 500, SOFT), mono(n(day.owed, True), 12, 600, GOOD), extra="justify-content: space-between; margin-top: 5px"), pad="10px 14px")
p3 = k.phone(navy_sheet(row(k.round_btn("x", "dark"), txt(f"{PAY_DAY} · {PAY_TIME}", 13, 600, ON), extra="justify-content: space-between"),
                        col(tick, txt("Paid", 22, 700, MINT, "margin-top: 10px"), k.big(n(day.owed), 40), gap=2, extra="align-items: center; margin-top: -30px; padding-bottom: 6px")),
             k.body(k.rows_card([fact(av("EA", 40), "From", txt("Esther · Accounts", 15, 700)),
                                 fact(tile(ACC[PAY_ACC], "good"), "Transaction ID", mono(TXN, 16), pill("Copy", "soft")),
                                 fact(tile("bill"), f'{B["item"]} · {B["qty"]}', txt(f'Bill {B["no"]}', 15, 700), row(ic("chev", 18, 2, SOFT)))]), nil, octo, gap=10),
             f'<div style="position: absolute; left: 16px; right: 16px; bottom: 20px">{not_right}</div>')


def units():
    """One cell per thing left: sold is green with a tick, on the shelf is outlined."""
    c = lambda s: (f'<span style="position: relative; height: 46px; box-sizing: border-box; border-radius: 12px; {"background: " + GOODBG + "; color: " + GOOD if s else "background: #fff; border: 1.5px solid " + DASH + "; color: " + SOFT}; display: flex; align-items: center; justify-content: center">{ic("wbarrow", 24)}'
                   + (f'<span style="position: absolute; top: -4px; right: -4px; width: 18px; height: 18px; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 11, 3.4)}</span>' if s else "") + '</span>')
    return f'<div style="display: grid; grid-template-columns: repeat(5,1fr); gap: 8px">{"".join(c(i < sold) for i in range(L["left"]))}</div>'


def side_of(label, num, of, value, c, bg):
    return f'<div style="flex: 1; min-width: 0; background: {bg}; border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px">{row(mono(num, 24, 600, c), txt(label, 14, 700, c), gap=8, a="baseline")}{mono(of, 12, 500, SOFT)}{mono(value, 16, 600, c)}</div>'


goods = card(row(tile("wbarrow", "plain", 44), grow(txt(L["item"], 16, 700), txt(f'Left with Mukasa · {short(L["since"])}', 13, 600, SOFT)), mono(L["left"], 24, 600), gap=12),
             f'<div style="margin: 14px 0 12px">{units()}</div>',
             row(side_of("sold", sold, f'× {n(L["price"])}', n(due4), GOOD, GOODBG), side_of("on the shelf", shelf, f'× {n(L["price"])}', n(still), INK, TILE), gap=8, a="stretch"),
             f'<div style="margin-top: 12px">{row(av("MK", 28), txt("Musa counted", 14, 700, INK, "flex: 1"), mono(short(L["counted"]), 12, 500, SOFT), chip(f"{shelf} · agrees", "good", "check"), gap=8)}</div>', pad="14px")
p4 = k.phone(owed_hero("KF", due4, L["due"], L["counted"], "Counted"), k.body(goods, not_right, gap=12), k.tabbar("Money"))


# ── beside the phones ────────────────────────────────────────────────────────
def piece(label, note, *inner):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


def ledger(*rows):
    return card(*(f'<div style="{"border-top: " + ("2px solid " + INK if last else "1px solid " + LINE) if i else ""}">{row(lead, grow(txt(t, 15, 700, c), mono(s, 12, 500, SOFT)), mono(v, 17 if last else 15, 600, c), gap=12, extra="min-height: 58px")}</div>' for i, (lead, t, s, v, c, last) in enumerate(rows)), pad="2px 12px")


was, now = n(day.owed), n(FIXED * B["price"])
answer = lambda word, tone, *r: card(row(av("EA", 40), grow(txt(word, 16, 700, tone), mono("Esther · Accounts", 12, 500, SOFT)), *r, gap=12), pad="10px 12px")
fixed = card(*(row(txt(w, 13, 600, SOFT, "flex: 1"), mono(a, 14, 500, SOFT, "text-decoration: line-through"), mono(b, 17, 600, GOOD), gap=10, extra="min-height: 30px") for w, a, b in [("How many", B["qty"], FIXED), ("Mukasa owes you", was, now)]), pad="8px 12px")
side = col('<div style="width: 360px; height: 440px; box-sizing: border-box; background: #fff; border: 1px solid ' + LINE + '; border-radius: 16px; padding: 16px"><!--SCORES--></div>',
           piece("2 · Esther answers · one of two", "hand-off 20 · 0 taps", answer("Corrected", GOOD), fixed, answer("Kept as it was", INK, mono(was, 16, 600))),
           piece("3 · Not right, on a payment", "hand-off 21 · the same two taps", why("EA", WHY_PAID, close=False)),
           piece("1 · Not right, on cash at the stall", "hand-off 9 · Denis paid it, so Denis hears", card(paid_row(day.PAID[0]), pad="10px 12px"), why("DO", WHY_CASH, close=False)),
           piece("1 · Taken off · Owino's app", "hand-off 22", ledger((tile("bill"), OWINO["bill"], f'{OWINO["item"]} · {OWINO["qty"]}', n(next_bill), INK, False), (tile("minus", "warn"), "Taken off", f'{OWINO["never"]} never came', n(-taken), WARN, False), (tile("calendar", "good"), "You get", OWINO["due"], n(next_bill - taken), INK, True))),
           piece("1 · Commission · only if they pay one", "hand-off 24 · one line, no push", ledger((tile("coins"), "Commission", f"{FEE[0]} · you pay Mukasa", n(FEE[1]), INK, False))),
           piece("1 · Late", "amber only when it is late", owed_hero("NS", day.owed, B["due"], B["came"], "Came", LATE, "border-radius: 20px")),
           piece("1 · Nothing owed · after phone 3", "paid in full",
                 k.hero(k.hello("Money", PAY_DAY), col(k.over("Mukasa owes you"), k.big("0", 42), gap=2),
                        row(row(ic("check", 22, 2.6, MINT), txt("Paid today", 20, 700, "#fff"), gap=10), row(ic(ACC[PAY_ACC], 18, 2, ON), mono(n(day.owed), 15, 600, MINT), gap=6), extra="justify-content: space-between"), extra="border-radius: 20px")), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 10px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


def eight(reasons, words, subject, nothing, t, pay):
    """subject(chips) is the row the question is about; words are what Esther reads."""
    d = lambda **a: why("EA", reasons, close=False, **a)
    say = f"Not right · {words}"
    nxt = card(track([("alert", "Not right", t, "done"), ("eye", "With Esther", "now", "now"), ("check", "Answer", "—", "next")], False), pad="12px 8px")
    keep = chip("Not sent yet", "warn", "clock")
    return k.states({
        "default": d(), "pressed": d(state="pressed"),
        "disabled": subject(chip("With Esther", "warn", "clock")) + d(state="off", words=say),
        "sending": d(state="sending", words="Sending"),
        "success": k.toast(f'Not right sent<br>{k.told("Esther", words, True, True)}') + subject(chip(say, "warn")) + nxt,
        "error": k.banner("Not sent. Esther has nothing", "", "bad", "alert") + d(state="kept", foot=k.white_btn("Try again", "retry")),
        "offline": k.banner("Not sent yet", "Kept on this phone", "warn", "wifi") + subject(keep) + row(txt(say, 14, 700, INK, "flex: 1"), pill("Undo", "line", "undo"), extra="padding: 0 4px"),
        "empty": nothing}, {"default": pay, "pressed": "one tap sends it", "disabled": "asked already · Esther has it", "sending": "the reason holds its place", "success": "10 s to undo · then her answer comes here", "error": "the reason is kept", "offline": "sends itself when signal is back", "empty": "nothing to question"})


def left_row(c): return card(k.line(tile("wbarrow"), L["item"], f"{sold} sold · {shelf} on the shelf", mono(n(due4), 15, 600), SOFT, c), pad="9px 12px")


s1 = eight(WHY_BILL, "how many", lambda c: bill_row(mono(n(day.owed), 15, 600), c), k.empty("wallet", "Mukasa owes you 0", f"Paid {PAY_DAY}"), T2, "open · the bill · Not right · why")
s2 = eight(WHY_LEFT, f"sold {sold}", left_row, k.empty("box", "No goods left with Mukasa"), T2, "open · Not right · why")
assert f"sold {sold}" in H[23][8][3] and "how many" in H[19][8][3] and "not in the bank" in H[21][8][3]

b = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
paid, bill = b("paid"), b("bill")
phones = row(k.page(1, "Money", f"{TODAY} {T1}", p1, f"When am I paid? {paid[0]} → {paid[1]}"),
             k.page(2, f'Bill {B["no"]} · Not right', T2, p2, f"A bill is not right {bill[0]} → {bill[1]}"),
             k.page(3, "Paid", f"{PAY_DAY} {PAY_TIME}", p3, "opens from the push · 0 to answer"),
             k.page(4, "Goods left · Katwe's app", f"{TODAY} {T1}", p4, f"When am I paid? {paid[0]} → {paid[1]}"), gap=40, a="flex-start")
main = col(phones, title("1 · 2 · 3", "Not right · one reason, one tap, to Esther"), s1, title("4", "Not right · goods left with Mukasa"), s2, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *b(x)) for x in ("paid", "bill")])
top = col(k.ids("Comes in", [(9, "Paid · Cash"), (19, "Bill recorded"), (20, "Corrected"), (21, "Paid"), (22, "Taken off"), (23, "Goods left"), (24, "Commission")], "in"),
          k.ids("Goes back", [(9, "Paid 2,128,000".replace("2,128,000", n(day.pick_paid))), (19, "How many"), (21, "Not in the bank"), (22, f"Taken off {n(taken)}"), (23, f"Sold {sold}")], "out"), gap=8, extra="align-items: flex-end")
if __name__ == "__main__":
    print(k.board("Money", "Money", f"supplier.html · tab 3 of 3 · {TODAY} to {PAY_DAY} · mirrors Agent Money", row(main, side, gap=40, a="flex-start") + bars, h=2890, top=top))
