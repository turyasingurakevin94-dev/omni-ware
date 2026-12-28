"""Money: how much Mukasa owes them, the day it comes, and the proof. Run: python3 money.py"""
import sys, types
import kit as k, day, handoffs, parts as pt, why
from kit import n, mono, txt, row, col, grow, tile, pill, card, chip, ic, av
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, BADBG, MINT, AMBER, MF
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
due4 = sold * L["price"]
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


def owed_hero(who, amount, due, start, word, today=TODAY, extra="", foot=""):
    left = dom(due) - dom(today)
    c = AMBER if left < 0 else MINT
    return k.hero(k.hello("Money", today, "Live", who),
                  col(k.over("Mukasa owes you"), k.big(n(amount), 42), gap=2),
                  row(row(ic("calendar", 22, 2, c), txt(due, 22, 700, "#fff"), gap=10), txt(f"late {-left} days" if left < 0 else f"in {left} days", 15, 700, c), extra="justify-content: space-between"),
                  days(start, due, word, today), foot, extra=extra)


def low_sheet(back, top, hero, *rest):
    """A sheet no taller than what it says, over the dimmed page it opened from. Its top is the hero (Agent Track)."""
    return (f'{back}<div style="position: absolute; inset: 0; background: rgba(22,28,48,.62)"></div><div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {k.BG}; border-radius: 26px 26px 0 0; box-shadow: 0 -8px 24px rgba(10,14,30,.35)">'
            f'<div style="background: {NAVY}; color: #fff; border-radius: 26px 26px 28px 28px; padding: 10px 18px 18px; display: flex; flex-direction: column; gap: 14px"><span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.25); align-self: center"></span>{"".join(hero)}</div>{"".join(rest)}</div>')


WHY_PAID = why.paid(TXN, day.owed)


def bill_row(right="", chips="", icon=None, tone="warn"):
    """The bill as a row, led by the day it is paid."""
    wd, d, m = B["due"].split()
    lead = icon or f'<span style="width: 44px; height: 48px; flex: none; border-radius: 12px; background: {TILE}; display: flex; flex-direction: column; align-items: center; justify-content: center">{mono(d, 17, 600)}{txt(m, 12, 600, SOFT)}</span>'
    sub = txt(f'{B["item"]} · {B["qty"]}', 13, 600, SOFT, "white-space: nowrap")
    return card(row(lead, grow(txt(f'Bill {B["no"]}', 15, 700), sub, chips and f'<div style="margin-top: 4px">{chips}</div>'), right or row(mono(n(day.owed), 16, 600), ic("chev", 18, 2, SOFT), gap=6), gap=12), pad="9px 12px")


