"""Cash: the Cash book tab and the daily close. `python3 cash.py` writes ../Cash.dc.html.
Every total is read from day.py (or summed from FRI below) and asserted against the lines drawn."""
import kit as k, day, handoffs
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, WARN, WARNINK, BAD, MINT, AMBER, MF, n, mono, txt, row, col, grow, card, ic

A = list(day.ACC)
AI = {"cash": "cash", "momo": "phone", "bank": "bank"}
NOW, CLOSE, DONE, GONE, EARLY = "16:45", "18:05", "18:12", "11:46", "08:02"
B = handoffs.B

# Fri 16 Oct: left open. Thu's close opens it; its count is today's opening (day.OPEN).
THU = {"cash": 1_420_000, "momo": 1_210_000, "bank": 9_660_000}
FRI = [("cash", 690_000, "Counter sales"), ("cash", 200_000, "Kato Construction, on #0545"), ("cash", -45_000, "Fuel"), ("cash", -118_000, "Loaders"),
       ("momo", 630_000, "Counter sales"), ("bank", -400_000, "Owino Plumbing")]


def fri(a): return THU[a] + sum(v for x, v, _ in FRI if x == a)


FRI_GAP = day.OPEN["cash"] - fri("cash")
assert fri("momo") == day.OPEN["momo"] and fri("bank") == day.OPEN["bank"]
assert sum(THU.values()) + sum(v for _, v, _ in FRI) + FRI_GAP == sum(day.OPEN.values()) == day.book(EARLY)
GAP = day.COUNT["cash"] - day.book(CLOSE, "cash")
assert GAP == next(x[2] for x in day.LINES if x[4] == "gap") and all(day.COUNT[a] == day.book(CLOSE, a) for a in ("momo", "bank"))
assert day.with_denis(NOW) == day.with_denis(CLOSE) == 0


def moved(a, at): return sum(x[2] for x in day.LINES if x[0] <= at and x[1] == a and x[4] == "move")
def gapped(v): return f"{n(abs(v))} {'short' if v < 0 else 'over'}" if v else "Agrees"


# per account: opening + in - out + moved = the book, at every moment drawn
for t in (GONE, NOW, CLOSE, DONE):
    for a in A: assert day.OPEN[a] + day.money_in(t, a) - day.money_out(t, a) + moved(a, t) == day.book(t, a)
    assert sum(moved(a, t) for a in A) == 0


# ---------- parts Accounts needs that the kit lacks ----------
def days(on, marks):
    """Days strip (hero): Mon to Sat. marks: day number -> done | open | now."""
    out = ""
    for w, d in zip(("Mon", "Tue", "Wed", "Thu", "Fri", "Sat"), range(12, 18)):
        a, m = d == on, marks[d]
        c, s = (NAVY, SOFT) if a else ("#fff", ON)
        mk = {"done": ic("check", 12, 3, GOOD if a else MINT), "open": f'<span style="width: 8px; height: 8px; border-radius: 9px; background: {WARN if a else AMBER}"></span>',
              "now": f'<span style="width: 8px; height: 8px; box-sizing: border-box; border-radius: 9px; border: 2px solid {SOFT if a else ON}"></span>'}[m]
        word = {"done": "Closed", "open": "Not closed", "now": "today"}[m]
        out += (f'<button type="button" aria-label="{w} {d} Oct, {word}" style="flex: 1; height: 58px; border: 0; padding: 0; border-radius: 12px; background: {"#fff" if a else "rgba(255,255,255,.08)"}; '
                f'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">{txt(w, 12, 600, s, "line-height: 14px")}{mono(d, 15, 600, c, "line-height: 18px")}<span style="height: 12px; display: flex; align-items: center">{mk}</span></button>')
    return f'<div style="display: flex; gap: 6px">{out}</div>'


def strip_earlier(names, on=None):
    """Earlier days (ACC-005): five days between two arrows, ending on the last day used before the page to its right."""
    arrow = lambda i, w: f'<button type="button" aria-label="{w} days" style="flex: 0 1 44px; height: 58px; border: 0; padding: 0; background: none; color: {ON}; display: flex; align-items: center; justify-content: center">{ic(i, 20, 2)}</button>'
    cell = lambda w, d: (f'<button type="button" aria-label="{w} {d} Oct, Closed" style="flex: 1; min-width: 0; height: 58px; border: 0; padding: 0; border-radius: 12px; background: rgba(255,255,255,.08); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">'
                         f'{txt(w, 12, 600, ON, "line-height: 14px")}{mono(d, 15, 600, "#fff", "line-height: 18px")}<span style="height: 12px; display: flex; align-items: center">{ic("check", 12, 3, MINT)}</span></button>')
    return f'<div style="display: flex; gap: 6px">{arrow("back", "Earlier")}{"".join(cell(w, d) for w, d in names)}{arrow("chev", "Later")}</div>'


