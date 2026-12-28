"""One shilling end to end: Kato's 1,200,000, from the order to the close."""
import kit as k, day
T = 1_200_000
WITH = 400_000
BANKED, SPENT = 800_000, T - 800_000
assert WITH == SPENT <= day.with_denis("11:46")
assert ("08:20", "cash", T) == day.LINES[1][:3] and any(x[0] == "16:40" and x[1] == "bank" and x[2] == BANKED for x in day.LINES)
assert SPENT <= day.TRIP["paid"]
C, B = day.book("18:05", "cash"), day.book("18:05", "bank")
# who, when, title, the write, push, where the 1,200,000 sits: {place: amount}
S = [
 ("GA", "Sat 3 Oct · 10:12", "Order taken", "place_order", ("Ruth", "nothing to decide"), {"Goods": T}),
 ("MK", "Mon 5 Oct · 08:30", "Delivered", "deliver_order", ("Ruth", "To bill"), {"Goods": T}),
 ("RN", "Mon 5 Oct · 09:00", "Billed", "invoice_order", ("Esther", "Bill to send"), {"Kato owes": T}),
 ("EA", "Mon 5 Oct · 09:06", "Bill sent", "ow_patch_order", ("Grace", "Bill sent"), {"Kato owes": T}),
 ("GA", "Sat 17 Oct · 08:20", "Paid", "receive_payment", ("Esther", "Kato paid · 1,200,000 cash"), {"Cash": T}),
 ("EA", "Sat 17 Oct · 11:45", "With Denis", "give_trip_cash", ("Denis", "Gave 3,500,000"), {"Cash": BANKED, "With Denis": WITH}),
 ("DO", "Sat 17 Oct · 14:46", "Spent on the trip", "trip_cash_count", ("Denis", "Counted · agrees"), {"Cash": BANKED, "Suppliers": SPENT}),
 ("EA", "Sat 17 Oct · 16:40", "Banked", "book_money", ("", ""), {"Bank": BANKED, "Suppliers": SPENT}),
 ("EA", "Sat 17 Oct · 18:12", "Counted", "close_day", ("Joseph", "in the log"), {"Bank": BANKED, "Suppliers": SPENT}),
]
assert all(sum(s[5].values()) == T for s in S)
PL = [("Goods", "box", k.SOFT), ("Kato owes", "people", k.WARN), ("Cash", "coins", k.NAVY), ("With Denis", "user", k.WARN), ("Suppliers", "bill", k.BAD), ("Bank", "bank", k.GOOD)]
CW = 200


def mini(i):
    a = [
        lambda: [k.txt("Kato Construction", 14, 700), k.mono("#0498 · Cement, 30 bags", 12, 500, k.FAINT), k.mono(k.n(T), 20)],
        lambda: [k.txt("Kato's site", 14, 700), k.chip("Delivered · 08:30", "good", "check"), k.mono("30 of 30 bags", 12, 500, k.FAINT)],
        lambda: [k.txt("Bill · #0498", 14, 700), k.mono(k.n(T), 20), k.chip("Kato owes", "warn")],
        lambda: [k.txt("To send", 14, 700), k.pill("Sent", "soft", "check", 44), k.mono("WhatsApp · 09:06", 12, 500, k.FAINT)],
        lambda: [k.txt("Take payment", 14, 700), k.mono(k.n(T), 20, 600, k.GOOD), k.chip("Cash · Mon 5 Oct", "good", "check")],
        lambda: [k.txt("Give cash", 14, 700), k.mono(k.n(day.TRIP["asked"]), 20), k.mono(f"{k.n(WITH)} of it Kato's", 12, 500, k.FAINT)],
        lambda: [k.txt("Denis's trip", 14, 700), k.mono(f"paid {k.n(day.TRIP['paid'])}", 13), k.mono(f"{k.n(SPENT)} of it Kato's", 12, 500, k.FAINT)],
        lambda: [k.txt("Bank the cash", 14, 700), k.mono(k.n(BANKED), 20), k.row(k.chip("Cash"), k.ic("send", 14), k.chip("Bank", "good"), gap=6)],
        lambda: [k.row(k.txt("Bank", 12, 700), k.mono(k.n(B), 12), k.chip("Agrees", "good", "check"), gap=6), k.row(k.txt("Cash", 12, 700), k.mono(k.n(day.COUNT["cash"]), 12), k.chip(f"{k.n(C - day.COUNT['cash'])} short", "warn"), gap=6), k.mono("Closed · 18:12", 12, 600, k.GOOD)],
    ][i]()
    return k.card(k.col(*a, gap=8, extra="align-items: flex-start"), extra=f"height: 128px; box-sizing: border-box; width: {CW}px")