def months():
    """Paid to them by month, small: this month is solid and named."""
    top = max(v for _, v in day.MONTHS); last = len(day.MONTHS) - 1
    b = "".join(f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px; height: 50px"><span style="width: 100%; height: {v / top * 30:.0f}px; border-radius: 5px; background: {GOOD if i == last else "#D9D4CA"}"></span>{txt(m, 12, 700 if i == last else 600, INK if i == last else SOFT, "line-height: 15px")}</div>' for i, (m, v) in enumerate(day.MONTHS))
    return card(row(col(txt("October", 13, 600, SOFT), mono(n(OCT), 17, 600, GOOD), gap=1), f'<div style="flex: 1; display: flex; gap: 6px">{b}</div>', gap=16), pad="9px 14px")


def paid_row(p, chev=True):
    """How it was paid and by whom, when and for what; opens to its proof and its Not right."""
    d, v, acc, who, what = p
    when = f'<b style="color: {GOOD}">Today</b>' if d == TODAY else short(d)
    return row(tile(ACC[acc], "good"), grow(txt(f"{acc} · {who}", 15, 700), txt(f"{when} · {what.split(' · ')[0]}", 12, 600, SOFT, "white-space: nowrap")), mono(n(v), 15, 600), ic("chev", 18, 2, SOFT) if chev else "", gap=10, extra="min-height: 44px")


# ── the four phones ──────────────────────────────────────────────────────────
into_bill = (f'<button type="button" style="width: 100%; height: 52px; box-sizing: border-box; border: 0; border-radius: 14px; background: rgba(255,255,255,.1); color: #fff; padding: 0 12px; display: flex; align-items: center; gap: 10px; text-align: left">{ic("bill", 20, 2, ON)}'
             f'<span style="flex: 1; font-size: 15px; font-weight: 700">Bill {B["no"]}</span>{txt(f"{B['item']} · {B['qty']}", 13, 600, ON)}{ic("chev", 18, 2, ON)}</button>')
money_page = owed_hero("NS", day.owed, B["due"], B["came"], "Came", foot=into_bill)
p1 = k.phone(money_page, k.body(k.sec("Paid to you"), k.rows_card([paid_row(p) for p in day.PAID]), months(), gap=8), k.tabbar("Money"))

BILL_CHAIN = [("Bill recorded", "bill"), ("Due", "calendar"), ("Paid", "coins")]


def same(a, b):
    """The proof: how many on the bill, how many were counted, and the sign between them."""
    def t(word, sub, lead, left=14):
        return f'<div style="flex: 1; min-width: 0; background: {TILE}; border-radius: 14px; padding: 12px 8px 12px {left}px; display: flex; flex-direction: column; gap: 4px">{row(lead, txt(word, 13, 700, SOFT), gap=6, extra="height: 26px")}{mono(sub, 30)}{txt("pcs", 12, 600, SOFT)}</div>'
    assert a == b
    return row(t("On the bill", a, ic("bill", 18, 2, SOFT)), f'<span style="width: 36px; height: 36px; margin: 0 -14px; z-index: 1; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; box-shadow: 0 0 0 4px #fff; display: flex; align-items: center; justify-content: center">{mono("=", 20, 600, "#fff")}</span>', t("Checked in", b, ic("shop", 18, 2, SOFT), 28), gap=0, extra="position: relative")


paper = card(row(tile(B["icon"], "plain", 48), grow(txt(B["item"], 17, 700), txt(f"For {day.SHOP}", 13, 600, SOFT)), col(mono(n(B["price"]), 17), txt("each", 12, 600, SOFT), gap=1, extra="align-items: flex-end"), gap=12),
             f'<div style="margin: 14px 0 12px">{same(B["qty"], B["qty"])}</div>',
             row(av("MK", 32), txt("Musa counted", 14, 700, INK, "flex: 1"), txt(B["came"], 13, 600, SOFT), gap=10), pad="14px")
strip2 = k.strip(f'Bill {B["no"]}', "", av("EA", 40, "rgba(255,255,255,.3)"), dark=True, close="back").replace(f'Bill {B["no"]}</span>', f'Bill {B["no"]}</span>' + txt("Bill recorded · Esther", 13, 600, ON), 1)
p2 = k.phone(low_sheet(money_page, 158, (strip2, row(k.big(n(day.owed), 30), f'<span style="height: 28px; padding: 0 11px; border-radius: 999px; background: {MINT}; color: {NAVY}; font-size: 13px; font-weight: 700; display: flex; align-items: center; white-space: nowrap">in {B["days"]} days</span>', extra="justify-content: space-between"),
                        pt.steps(1, 1, (short(B["came"]), short(B["due"])), dark=True, chain=BILL_CHAIN)),
             k.body(paper, why.quiet(), gap=8)))

tick = f'<span style="width: 68px; height: 68px; border-radius: 999px; background: {MINT}; color: {NAVY}; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 8px rgba(111,220,176,.16)">{ic("check", 34, 3)}</span>'
fact = lambda lead, label, value, right="": row(lead, grow(txt(label, 12, 600, SOFT), value), right, gap=12, extra="min-height: 44px")
nil = card(row(grow(txt("Mukasa owes you", 12, 600, SOFT), row(mono(n(day.owed), 15, 500, SOFT, "text-decoration: line-through"), ic("chev", 16, 2, SOFT), mono("0", 24, 600, GOOD), gap=8)), chip("On time", "good", "check")), pad="10px 14px")
by = f'<span style="height: 30px; padding: 0 11px 0 9px; border-radius: 999px; background: rgba(255,255,255,.12); color: #fff; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px">{ic(ACC[PAY_ACC], 16)}{PAY_ACC}</span>'
ZERO = lambda extra="": k.hero(k.hello("Money", PAY_DAY), col(k.over("Mukasa owes you"), k.big("0", 42), gap=2),
                               row(row(ic("check", 22, 2.6, MINT), txt("Paid today", 20, 700, "#fff"), gap=10), row(ic(ACC[PAY_ACC], 18, 2, ON), mono(n(day.owed), 15, 600, MINT), gap=6), extra="justify-content: space-between"), extra=extra)
p3 = k.phone(low_sheet(ZERO(), 72, (row(k.round_btn("x", "dark"), txt(f'Bill {B["no"]}', 18, 700, "#fff"), gap=12),
                        col(tick, txt("Paid", 24, 700, MINT, "margin-top: 14px"), row(k.big(n(day.owed), 34), by, gap=10), txt(f"{PAY_DAY} · {PAY_TIME}", 14, 600, ON, "margin-top: 4px"), gap=4, extra="align-items: center; padding: 10px 0 8px")),
             k.body(k.rows_card([fact(av("EA", 40), "From", txt("Esther · Accounts", 15, 700)),
                                 fact(tile(ACC[PAY_ACC], "good"), "Transaction ID", mono(TXN, 16), pill("Copy", "soft")),
                                 fact(tile(B["icon"]), f'Bill {B["no"]}', txt(f'{B["item"]} · {B["qty"]}', 15, 700), row(ic("chev", 18, 2, SOFT)))]), nil, why.quiet(), gap=8)))


def units():
    """One cell per thing left: sold is a filled tile, what is left is outlined."""
    c = lambda s: f'<span style="height: 54px; box-sizing: border-box; border-radius: 12px; {"background: " + GOOD + "; color: #fff" if s else "background: #fff; border: 1.5px solid " + DASH + "; color: " + SOFT}; display: flex; align-items: center; justify-content: center">{ic("wbarrow", 26)}</span>'
    return f'<div style="display: grid; grid-template-columns: repeat(5,1fr); gap: 8px">{"".join(c(i < sold) for i in range(L["left"]))}</div>'


goods = card(row(tile("wbarrow", "plain", 44), grow(txt(L["item"], 16, 700), txt(f'Since {short(L["since"])}', 13, 600, SOFT)), mono(L["left"], 24, 600), gap=12),
             f'<div style="margin: 14px 0 12px">{units()}</div>',
             f'<div style="border-top: 1px solid {LINE}; padding-top: 11px">{row(av("MK", 40), grow(row(txt(f"{sold} sold", 16, 700, GOOD), txt(f"· {shelf} left", 16, 700), gap=5), txt(f'Musa counted · {short(L["counted"])}', 13, 600, SOFT)), mono(f"{sold} × {n(L['price'])}", 14, 600), gap=10)}</div>', pad="14px")
p4 = k.phone(owed_hero("KF", due4, L["due"], L["counted"], "Counted"), k.body(k.sec("Goods left with Mukasa"), goods, why.quiet(), gap=8), k.tabbar("Money"))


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
           piece("2 · Not right, open", "hand-off 19 · one tap sends it", why.panel("EA", why.BILL, inline=True)),
           piece("3 · Not right, on a payment", "hand-off 21 · one tap sends it", why.panel("EA", WHY_PAID, inline=True)),
           piece("1 · Not right, on cash at the stall", "hand-off 9 · Denis paid it, so Denis hears", card(paid_row(day.PAID[0], False), pad="10px 12px"), why.panel("DO", why.CASH, inline=True)),
           piece("1 · Taken off · Owino's app", "hand-off 22", ledger((tile("bill"), OWINO["bill"], f'{OWINO["item"]} · {OWINO["qty"]}', n(next_bill), INK, False), (tile("minus", "warn"), "Taken off", f'{OWINO["never"]} {OWINO["item"]} never came', n(-taken), WARN, False), (tile("calendar", "good"), "Mukasa owes you", OWINO["due"], n(next_bill - taken), INK, True))),
           piece("1 · Commission · only if they pay one", "hand-off 24 · one line, no push", ledger((tile("minus", "warn"), "Commission", f"{FEE[0]} · you pay Mukasa", n(-FEE[1]), WARN, False))),
           piece("1 · Late", "amber only when it is late", owed_hero("NS", day.owed, B["due"], B["came"], "Came", LATE, "border-radius: 20px")), gap=18, extra="padding-top: 23px")


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 10px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