def acct_tiles(vals):
    """Account tiles (hero): Cash, Mobile, Bank. A tap keeps only that account's lines."""
    out = "".join(f'<button type="button" style="flex: 1; min-width: 0; height: 62px; border: 0; border-radius: 14px; background: rgba(255,255,255,.08); color: #fff; padding: 0 10px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 4px">'
                  f'{row(ic(AI[a], 15, 2, ON), txt(day.ACC[a], 12, 600, ON), gap=5)}{mono(n(vals[a]), 15, 600, "#fff")}</button>' for a in A)
    return f'<div style="display: flex; gap: 6px">{out}</div>'


def hours(at):
    """Hour bars: money in up (green), money out down (navy), a move as a mark on the line. Nothing summed that is a move."""
    hs = range(8, 19)
    i = {h: sum(x[2] for x in day.LINES if x[0] <= at and int(x[0][:2]) == h and x[2] > 0 and x[4] != "move") for h in hs}
    o = {h: -sum(x[2] for x in day.LINES if x[0] <= at and int(x[0][:2]) == h and x[2] < 0 and x[4] != "move") for h in hs}
    assert sum(i.values()) == day.money_in(at) and sum(o.values()) == day.money_out(at)
    m = max(*i.values(), *o.values()); up = round(max(i.values()) / m * 66) + 4
    px = lambda v: max(6, round(v / m * 66)) if v else 0
    c = "".join(f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center"><div style="height: {up}px; width: 100%; display: flex; align-items: flex-end; padding-bottom: 2px; box-sizing: border-box; border-bottom: 1px solid {DASH}">'
                f'<span style="width: 72%; margin: 0 auto; height: {px(i[h])}px; border-radius: 4px 4px 0 0; background: {GOOD}"></span></div>'
                f'<div style="height: 70px; width: 100%; padding-top: 2px; box-sizing: border-box"><span style="display: block; width: 72%; margin: 0 auto; height: {px(o[h])}px; border-radius: 0 0 4px 4px; background: {NAVY}"></span></div>'
                f'{mono(f"{h:02d}" if h % 4 == 0 else "&nbsp;", 12, 500, FAINT, "line-height: 14px")}</div>' for h in hs)
    return f'<div role="img" aria-label="In {n(day.money_in(at))}, out {n(day.money_out(at))}, by hour" style="display: flex">{c}</div>'


def dotkey(c, w, v):
    return row(f'<span style="width: 9px; height: 9px; border-radius: 3px; background: {c}"></span>', txt(w, 13, 600, SOFT), mono(v, 15, 600), gap=6, a="baseline")


KI = {"sale": "shop", "bill": "bill", "cost": "fuel", "refund": "undo", "bonus": "coins", "move": "swap", "gap": "scale", "trip": "truck"}
SHORT = {"Kyaligonza & Sons": "KS", "Kato Construction": "KC", "Ggaba Stores": "GS", "Lubowa Builders": "LB", "Mukono Roofing": "MR"}


def book_lines(at):
    """The book's lines, newest first: time, account, amount, who, kind, by, order. A move is one line, not two; Denis's trip is one line of three stops."""
    out, trip = [], 0
    for t, a, v, who, kind, by, note in day.LINES:
        if t > at or (kind == "move" and v > 0): continue
        if kind == "buy":
            trip += 1
            if trip > 1: continue
            who, kind, v = "Denis's trip", "trip", -day.TRIP["paid"]
        out.append((t, a, v, who, kind, by, note.split()[0] if note.startswith("#") else ""))
    assert sum(x[2] for x in out if x[2] > 0) == day.money_in(at) and -sum(x[2] for x in out if x[2] < 0 and x[4] != "move") == day.money_out(at)
    return out[::-1]


def lrow(x, chev=False):
    """Book row: time · what · who took it, when not Esther · the amount over its account."""
    t, a, v, who, kind, by, ref = x
    lead = k.tile(SHORT[who] if who in SHORT and kind == "cust" else "PS" if kind == "agent" else KI[kind], "good" if v > 0 else "blue" if kind == "move" else "plain", 36)
    amt = mono(n(abs(v)) if kind == "move" else n(v, True), 15, 600, GOOD if v > 0 else "#3A3F9B" if kind == "move" else INK)
    sub = {"bonus": " · Bonus paid", "refund": " · Refund given"}.get(kind, f" · {ref}" if ref else "")
    return (f'<div style="display: flex; align-items: center; gap: 10px; min-height: 44px">{lead}{grow(txt(who, 14, 700, INK, "white-space: nowrap; overflow: hidden; text-overflow: ellipsis"), row(mono(t + sub, 12, 500, FAINT), gap=6), gap=3)}'
            f'{k.av(by, 28) if by != "EA" else ""}{col(amt, txt("Moved" if kind == "move" else day.ACC[a], 12, 600, SOFT), gap=2, extra="align-items: flex-end; min-width: 78px")}{ic("down", 16, 2, SOFT) if chev else ""}</div>')