def station(i, s):
    who, when, t, w, p, _ = s
    r = "" if i == len(S) - 1 else f'<span style="position: absolute; left: 52px; right: -12px; top: 21px; height: 2px; background: {k.NAVY}"></span>'
    head = f'<div style="position: relative; height: 44px">{r}<span style="position: relative; display: inline-flex; background: {k.BG}; padding-right: 8px">{k.av(who, 44)}</span></div>'
    push = f'<div style="min-height: 40px; display: flex; gap: 6px; align-items: flex-start">{k.ic("bell" if p[1] not in ("nothing to decide", "in the log") else "eye", 15, c=k.SOFT)}<span style="font-size: 13px; font-weight: 600; line-height: 1.3">{p[0]} · <b style="color: {k.GOOD}">{p[1]}</b></span></div>' if p[0] else '<div style="min-height: 40px"></div>'
    wr = f'<span style="align-self: flex-start; height: 26px; padding: 0 9px; border-radius: 8px; background: {k.GOODBG if i > 1 and i != 3 else k.TILE}; color: {k.GOOD if i > 1 and i != 3 else k.INK}; {k.MF}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center">{w}</span>'
    return f'<div style="width: {CW}px; flex: none">{k.col(head, k.mono(when, 12, 500, k.SOFT), k.txt(f"{i + 1} · {t}", 18, 700), mini(i), wr, push, gap=10)}</div>'


def places():
    out = ""
    for name, icon, c in PL:
        cells = ""
        for s in S:
            v = s[5].get(name, 0)
            cells += f'<div style="width: {CW}px; flex: none; height: 44px; border-radius: 12px; background: {k.TILE if not v else "#fff"}; {"border: 1px solid " + k.LINE if v else ""}; box-sizing: border-box; position: relative; overflow: hidden; display: flex; align-items: center; padding: 0 12px">' + (f'<span style="position: absolute; left: 0; top: 0; bottom: 0; width: {v * 100 / T:.1f}%; background: {c}; opacity: .14"></span><span style="position: absolute; left: 0; bottom: 0; height: 5px; width: {v * 100 / T:.1f}%; background: {c}"></span><span style="position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: {c}"></span>{k.mono(k.n(v), 16, 600, c, "position: relative")}' if v else "") + "</div>"
        out += f'<div style="display: flex; align-items: center; gap: 8px; height: 24px; color: {c}; margin-top: 2px">{k.ic(icon, 17)}<span style="font-size: 14px; font-weight: 700; color: {k.INK}">{name}</span></div><div style="display: flex; gap: 20px">{cells}</div>'
    sums = "".join(f'<div style="width: {CW}px; flex: none">{k.row(k.ic("check", 16, 3, k.GOOD), k.mono(k.n(sum(s[5].values())), 14, 600, k.GOOD), gap=6)}</div>' for s in S)
    return k.col(k.sec("Where the 1,200,000 is"), out, f'<div style="display: flex; gap: 20px; border-top: 2px solid {k.INK}; padding-top: 10px">{sums}</div>', gap=8)


def account(key, name):
    o, i, u, c = day.OPEN[key], day.money_in("18:05", key), day.money_out("18:05", key), day.COUNT[key]
    mv = {"cash": -BANKED, "bank": BANKED}.get(key, 0)
    bk = o + i - u + mv; assert bk == day.book("18:05", key)
    d = c - bk
    cols = [("Opening", o, k.INK), ("In", i, k.GOOD), ("Out", -u, k.BAD if u else k.SOFT), ("Banked", mv, k.INK), ("Book", bk, k.INK), ("Counted", c, k.INK)]
    return k.card(k.row(k.txt(name, 17, 700, k.INK, "width: 90px"), *(k.col(k.txt(t, 11, 600, k.SOFT), k.mono(k.n(v) if v else "0", 16, 600, col), gap=2, extra="width: 118px") for t, v, col in cols), k.chip("Agrees" if not d else f"{k.n(-d)} short", "warn" if d else "good", "check" if not d else ""), gap=8), pad="12px 18px", extra="flex: 1")


k.board("Shilling", "One shilling, end to end", "Kato's 1,200,000: ordered, delivered, billed, sent, paid, carried, spent, banked, counted. One write each; it is never in two places",
        f'<div style="display: flex; gap: 20px">{"".join(station(i, s) for i, s in enumerate(S))}</div>' + places() + k.col(k.sec("The day it is counted · Sat 17 Oct"), *(account(a, n) for a, n in day.ACC.items()), gap=10), h=1360)