def eight(reasons, subject, nothing, pay):
    """subject(chips, right) is the row the question is about."""
    d = lambda state="": why.panel("EA", reasons, state, inline=True)
    say = why.says(reasons)
    nxt = card(pt.steps(1, 1, (T2, "now"), chain=[("Not right", "alert"), ("With Esther", "clock"), ("Answer", "chat")]), pad="12px 8px")
    return k.states({
        "default": d(), "pressed": d("pressed"), "disabled": subject(chip("With Esther", "warn", "clock")) + d("off"), "sending": d("sending"),
        "success": pt.done("Sent", "Esther") + subject(chip(say, "warn")) + nxt, "error": pt.error() + d("kept"),
        "offline": pt.offline() + subject(chip(say, "warn", "clock"), pill("Undo", "line", "undo")),
        "empty": nothing}, {"default": pay, "pressed": "the tile says who gets it, and the words", "disabled": "asked already · Esther has it", "sending": "the reason holds its place", "success": "10 s to undo · her answer comes here", "error": "the reason is kept", "offline": "kept on this phone", "empty": "nothing to question"})


def left_row(c, right=""): return card(k.line(tile("wbarrow"), L["item"], f"{sold} sold · {shelf} left", right or mono(n(due4), 15, 600), SOFT, c), pad="9px 12px")