def gapbar(book, count):
    """Gap bar: the book against the count; the piece apart is amber, drawn at 1.5% at least."""
    m = max(book, count); g = max(.015, abs(book - count) / m) if book != count else 0
    return (f'<div style="height: 10px; border-radius: 999px; overflow: hidden; display: flex; gap: 2px; background: #fff"><span style="flex: 1; background: {GOOD}"></span>'
            f'{f"""<span style="width: {g * 100:.1f}%; background: {AMBER}"></span>""" if g else ""}</div>')


def pair(w, v):
    """A word and its figure on one baseline."""
    return row(txt(w, 12, 600, SOFT), v, extra="justify-content: space-between", a="baseline")


def count_cash(book, count, on=False):
    """Count card: what was typed, the book, the gap between them."""
    g = count - book
    return card(row(k.tile("cash", "plain", 40), grow(txt("Cash counted", 12, 600, SOFT), mono(n(count), 26, 600)), k.chip(gapped(g), "warn", "scale"), gap=12),
                gapbar(book, count), pair("Book", mono(n(book), 13, 600)), pair("Behind the gap", txt("None found", 12, 700)),
                extra=f"display: flex; flex-direction: column; gap: 7px; border: 2px solid {NAVY if on else LINE}")


def same(a, v, on=True):
    """Same row: the book's figure and one answer. Green tick once tapped; tap again to type another."""
    p = (f'<button type="button" aria-pressed="true" style="flex: none; height: 44px; padding: 0 14px; border: 0; border-radius: 999px; background: {k.GOODBG}; color: {GOOD}; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px">{ic("check", 16, 2.6)}Same</button>'
         if on else k.pill("Same"))
    return f'<div style="display: flex; align-items: center; gap: 12px; min-height: 44px">{k.tile(AI[a])}{grow(txt(day.ACC[a], 12, 600, SOFT), mono(n(v), 18, 600))}{p}</div>'


def fall(at):
    """How the drawer got to the book: opening, in, out, moved, book, each bar starting where the last ended."""
    o, i, u, m, b = day.OPEN["cash"], day.money_in(at, "cash"), day.money_out(at, "cash"), moved("cash", at), day.book(at, "cash")
    assert o + i - u + m == b
    top = o + i
    rows = [("Opening", 0, o, n(o), DASH), ("In", o, i, n(i, True), GOOD), ("Out", top - u, u, n(-u), NAVY), ("To Bank", b, -m, n(m), "#8C90D6"), ("Book", 0, b, n(b), INK)]
    out = "".join(f'<div style="display: flex; align-items: baseline; gap: 8px; height: 22px; {"border-top: 1px solid " + LINE + "; padding-top: 5px; margin-top: 2px" if w == "Book" else ""}">{txt(w, 13, 700 if w == "Book" else 600, INK if w == "Book" else SOFT, "width: 56px")}'
                  f'<span style="flex: 1; align-self: center; position: relative; height: 10px; border-radius: 4px; background: {TILE}"><span style="position: absolute; left: {s / top * 100:.1f}%; width: {max(1.5, v / top * 100):.1f}%; top: 0; bottom: 0; border-radius: 4px; background: {c}"></span></span>'
                  f'<span style="width: 84px; text-align: right">{mono(t, 13, 600)}</span></div>' for w, s, v, t, c in rows)
    return f'<div style="display: flex; flex-direction: column; gap: 3px">{out}</div>'


LOG = "in the log"   # the owner gets no push: his log shows it


def close_dock(total, label, state="ready", inline=True, under="", icon="dbl", gap=GAP):
    """Counted, what Joseph's log will say, the slide."""
    see = "" if under else k.sees("Joseph", f"{LOG}: Closed · {gapped(gap)}", True, state == "done")
    return k.dock(k.dock_total(txt("Counted", 14, 600, ON) + under, n(total)), see, k.slide(label, state, icon), inline=inline)



# ---------- the four phones ----------
MARKS = {12: "done", 13: "done", 14: "done", 15: "done", 16: "done", 17: "now"}
LS = book_lines(NOW)
SHOW, REST = LS[:2], LS[2:]
ri, ro = sum(x[2] for x in REST if x[2] > 0), -sum(x[2] for x in REST if x[2] < 0)
assert ri + sum(x[2] for x in SHOW if x[2] > 0) == day.money_in(NOW) and ro - sum(x[2] for x in SHOW if x[2] < 0 and x[4] != "move") == day.money_out(NOW)
assert all(x[4] != "move" for x in REST)


def inhand(v, right=""):
    return row(col(k.over("In hand"), k.big(n(v), 30), gap=2), right, extra="justify-content: space-between", a="flex-end")


p1 = k.phone(
    k.hero(k.hello("Cash book", "Sat 17 Oct"), days(17, MARKS), inhand(day.book(NOW), k.pill("Count", "ghost", "scale")), acct_tiles({a: day.book(NOW, a) for a in A})),
    k.body(card(row(dotkey(GOOD, "In", n(day.money_in(NOW))), dotkey(NAVY, "Out", n(day.money_out(NOW))), extra="justify-content: space-between"), hours(NOW), extra="display: flex; flex-direction: column; gap: 6px", pad="10px 12px 6px"),
           k.rows_card([lrow(x) for x in SHOW] + [row(row(txt("Earlier", 14, 700), mono(str(len(REST)), 13, 600, SOFT), a="baseline"), grow(), mono(f"{n(ri, True)} {n(-ro)}", 12, 500, SOFT), ic("chev", 16, 2, SOFT), extra="min-height: 44px")]).replace("padding: 10px 12px", "padding: 3px 12px")),
    k.tabbar("Cash book"))

tot = sum(day.COUNT.values())
p2 = k.phone(
    k.sheet(k.strip("Close the day", "Sat 17 Oct · 18:05"),
            count_cash(day.book(CLOSE, "cash"), day.COUNT["cash"], True),
            k.rows_card([same("momo", day.COUNT["momo"]), same("bank", day.COUNT["bank"])]),
            card(txt("Cash today", 15, 700), fall(CLOSE), extra="display: flex; flex-direction: column; gap: 10px"),
            top=36),
    close_dock(tot, f"Close · {gapped(GAP)}", inline=False))


def table(at):
    """The proof: opening + in - out ± moved ± gap = counted, one column per account."""
    g = {a: sum(x[2] for x in day.LINES if x[1] == a and x[4] == "gap" and x[0] <= at) for a in A}
    out = {a: day.money_out(at, a) + g[a] for a in A}   # the gap has its own row
    R = [("Opening", {a: day.OPEN[a] for a in A}, 0), ("In", {a: day.money_in(at, a) for a in A}, 1), ("Out", {a: -out[a] for a in A}, 1), ("Moved", {a: moved(a, at) for a in A}, 1), ("Short", g, 1)]
    for a in A: assert sum(r[1][a] for r in R) == day.COUNT[a]
    cell = lambda t, c=INK, s=12, w=600: f'<span style="text-align: right">{mono(t, s, w, c)}</span>'
    h = "<span></span>" + "".join(f'<span style="display: flex; justify-content: flex-end; align-items: center; gap: 4px; color: {SOFT}">{ic(AI[a], 14)}{txt(day.ACC[a], 12, 700, SOFT)}</span>' for a in A)
    for w, v, sg in R:
        h += txt(w, 13, 600, SOFT) + "".join(cell("–" if v[a] == 0 else n(v[a], bool(sg)), DASH if v[a] == 0 else WARNINK if w == "Short" else GOOD if w == "In" else INK) for a in A)
    foot = txt("Counted", 13, 700) + "".join(cell(n(day.COUNT[a])) for a in A)
    G = "display: grid; grid-template-columns: 56px repeat(3, 1fr); align-items: baseline;"
    return f'<div style="{G} row-gap: 9px">{h}</div><div style="{G} row-gap: 3px; border-top: 2px solid {INK}; padding-top: 9px; margin-top: 10px">{foot}</div>', -sum(out.values()), sum(g.values())


TB, OUT, SH = table(DONE)
assert sum(day.OPEN.values()) + day.money_in(DONE) + OUT + SH == tot and OUT - (-day.money_out(CLOSE)) == 0