s1 = eight(why.BILL, lambda c, right="": bill_row(right or mono(n(day.owed), 15, 600), c), ZERO("border-radius: 20px"), "open · the bill · Not right · why")
s2 = eight(why.LEFT, left_row, k.empty("box", "No goods left with Mukasa"), "open · Not right · why")
assert why.LEFT[0][3] in H[23][8][3] and why.BILL[0][3] in H[19][8][3] and WHY_PAID[0][3] in H[21][8][3]

b = lambda key: (handoffs.cheapest(handoffs.B[key]), sum(handoffs.B[key][5]))
paid, bill = b("paid"), b("bill")
phones = row(k.page(1, "Money", f"{TODAY} {T1}", p1, f"When am I paid? {paid[0]} → {paid[1]}"),
             k.page(2, f'Bill {B["no"]}', T2, p2, f"A bill is not right {bill[0]} → {bill[1]}"),
             k.page(3, "Paid", f"{PAY_DAY} {PAY_TIME}", p3, "opens from the push · 0 to answer"),
             k.page(4, "Goods left with Mukasa · Katwe", f"{TODAY} {T1}", p4, f"When am I paid? {paid[0]} → {paid[1]}"), gap=40, a="flex-start")
main = col(phones, title("1 · 2 · 3", "Not right · one reason, one tap, to Esther"), s1, title("4", "Not right · goods left with Mukasa"), s2, gap=20, extra="width: 1560px; flex: none")
bars = k.taps([(handoffs.B[x][1], *b(x)) for x in ("paid", "bill")])
top = col(k.ids("Comes in", [(9, "Paid · Cash"), (19, "Bill recorded"), (20, "Corrected"), (21, "Paid"), (22, "Taken off"), (23, "Goods left with Mukasa"), (24, "Commission")], "in"),
          k.ids("Goes back", [(9, "How much"), (19, "How many"), (21, "Not in the bank"), (22, f"Taken off {n(taken)}"), (23, f"Sold {sold}")], "out"), gap=8, extra="align-items: flex-end")
if __name__ == "__main__":
    print(k.board("Money", "Money", f"supplier.html · tab 3 of 3 · {TODAY} to {PAY_DAY} · mirrors Agent Money", row(main, side, gap=40, a="flex-start") + bars, h=2890, top=top))