def pic():
    """The picture that will be sent, drawn small: who owes, one bar per customer, longest first."""
    ow = sorted((day.owes(w, DONE) for w in day.DEBT), reverse=True)
    assert sum(ow) == day.owed(DONE)
    inner = f'<span style="height: 5px; margin: 7px 18px 1px 6px; border-radius: 3px; background: {INK}"></span>' + "".join(f'<span style="height: 4px; margin: 0 6px; width: {v / ow[0] * 38:.0f}px; background: {AMBER}; border-radius: 3px"></span>' for v in ow)
    return f'<span aria-hidden="true" style="width: 52px; height: 56px; flex: none; box-sizing: border-box; border: 1px solid {LINE}; border-radius: 6px; background: #fff; box-shadow: 0 2px 6px rgba(27,36,56,.12); display: flex; flex-direction: column; gap: 4px; overflow: hidden">{inner}</span>'


OWERS = [w for w in day.DEBT if day.owes(w, DONE) > 0]
OWE = f"{len(OWERS)} owe {n(day.owed(DONE))}"
assert len(OWERS) == 5 and sum(day.owes(w, DONE) for w in OWERS) == day.owed(DONE) == 5_196_750


def pics(right=""):
    """Who gets the picture: their faces, what it is, the picture itself (or how it went)."""
    ids = ("GA", "BO", "FN")
    f = "".join(f'<span style="display: flex; border-radius: 99px; {"margin-left: -3px;" if i else ""}">{k.av(x, 28, "#fff")}</span>' for i, x in enumerate(ids))
    return card(row(f'<span style="flex: none; display: flex">{f}</span>', grow(txt(", ".join(k.PEOPLE[x][2] for x in ids), 14, 700, INK, "white-space: nowrap"), txt("Who owes", 12, 600, SOFT), mono(OWE, 13, 600)), right or pic(), gap=10, extra="min-height: 56px"))


def acct_row(a, count, g):
    """Closed account: the count and how it agreed."""
    return row(k.tile(AI[a]), grow(txt(day.ACC[a], 13, 600, SOFT), mono(n(count), 20, 600)), k.chip(gapped(g), "warn" if g else "good", "scale" if g else "check"), gap=12)


BADGE = f'<span aria-hidden="true" style="width: 56px; height: 56px; flex: none; border-radius: 16px; background: {MINT}; color: {NAVY}; box-shadow: 0 0 0 5px rgba(111,220,176,.22); display: flex; align-items: center; justify-content: center">{ic("check", 28, 2.8)}</span>'
def reopen(): return card(row(k.tile("lock", "plain", 32), txt("Open again", 15, 700, INK, "flex: 1"), ic("chev", 16, 2, SOFT), gap=12), pad="9px 12px")


p3 = k.phone(
    k.hero(row(BADGE, grow(txt("Closed", 26, 700, "#fff", "letter-spacing: -.01em"), mono("Sat 17 Oct · 18:12", 13, 500, ON), gap=3), k.round_btn("x", "dark"), gap=16),
           col(k.over("Counted"), k.big(n(tot), 40), gap=2), k.sees("Joseph", LOG, True, True)),
    k.body(k.rows_card([acct_row(a, day.COUNT[a], GAP if a == "cash" else 0) for a in A]).replace("padding: 10px 12px", "padding: 13px 12px"), reopen(),
           card(row(txt("The sums", 15, 700), grow(), mono(f"{n(sum(day.OPEN.values()))} → {n(tot)}", 12, 500, SOFT), ic("chev", 16, 2, SOFT), extra="justify-content: space-between; min-height: 44px"), pad="0 14px"), pics()),
    k.dock(k.white_btn("Send who owes", "whats")))

fbook, fcount = fri("cash"), day.OPEN["cash"]
FM = {**MARKS, 16: "open"}


def closed_day(name, total, sub, right):
    return card(row(k.tile("lock", "good"), grow(txt(name, 14, 700), mono(sub, 12, 500, FAINT)), col(mono(n(total), 15, 600), right, gap=3, extra="align-items: flex-end"), ic("chev", 16, 2, SOFT), gap=12), pad="10px 12px")


fin, fout = sum(v for _, v, _ in FRI if v > 0), sum(v for _, v, _ in FRI if v < 0)
fbk = sum(fri(a) for a in A)
assert sum(THU.values()) + fin + fout == fbk and fbk + FRI_GAP == sum(day.OPEN.values())
p4 = k.phone(
    k.hero(k.strip("Fri 16 Oct", right=k.chip("Not closed", "warn", "clock"), dark=True, close="back"), days(16, FM),
           row(*[row(txt(w, 13, 600, ON), mono(v, 15, 600, c), gap=8, a="baseline") for w, v, c in (("In", n(fin, True), MINT), ("Out", n(fout), "#fff"))], extra="justify-content: space-between; min-height: 24px")),
    k.body(count_cash(fbook, fcount, True), k.rows_card([same("momo", fri("momo")), same("bank", fri("bank"))]),
           closed_day("Thu 15 Oct", sum(THU.values()), "Closed 18:09", txt("Agrees", 12, 700, GOOD))),
    close_dock(sum(day.OPEN.values()), f"Close · {gapped(FRI_GAP)}", inline=False, gap=FRI_GAP))

WHOLE = [sum(B(j)[i] for j in ("Close the day, all agree", "Find and book a gap", "Send who owes to Sales")) for i in (0, 1)]
assert WHOLE == [11, 7]
phones = "".join([
    k.page(1, "The book", NOW, p1, f'a line, put right {B("Correct a payment")[0]} → {B("Correct a payment")[1]}'),
    k.page(2, "The close", CLOSE, p2, f'taps {B("Close the day, all agree")[0]} → {B("Close the day, all agree")[1]} · gap {B("Find and book a gap")[0]} → {B("Find and book a gap")[1]} · opens itself from 18:00'),
    k.page(3, "Closed", DONE, p3, f'send {B("Send who owes to Sales")[0]} → {B("Send who owes to Sales")[1]} · whole close {WHOLE[0]} → {WHOLE[1]}'),
    k.page(4, "A day not closed", EARLY, p4, f'taps {B("Close a missed day")[0]} → {B("Close a missed day")[1]} · {n(day.book(EARLY))} opens today')])

# ---------- states ----------
CL = f"Close · {gapped(GAP)}"
mini = lambda c, tone="warn": card(row(k.tile("cash"), grow(txt("Cash counted", 12, 600, SOFT), mono(c, 18, 600, INK if c != "–" else FAINT)), k.chip(gapped(GAP), tone, "scale") if c != "–" else mono("Book " + n(day.book(CLOSE, "cash")), 13, 600, SOFT), gap=12), pad="8px 12px")
CC = n(day.COUNT["cash"])
part = day.COUNT["momo"] + day.COUNT["bank"]
S1 = k.states({
    "default": mini(CC) + close_dock(tot, CL),
    "pressed": mini(CC) + close_dock(tot, CL, "pressed"),
    "disabled": mini("–") + close_dock(part, "Count the cash", "off", under=mono("2 of 3", 13, 600, AMBER)),
    "sending": mini(CC) + close_dock(tot, "Sending", "busy"),
    "success": mini(CC) + close_dock(tot, "Closed · 18:12", "done"),
    "error": k.banner("Not closed", "No answer · counts kept", "bad", "alert") + close_dock(tot, "Try again", icon="retry"),
    "offline": k.banner("Not sent yet", "Kept on this phone", act=mono("18:06", 13, 600, WARNINK)) + k.dock(k.dock_total(txt("Counted", 14, 600, ON), n(tot)), k.sees("Joseph", f"{LOG}: Closed · {gapped(GAP)}", True), k.white_btn("Waiting for signal", "wifi", "off"), inline=True),
    "empty": k.empty("check", "Every day is closed", "Fri 16 Oct · 08:03"),
}, {"default": "one slide: the gap and the close", "pressed": "let go early: it goes back", "disabled": "no cash typed, no close", "sending": "locked, one key: never booked twice",
    "success": "opens phone 3", "error": "nothing booked · slide again", "offline": "closes itself when signal is back", "empty": "after phone 4, before the first sale"})

sb = lambda t="Send who owes", i="whats", s="ready": k.dock(k.white_btn(t, i, s), inline=True)
S2 = k.states({
    "default": pics() + sb(), "pressed": pics() + sb(s="pressed"),
    "disabled": pics(ic("spin", 20, 2, SOFT)) + sb("Drawing the picture", s="off"), "sending": pics() + sb("Sending", s="busy"),
    "success": pics(k.chip("Sent", "good", "check")) + sb("Back to Today", ""),
    "error": k.banner("Not sent", "WhatsApp did not open", "bad", "alert") + pics() + sb("Try again", "retry"),
    "offline": k.banner("Not sent yet", "Kept on this phone") + pics() + sb("Waiting for signal", "wifi", "off"),
    "empty": card(row(k.tile("camera", "plain", 44), grow(txt("No picture yet", 15, 700), mono("Sat 17 Oct · Not closed", 12, 500, FAINT)), k.pill("Count"), gap=12)),
}, {"default": "the button, then the share: 2", "pressed": "WhatsApp opens", "disabled": "a second, while it is drawn", "sending": "until WhatsApp is back", "success": "the same button leads home", "error": "the day stays closed", "offline": "goes when signal is back", "empty": "only a closed day has a picture"})

GX = next(x for x in LS if x[3] == "Ggaba Stores"); GV = GX[2]
mv = lambda a, sign: row(txt(day.ACC[a], 12, 600, SOFT, "width: 44px"), mono(n(day.book(NOW, a)), 12, 500, FAINT, "text-decoration: line-through"), mono(n(day.book(NOW, a) + sign * GV), 13, 600), gap=6)
wasnow = col(mv("momo", -1), mv("bank", 1), gap=3)


def fix(on="Bank", p="", foot="", top=""):
    return card(lrow(GX, True), k.seg([(day.ACC[a], AI[a]) for a in A], on), foot or row(grow(wasnow if on == "Bank" else row(k.chip("In Mobile", "plain", "phone"))), p or k.pill("Correct"), extra="min-height: 44px"), extra="display: flex; flex-direction: column; gap: 10px")


S3 = k.states({
    "default": fix(), "pressed": fix(p=k.pill("Correct", "pressed")), "disabled": fix("Mobile", k.pill("Correct", "off")), "sending": fix(p=k.pill("Sending", "busy", "spin")),
    "success": card(lrow((GX[0], "bank", *GX[2:])), row(k.told("Faith", "Corrected", done=True), extra="margin-top: 4px")) + k.toast("Corrected · Bank"),
    "error": fix(foot=row(grow(txt("Not corrected", 14, 700, BAD), mono("Still in Mobile", 12, 500, BAD)), k.pill("Try again", icon="retry"))),
    "offline": fix(foot=row(grow(wasnow), k.chip("Not sent yet", "warn", "wifi"), extra="min-height: 44px")),
    "empty": k.empty("book", "No money yet today", f"Opening {n(day.book(EARLY))}"),
}, {"default": "tap a line: it opens in place", "pressed": "one tap, not a slide: nothing leaves", "disabled": "same account: nothing to correct", "sending": "the line holds its place", "success": "10 s to undo · Faith is told", "error": "nothing moved", "offline": "sends itself", "empty": "08:04, before the first sale"})

# ---------- right column ----------
lab = lambda t: f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
frame = lambda *x: f'<div style="width: 360px; box-sizing: border-box; border-radius: 28px; border: 1px solid {LINE}; background: {k.BG}; overflow: hidden">{"".join(x)}</div>'
piece = lambda t, *x, note="": col(lab(t), frame(*x), mono(note, 12, 500, SOFT) if note else "", gap=8)

wd = day.with_denis(GONE)
assert day.drawer(GONE) + wd + day.book(GONE, "momo") + day.book(GONE, "bank") == day.book(GONE)
denis = f'<div style="display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 12px; border-radius: 14px; border: 1.5px dashed {ON}">{k.av("DO", 30)}{grow(txt("With Denis", 14, 700, "#fff"), mono("Gave · 11:45", 12, 500, ON))}{mono(n(wd), 17, 600, AMBER)}</div>'
r_denis = piece(f"1 · With Denis · {GONE}", k.hero(inhand(day.book(GONE)), acct_tiles({"cash": day.drawer(GONE), "momo": day.book(GONE, "momo"), "bank": day.book(GONE, "bank")}), denis), note="Cash is the drawer · not spent, so not Out")
two = f'<div style="display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 10px; border-radius: 12px; border: 1.5px dashed {AMBER}">{k.av("DO", 28)}{grow(txt("With Denis", 14, 700, "#fff"))}{mono("2 trips", 12, 500, ON)}{mono(n(760000), 16, 600, AMBER)}</div>'
r_two = piece("1 · Two trips out, one person", f'<div style="background: {NAVY}; padding: 16px 20px">{two}</div>', note="320,000 + 440,000 · one row each person")
r_type = piece("2 · Typing the cash · 18:05", k.body(
    card(row(k.tile("cash"), grow(txt("Cash counted", 12, 600, SOFT), row(mono("27", 26, 600), f'<span style="width: 2px; height: 26px; background: {NAVY}"></span>', gap=3)), mono("Book " + n(day.book(CLOSE, "cash")), 13, 600, SOFT), gap=12), extra=f"border: 2px solid {NAVY}"),
    k.rows_card([same("momo", day.COUNT["momo"], False), same("bank", day.COUNT["bank"], False)]), k.keypad(48), pad="14px 14px 14px"), note="type · Same · Same · slide")
OUTT = "14:30"   # Denis still out: his cash is in the book, not in the drawer, so the count agrees
assert day.drawer(OUTT) + day.with_denis(OUTT) == day.book(OUTT, "cash")
r_out = piece(f"2 · Counting while Denis is out · {OUTT}", k.body(card(
    row(k.tile("cash"), grow(txt("Cash counted", 12, 600, SOFT), mono(n(day.drawer(OUTT)), 26, 600)), k.chip("Agrees", "good", "check"), gap=12),
    row(k.av("DO", 28), grow(txt("With Denis", 14, 700)), mono(n(day.with_denis(OUTT)), 15, 600, WARNINK), gap=10),
    k.bar([(day.drawer(OUTT) / day.book(OUTT, "cash"), GOOD), (day.with_denis(OUTT) / day.book(OUTT, "cash"), AMBER)], 10),
    pair("Book", mono(n(day.book(OUTT, "cash")), 13, 600)), extra="display: flex; flex-direction: column; gap: 10px"), pad="14px"), note="never short for cash that is with him")
r_sums = piece("3 · The sums, opened · 18:12", k.body(card(row(txt("The sums", 15, 700), grow(), mono(f"{n(sum(day.OPEN.values()))} → {n(tot)}", 12, 500, SOFT), ic("down", 18, 2, SOFT), extra="justify-content: space-between; min-height: 32px"), TB, extra="display: flex; flex-direction: column; gap: 6px"), pad="14px"), note="one tap, only when she wants the proof")
r_again = piece("4 · Open a closed day again", k.body(closed_day("Thu 15 Oct", sum(THU.values()), "Closed 18:09", txt("Agrees", 12, 700, GOOD)).replace(ic("chev", 16, 2, SOFT), ""), k.rows_card([row(k.tile(AI[a], "plain", 32), row(txt(day.ACC[a], 14, 600), mono(n(THU[a]), 15, 600), a="baseline", extra="flex: 1; justify-content: space-between"), ic("check", 16, 2.6, GOOD)) for a in A]),
    k.dock(k.slide("Open Thu 15 Oct again", icon="back2"), inline=True), pad="14px"), note="taps {} → {} · then it reads Not closed".format(*B("Open a closed day again")))
r_early = piece("1 · Earlier days", f'<div style="background: {NAVY}; padding: 16px 20px">{strip_earlier([("Tue", 6), ("Wed", 7), ("Thu", 8), ("Fri", 9), ("Sat", 10)])}</div>', note="arrows only when there are more days")
OUTC = 440_000
r_out3 = piece("3 · Cash that was with the Buyer at the count", k.body(k.rows_card([acct_row("bank", day.COUNT["bank"], 0), row(k.av("DO", 40), grow(txt("With Denis", 13, 600, SOFT), mono(n(OUTC), 20, 600)), txt("Not in the count", 12, 600, SOFT), gap=12)]), pad="14px"), note="one Closed page, from every way in")
r_first = piece("The first day", k.body(row(k.tile("calendar", "blue"), grow(txt("Opening balance", 16, 700), mono("Thu 1 Oct", 12, 500, FAINT)), gap=12),
    k.field("Cash", mono("1,000,000", 20, 600), "on", ic("cash", 20, 2, SOFT)), row(*[f'<div style="flex: 1; min-width: 0">{k.field(day.ACC[a], mono("0", 18, 600, FAINT), "dash", ic(AI[a], 18, 2, SOFT))}</div>' for a in ("momo", "bank")]), row(grow(), k.pill("Save", icon="check")), pad="14px"), note="taps {} → {} · once, for a new shop".format(*B("Opening balance")))
scores = '<div style="width: 360px; min-height: 420px; box-sizing: border-box; background: #fff; border: 1px solid ' + LINE + '; border-radius: 16px; padding: 14px 16px"><!--SCORES--></div>'

sect = lambda t, s: col(txt(t, 17, 700), s, gap=10)
left = col(f'<div style="display: flex; gap: 40px">{phones}</div>', sect("The close · phones 2 and 4", S1), sect("Send who owes · phone 3", S2), sect("Correct a line · phone 1", S3), gap=26, extra="width: 1560px; flex: none")
right = col(scores, r_denis, r_two, r_type, r_out, r_sums, r_again, r_early, r_out3, r_first, gap=24, extra="width: 360px; flex: none; padding-top: 22px")
J = ["Close the day, all agree", "Find and book a gap", "Send who owes to Sales", "Close a missed day", "Open a closed day again", "Correct a payment", "Opening balance"]
top = k.ids("Comes in", [(1, "Paid"), (2, "Counter sale"), (18, "Cash back"), (26, "Not closed")], "in") + k.ids("Goes back", [(26, f"Closed · {gapped(GAP)}"), (27, "Corrected")], "out")
if __name__ == "__main__":
    print(k.board("Cash", "Cash book", "accounts.html · tab 4 of 4 · Sat 17 Oct · mirrors Agent Money, Track, Receipt", f'<div style="display: flex; gap: 40px">{left}{right}</div>' + k.taps([(j, *B(j)) for j in J]), h=3560, top=top))
