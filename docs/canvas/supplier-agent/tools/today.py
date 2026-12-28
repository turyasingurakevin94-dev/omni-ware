"""Today: the ask answered on its card, the pickup, where it is, and signing in. Run: python3 today.py"""
import kit as k, day, handoffs
from kit import n, mono, txt, row, col, grow, tile, pill, card, ic, told
from kit import NAVY, NAVY2, NAVY3, TILE, LINE, DASH, INK, SOFT, FAINT, ON, RED, REDDEEP, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, MINT, MF, BG

mins = lambda a, b: (int(b[:2]) - int(a[:2])) * 60 + int(b[3:]) - int(a[3:])
ASKED, OPENED, ANSWERED, SEEN = "09:05", "09:06", "09:17", "09:16"
P, (G28, RIDGE) = day.PICK, day.ASK
WAS, NOW = RIDGE[4], day.NEW[RIDGE[0]]
T0, T1 = day.ask_total(), day.ask_total(True)
assert sum(q * p for _, _, q, _, p in day.ASK) == T0 and T1 - T0 == RIDGE[2] * (NOW - WAS)
assert P["ready"] * P["price"] == day.pick_paid == day.PAID[0][1] and P["item"] == G28[0] and P["asked"] == G28[2]
NUM = "+256 7•• ••• •18"
struck = lambda t, s=13, c=SOFT: mono(t, s, 500, c, "text-decoration: line-through")
of = f'{P["ready"]} of {P["asked"]}'


# ── parts only this board has ────────────────────────────────────────────────
def leaf(date, s=54):
    """The day money comes, as a page off the wall calendar."""
    d, m, mo = date.split()
    return (f'<span aria-label="{date}" style="width: {s}px; flex: none; border-radius: 12px; overflow: hidden; background: #fff; display: flex; flex-direction: column; text-align: center"><span style="background: {MINT}; color: {NAVY}; font-size: 12px; font-weight: 700; line-height: 18px">{d}</span>'
            f'<span style="{MF}; font-size: 24px; font-weight: 600; color: {INK}; line-height: 28px; padding-top: 2px">{m}</span><span style="font-size: 12px; font-weight: 700; color: {SOFT}; line-height: 14px; padding-bottom: 5px">{mo}</span></span>')


def owes_hero(greet, badge="Live", days=False):
    """One figure: what Mukasa owes them, and the day it comes."""
    b = day.BILL
    w = ""
    if days:
        ds = "SSMTWTFS"
        assert len(ds) == b["days"] + 1
        def c(i, t):
            last, first = i == b["days"], i == 0
            s = f"background: {MINT}; color: {NAVY}" if last else "background: #fff; color: " + NAVY if first else f"background: rgba(255,255,255,.1); color: {ON}"
            return f'<span style="flex: 1; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; {s}">{ic("cash", 18, 2.2) if last else t}</span>'
        w = row(*[c(i, t) for i, t in enumerate(ds)], gap=5)
    return k.hero(k.hello(greet, "Sat 17 Oct", badge), row(grow(k.over("Mukasa owes you"), k.big(n(day.owed), 34), gap=2), leaf(b["due"]), a="flex-end"), w, extra="padding-bottom: 20px")


def yes(t="Yes", tone="good", icon="check"):
    bg, fg = {"good": (GOODBG, GOOD), "bad": (k.BADBG, BAD), "blue": ("#E4E6FA", "#3A3F9B")}[tone]
    return f'<button type="button" style="flex: none; height: 48px; padding: 0 14px 0 10px; border: 0; border-radius: 999px; background: {bg}; color: {fg}; font-size: 15px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap">{ic(icon, 20, 3)}{t}</button>'


def item(l, right=None, qty=None, gone=False, pad=14):
    """A line of an ask: what, how many (the big figure), their price, and the answer it starts at."""
    name, icon, q, u, p = l
    x = "text-decoration: line-through;" if gone else ""
    fig = row(mono(q if qty is None else qty, 28, 600, FAINT if gone else INK, x + "line-height: 32px"), txt(u, 13, 600, SOFT), mono(f"× {n(p)}", 13, 500, SOFT), gap=5, a="baseline")
    return row(tile(icon, "plain" if gone else "blue", 52), grow(txt(name, 15, 700, FAINT if gone else INK, x + "white-space: nowrap"), fig, gap=1), yes() if right is None else right, gap=12, extra=f"padding: {pad}px 0")


def face_head(title, sub, wait, s=52):
    chip = f'<span style="flex: none; height: 32px; padding: 0 11px 0 8px; border-radius: 999px; background: {WARNBG}; color: {WARNINK}; display: inline-flex; align-items: center; gap: 5px">{ic("clock", 17, 2.2)}{mono(wait, 14, 600, WARNINK)}</span>' if wait else ""
    return row(k.av("DO", s), grow(txt(title, 20 if len(title) < 12 else 18, 700, INK, "letter-spacing: -.01em; white-space: nowrap"), txt(sub, 13, 600, SOFT), gap=0), chip, gap=12)


def ask_dock(sl, total=T0, words="Yes · all 2", who="Denis", was=None, flat=False, extra="", tail=None):
    """The foot of an ask: what Denis hears, the money, the slide. flat = the foot of a card."""
    t = (told(who, words, True) if words else "<span></span>") if tail is None else tail
    top = row(t, col(struck(n(was), 13, ON) if was else "", mono(n(total) if total else "", 22, 600, "#fff", "line-height: 26px; min-height: 26px"), gap=0, extra="align-items: flex-end"), extra="justify-content: space-between")
    rad = "0 0 19px 19px" if flat else "24px"
    if flat: return f'<div style="background: {NAVY}; border-radius: {rad}; padding: 12px 12px 14px; display: flex; flex-direction: column; gap: 10px">{top}{extra}{sl}</div>'
    return k.dock(top, extra, sl, inline=True)


def ask_card(sl=None, lines=None, wait=None, foot=None, title="Denis asks", sub="Buyer · 2 items"):
    ls = lines or [item(l) for l in day.ASK]
    body = "".join(f'<div style="border-top: 1px solid {LINE}">{l}</div>' for l in ls)
    return (f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12)"><div style="padding: 14px 12px 2px">{face_head(title, sub, wait or f"{mins(ASKED, OPENED)} min")}<div style="height: 12px"></div>{body}</div>'
            f'{foot or ask_dock(sl or k.slide("Yes · all 2"), flat=True)}</div>')


def track(steps, cur, dark=False, wait=False):
    """What happens, as steps: [(word, icon, time)]; before cur = done, cur = now, after = dashed."""
    out = ""
    for i, (w, icn, t) in enumerate(steps):
        done, on = i < cur, i == cur
        if done: s = f"background: {'rgba(111,220,176,.18)' if dark else GOODBG}; color: {MINT if dark else GOOD}"
        elif on: s = f"background: {MINT}; color: {NAVY}; box-shadow: 0 0 0 5px rgba(111,220,176,.22)" if dark else f"background: #fff; border: 2.5px solid {NAVY}; box-sizing: border-box; color: {NAVY}; box-shadow: 0 0 0 4px rgba(22,32,60,.10)"
        else: s = f"border: 1.5px dashed {'#6C789A' if dark else DASH}; color: {ON if dark else FAINT}; box-sizing: border-box"
        ln = "" if i == 0 else f'<span style="position: absolute; top: 17px; left: calc(-50% + 21px); right: calc(50% + 21px); height: 2px; border-radius: 2px; background: {(MINT if dark else GOOD) if i <= cur else ("rgba(255,255,255,.18)" if dark else LINE)}"></span>'
        c = (MINT if on else "#fff" if done else ON) if dark else (INK if on else GOOD if done else FAINT)
        out += (f'<span style="flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px">{ln}<span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; {s}">{ic("check" if done else icn, 18, 2.4)}</span>'
                f'<span style="font-size: 12px; font-weight: {700 if on or done else 600}; color: {c}; line-height: 14px; text-align: center; white-space: nowrap">{w}</span>{mono(t, 12, 500, ON if dark else SOFT) if t else ""}</span>')
    return f'<div style="display: flex">{out}</div>'


NEXT = [("Yes", "check", ""), ("Coming", "truck", ""), ("Ready", "box", ""), ("Paid", "cash", "")]
def next_card(cur=0, t=""): return card(track([(w, i, t if x == 0 else "") for x, (w, i, _) in enumerate(NEXT)] if t else NEXT, cur), pad="14px 8px 12px")
def trip(cur):
    ts = [ANSWERED, P["off"], P["ready_at"], P["got_at"], P["checked"]]
    return track([(w, i, ts[x] if x <= cur else "") for x, (w, i) in enumerate([("Yes", "check"), ("Coming", "truck"), ("Ready", "box"), ("Paid", "cash"), ("Checked in", "shop")])], cur, True)


def dark_btn(icon, label): return k.round_btn(icon, "dark", 44, label)
def sheet_hero(*x):
    return f'<div style="background: {NAVY3}; height: 40px"></div><div style="margin-top: -28px; background: {NAVY}; color: #fff; border-radius: 26px; padding: 10px 16px 18px; display: flex; flex-direction: column; gap: 14px"><span style="width: 40px; height: 5px; border-radius: 999px; background: #5A6688; align-self: center"></span>{"".join(x)}</div>'
def who_strip(who, sub, call=True): return row(k.av(who, 44), grow(txt(k.PEOPLE[who][2], 17, 700, "#fff"), txt(sub, 13, 600, ON), gap=0), dark_btn("call", "Call Denis") if call else "", dark_btn("x", "Close"), gap=10)


def red_btn(t, st="ready", icon="chev"):
    s = {"ready": f"background: {RED}; color: #fff; box-shadow: 0 8px 20px rgba(201,58,48,.28)", "pressed": f"background: {REDDEEP}; color: #fff; transform: scale(.98)", "off": f"background: {TILE}; color: {FAINT}", "busy": f"background: {NAVY2}; color: #fff"}[st]
    i = ic("spin" if st == "busy" else icon, 22, 2.6)
    return f'<button type="button"{" disabled" if st in ("off", "busy") else ""} style="width: 100%; height: 60px; border: 0; border-radius: 18px; font-size: 19px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; {s}">{t}{i}</button>'


def brand():
    return row(f'<span style="width: 48px; height: 48px; border-radius: 14px; background: #fff; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic("shop", 26)}</span>', grow(txt("Mukasa Hardware", 19, 700, "#fff"), txt("Supplier", 13, 700, MINT), gap=0), gap=12)


# ── 1 · open ─────────────────────────────────────────────────────────────────
def glimpse(lead, a, b, ml, w=246):
    return f'<div style="margin-left: {ml}px; width: {w}px; box-sizing: border-box; border-radius: 18px; background: {NAVY2}; border: 1px solid rgba(255,255,255,.1); padding: 11px 14px 11px 12px; display: flex; align-items: center; gap: 12px">{lead}{txt(a, 16, 700, "#fff", "flex: 1; white-space: nowrap")}{b}</div>'
dot = lambda c, icon: f'<span style="width: 38px; height: 38px; flex: none; border-radius: 999px; background: {c}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic(icon, 21, 2.6)}</span>'
tick = f'<span style="color: {MINT}; display: inline-flex; align-items: center; gap: 5px; font-size: 15px; font-weight: 700">{ic("check", 18, 3)}Yes</span>'
me_card = card(row(k.av("NS", 48), grow(txt("Namanve Sheets", 17, 700), mono(NUM, 13, 500, SOFT)), f'<span style="color: {GOOD}">{ic("check", 24, 3)}</span>', gap=12), pad="12px 14px")
invited = row(k.av("ML", 28), txt("Moses · Sourcing", 13, 700, INK, "flex: 1"), told("Moses", "In the app"), gap=8, extra="padding: 0 4px; min-height: 44px")
paper = lambda top, *x: f'<div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {BG}; border-radius: 28px 28px 0 0; padding: 20px 16px 0; display: flex; flex-direction: column; gap: 14px">{"".join(x)}</div>'
p1 = k.phone(f'<div style="background: {NAVY}; height: 560px; padding: 24px 20px 0; box-sizing: border-box; display: flex; flex-direction: column">{brand()}<div style="height: 34px"></div>'
             + col(glimpse(k.av("DO", 38), "Denis asks", tick, 0, 246), glimpse(dot("#F5B26B", "truck"), "Denis is coming", tick.replace("Yes</", "Ready</"), 18, 266), glimpse(dot(MINT, "cash"), "Paid", mono(n(day.pick_paid), 17, 600, MINT), 36, 284), gap=12)
             + f'<div style="height: 34px"></div><div style="font-size: 32px; font-weight: 700; line-height: 38px; letter-spacing: -.01em; color: #fff">Say Yes.<br><span style="color: {MINT}">Get paid.</span></div></div>',
             paper(500, me_card, red_btn("Open"), invited))

# ── 2 · PIN ──────────────────────────────────────────────────────────────────
def dots(f, tone="#fff", here=True):
    return row(*[f'<span style="width: 54px; height: 60px; box-sizing: border-box; border-radius: 16px; border: 2px solid {MINT if here and i == f else tone if i < f else "rgba(255,255,255,.22)"}; background: rgba(255,255,255,.06); display: flex; align-items: center; justify-content: center">' + (f'<span style="width: 16px; height: 16px; border-radius: 999px; background: {tone}"></span>' if i < f else "") + '</span>' for i in range(4)], gap=12)


def pinpad(h=62, off=False):
    b = lambda t, s="": f'<button type="button"{" disabled" if off else ""} style="height: {h}px; border: 1px solid {LINE}; border-radius: 16px; background: {TILE if off else "#fff"}; color: {FAINT if off else INK}; {MF}; font-size: 28px; font-weight: 600; display: flex; align-items: center; justify-content: center; {s}">{t}</button>'
    return f'<div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 8px">{"".join(b(x) for x in "123456789")}<span></span>{b("0")}{b(ic("del", 26), "border-color: transparent; background: none").replace("<button", "<button aria-label=\"Rub out\"")}</div>'


num_row = lambda: f'<div style="min-height: 52px; box-sizing: border-box; border-radius: 16px; background: rgba(255,255,255,.08); padding: 0 14px; display: flex; align-items: center; gap: 10px; color: {ON}">{ic("phone", 20)}{mono(NUM, 16, 600, "#fff", "flex: 1")}<span style="color: {MINT}">{ic("check", 20, 3)}</span></div>'
new_pin = lambda r="": card(row(tile("lock", "plain", 40), grow(txt("Ask for a new PIN", 15, 700), told("Moses", "New PIN asked"), gap=3), r or ic("chev", 20, 2, FAINT), gap=12, extra="min-height: 44px"), pad="8px 12px")
pin_box = lambda f, *x, tone="#fff", here=True: f'<div style="background: {NAVY}; border-radius: 24px; padding: 18px 16px; display: flex; flex-direction: column; align-items: center; gap: 12px">{dots(f, tone, here)}{"".join(x)}</div>'
p2 = k.phone(f'<div style="background: {NAVY}; height: 400px; padding: 24px 20px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 20px">{brand()}{num_row()}<div style="display: flex; flex-direction: column; align-items: center; gap: 20px; padding-top: 14px">{txt("Your PIN", 26, 700, "#fff")}{dots(3)}</div></div>',
             paper(356, pinpad(), new_pin()))

# ── 3 · an ask waits ─────────────────────────────────────────────────────────
p3 = k.phone(owes_hero("Good morning"), k.body(ask_card(), next_card(), gap=12, pad="14px 16px 0"), k.tabbar("Today", {"Today": 1}))

# ── 4 · one line differs ─────────────────────────────────────────────────────
def fig_field(label, value, on=False, was="", flex=1, after=""):
    cur = f'<span style="width: 2px; height: 26px; background: {NAVY}"></span>' if on else ""
    return (f'<div style="flex: {flex}; min-width: 0; box-sizing: border-box; height: 72px; border-radius: 14px; border: {f"2px solid {NAVY}" if on else f"2px solid {TILE}"}; background: {"#fff" if on else TILE}; padding: 7px 11px; display: flex; flex-direction: column; justify-content: space-between">'
            f'<span style="display: flex; justify-content: space-between; align-items: center; height: 18px">{txt(label, 12, 600, SOFT)}{was}</span><span style="display: flex; align-items: center; gap: 3px">{value}{cur}{after}</span></div>')


def edit(l, tag, price=None, qty=None, out=True, on="price"):
    """The one line they touched: Out, how many and the price, all on it."""
    name, icon, q, u, p = l
    return (f'<div style="background: #fff; border: 2px solid {NAVY}; border-radius: 20px; padding: 12px; display: flex; flex-direction: column; gap: 12px">'
            + row(tile(icon, "blue", 48), grow(txt(name, 16, 700), row(tag), gap=4), pill("Out", "line", "x", 48) if out else "", gap=12)
            + row(fig_field("How many", mono(q if qty is None else qty, 24), on == "qty", after=txt(u, 13, 600, SOFT, "margin-left: 3px") if qty is None else mono(f"of {q}", 14, 500, SOFT, "margin-left: 5px")),
                  fig_field("Price", mono(n(price or p) if price != 0 else "", 24), on == "price", struck(n(p)) if price else "", 1.3), gap=8) + '</div>')


strip4 = row(k.round_btn("x", "white", 44), k.av("DO", 44), grow(txt("Denis asks", 19, 700), txt("Buyer · 2 items", 13, 600, SOFT), gap=0), k.chip(mono(f"{mins(ASKED, SEEN)} min", 14, 600, WARNINK), "warn", "clock"), gap=10)
new_tag, S4 = k.chip("New price", "blue", "tag"), "Send · Yes, 1 new price"
line4 = card(item(G28, pad=8), pad="2px 12px")
def dock4(sl, inline=False, pad=True): 
    top = row(told("Denis, Moses", "New price", True), col(struck(n(T0), 13, ON), mono(n(T1), 22, 600, "#fff", "line-height: 26px"), gap=0, extra="align-items: flex-end"), extra="justify-content: space-between")
    return k.dock(top, k.keypad(46, True) if pad else "", sl, inline=inline)
p4 = k.phone(k.body(strip4, line4, edit(RIDGE, new_tag, NOW), gap=12, pad="18px 16px 0"), dock4(k.slide(S4)))

# ── 5 · Denis is coming ──────────────────────────────────────────────────────
def cells(have, asked, cols=20):
    return f'<div aria-hidden="true" style="display: grid; grid-template-columns: repeat({cols},1fr); gap: 3px">' + "".join(f'<span style="height: 16px; border-radius: 3px; box-sizing: border-box; {"background: " + NAVY if i < have else "border: 1.5px dashed " + FAINT}"></span>' for i in range(asked)) + '</div>'


def setter(v):
    b = lambda i, l: f'<button type="button" aria-label="{l}" style="width: 60px; height: 60px; flex: none; border: 0; border-radius: 18px; background: {TILE}; color: {INK}; display: flex; align-items: center; justify-content: center">{ic(i, 26, 2.4)}</button>'
    f = f'<span style="flex: 1; height: 60px; box-sizing: border-box; border: 2px solid {NAVY}; border-radius: 18px; display: flex; align-items: baseline; justify-content: center; gap: 7px; line-height: 56px">{mono(v, 34)}{mono("of " + str(P["asked"]), 16, 500, SOFT)}</span>'
    return row(b("minus", "One less"), f, b("plus", "One more"), gap=8)


def ready_card(v): return card(col(row(tile("roof", "blue", 48), grow(txt(P["item"], 16, 700), mono(f"× {n(P['price'])}", 13, 500, SOFT)), k.chip(f"{P['asked'] - v} short", "warn") if v and v < P["asked"] else "", gap=12), setter(v), cells(v, P["asked"]), gap=12), pad="12px")
def dock5(sl, v=P["ready"], inline=False, tail=None):
    top = row(col(row(ic("cash", 18, 2, ON), txt("Denis pays cash", 14, 700, "#fff"), gap=6), told("Denis", f"Ready · {v} of {P['asked']}", True) if tail is None else tail, gap=4), col(struck(n(day.pick_asked), 13, ON) if v < P["asked"] else "", mono(n(v * P["price"]), 22, 600, "#fff", "line-height: 26px"), gap=0, extra="align-items: flex-end"), extra="justify-content: space-between")
    return k.dock(top, sl, inline=inline)


def ridge_wait(): return card(row(tile("ridge", "plain", 44), grow(txt(RIDGE[0], 15, 700), row(struck(n(WAS), 13), mono(f"→ {n(NOW)}", 14, 600), gap=6), gap=3), col(k.frm("DO", verb="With"), mono(ANSWERED, 12, 500, FAINT, "text-align: right"), gap=3, extra="align-items: flex-end"), gap=12), pad="10px 12px")
big_word = lambda icon, w, s, right="": row(f'<span style="width: 52px; height: 52px; flex: none; border-radius: 16px; background: {MINT}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic(icon, 28, 2.2)}</span>', grow(txt(w, 26, 700, "#fff", "letter-spacing: -.01em; line-height: 30px"), txt(s, 14, 600, ON), gap=0), right, gap=12)
p5 = k.phone(sheet_hero(who_strip("DO", "Buyer · Mukasa Hardware"), big_word("truck", "Coming", f'Set off <span style="{MF}">{P["off"]}</span> · {mins(P["off"], "11:50")} min'), trip(1)),
             k.body(ready_card(P["ready"]), ridge_wait(), gap=12, pad="14px 16px 0"), dock5(k.slide(f"Ready · {of}")))

# ── 6 · where it is ──────────────────────────────────────────────────────────
def paid_card(fig, who, sub, t):
    return card(row(tile("cash", "good", 48), grow(txt("Paid", 13, 700, GOOD), mono(n(fig), 24, 600, GOOD, "line-height: 28px"), gap=0), col(row(k.av(who, 22), txt(sub, 13, 700, INK), gap=6), mono(t, 12, 500, SOFT), gap=3, extra="align-items: flex-end"), gap=12), pad="12px", extra=f"background: {GOODBG}; border-color: #BFE3CC").replace(f"background: {GOODBG}; color: {GOOD}; display", f"background: #fff; color: {GOOD}; display")


def counts():
    """The same goods at each hand: the bars end level when they agree."""
    r = lambda w, v, c: row(txt(w, 13, 700, SOFT, "width: 72px; flex: none"), f'<span style="flex: 1; height: 12px; border-radius: 6px; background: {TILE}; overflow: hidden; display: flex"><span style="width: {v / P["asked"] * 100:.1f}%; background: {c}; border-radius: 6px"></span></span>', mono(v, 16, 600, GOOD if c == GOOD else INK, "width: 26px; text-align: right"), gap=10, extra="height: 30px")
    return card(col(row(tile("roof", "blue", 44), txt(P["item"], 15, 700, INK, "flex: 1"), k.chip("Agrees", "good", "check"), gap=12), col(r("Asked", P["asked"], DASH), r("Collected", P["ready"], NAVY), r("Checked in", P["ready"], GOOD), gap=2), gap=8), pad="10px 12px")


two = lambda *b: row(*b, gap=8)
wide = lambda t, icon, tone="line": pill(t, tone, icon, 52, "flex: 1; border-radius: 16px; border-color: " + LINE)
nr = lambda t="Not right", tone="line": two(wide("Call", "call"), wide(t, "alert", tone))
p6 = k.phone(sheet_hero(who_strip("DO", "Buyer · Mukasa Hardware", False), big_word("shop", "Checked in", f'<span style="{MF}">{P["ready"]}</span> · agrees', col(k.av("MK", 32), txt("Musa", 12, 600, ON), gap=2, extra="align-items: center")), trip(4)),
             k.body(paid_card(day.pick_paid, "DO", "Cash", P["got_at"]), counts(), ridge_wait(), gap=10, pad="12px 16px 0"),
             f'<div style="position: absolute; left: 16px; right: 16px; bottom: 16px">{nr()}</div>')

# ── 7 · nothing waits ────────────────────────────────────────────────────────
clear = card(row(f'<span style="width: 44px; height: 44px; flex: none; border-radius: 999px; background: {GOOD}; color: #fff; display: flex; align-items: center; justify-content: center">{ic("check", 28, 2.8)}</span>', txt("Nothing waits", 19, 700, GOOD, "flex: 1"), gap=12), pad="12px 14px", extra=f"background: {GOODBG}; border-color: #BFE3CC")
V = day.ITEM
DONE = [(P["checked"], "MK", "Checked in", f"{P['ready']}", INK), (P["got_at"], "DO", "Paid", n(day.pick_paid, True), GOOD), (P["ready_at"], "DO", "Ready", of, INK), ("10:25", "ML", V["name"], n(V["price"]), INK), (ANSWERED, "DO", G28[0], "Yes", GOOD)]
assert [d[0] for d in DONE] == sorted((d[0] for d in DONE), reverse=True)
done_rows = card(*[f'<div style="{"border-top: 1px solid " + LINE if i else ""}">{row(k.av(w, 28), txt(a, 15, 700, INK, "flex: 1; white-space: nowrap"), mono(f, 15, 600, c), mono(t, 12, 500, FAINT, "width: 38px; text-align: right"), gap=10, extra="min-height: 43px")}</div>' for i, (t, w, a, f, c) in enumerate(DONE)], pad="2px 12px")
p7 = k.phone(owes_hero("Good afternoon", days=True), k.body(clear, k.sec("Done today", str(len(DONE))), done_rows, ridge_wait(), gap=10, pad="14px 16px 0"), k.tabbar("Today"))


# ── beside the phones ────────────────────────────────────────────────────────
def piece(label, note, *inner, bg=BG):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {bg}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)


def notice(who, title, sub, *btns, when="now"):
    """A push on the lock screen, with its own answer."""
    return (f'<div style="background: #fff; border-radius: 22px; padding: 14px; display: flex; flex-direction: column; gap: 12px">{row(ic("shop", 16, 2, SOFT), txt("Mukasa Hardware", 13, 700, SOFT, "flex: 1"), mono(when, 12, 500, FAINT), gap=6)}'
            f'{row(k.av(who, 44), grow(txt(title, 17, 700), sub, gap=3), gap=12)}{row(*btns, gap=8) if btns else ""}</div>')


things = lambda *x: row(*[f'<span style="display: inline-flex; align-items: center; gap: 6px">{ic(i, 18, 2, "#3A3F9B")}{mono(q, 18)}</span>' for i, q in x], gap=16)
nb = lambda t, tone="navy", icon="": pill(t, tone, icon, 48, "flex: 1")
lock = (f'<div style="position: relative; width: 360px; height: 780px; box-sizing: border-box; border-radius: 32px; overflow: hidden; background: {NAVY3}; padding: 44px 14px 0; display: flex; flex-direction: column; gap: 10px"><div style="text-align: center">{mono(ASKED, 64, 500, "#fff", "line-height: 70px")}<br>{txt("Saturday 17 October", 15, 600, "#D5DBEA")}</div><div style="height: 14px"></div>'
        + notice("DO", "Denis asks", col(things(("roof", G28[2]), ("ridge", RIDGE[2])), mono(n(T0), 14, 600, SOFT), gap=4), nb("Yes · all 2", icon="check"), nb("Open", "soft"))
        + f'<div style="text-align: center; padding: 4px 0">{ic("down", 22, 2.4, ON)}</div>'
        + k.toast(f"Yes · all 2<br>{told('Denis', 'Yes · all 2', True, True)}").replace("0 6px 20px", "0 0 0")
        + f'<div style="height: 10px"></div>' + notice("DO", "Denis is coming", things(("roof", P["asked"])), nb(f"Ready · {P['asked']}", icon="check"), nb("Open", "soft"), when=P["off"]) + '</div>')
label = lambda t, x: f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}{f" · <span style={chr(34)}{MF}{chr(34)}>{x}</span>" if x else ""}</div>'
q1 = G28[2] * G28[4]
not_needed = piece("3 · Not needed", "one line dropped · the slide counts what is left", k.banner(f"Not needed · {RIDGE[0]}", "", "blue", "ban"),
                   ask_card(sub="Buyer · 1 item", wait="4 min", lines=[item(G28), item(RIDGE, txt("Not needed", 13, 700, SOFT), gone=True)], foot=ask_dock(k.slide("Yes · 60"), q1, "Yes · 60", flat=True)))
again = piece("3 · Asked again", "after 30 min with no answer", ask_card(title="Denis asks again", wait="30 min"))
later = piece("5 · Not today", "Denis puts it off", card(row(k.av("DO", 44), grow(txt("Not today", 17, 700), txt(f"{P['item']} · {P['asked']}", 13, 600, SOFT)), tile("calendar", "warn", 44), gap=12)))
SHORT = 40
v4 = lambda sl, total, words: ask_dock(sl, total, words, was=T0)
short = piece("4 · Not all of it", "tap 60 · type 40 · slide", edit(G28, k.chip("Short", "warn"), qty=SHORT, on="qty"), v4(k.slide(f"Send · {SHORT} of {G28[2]}, 1 Yes"), T0 - (G28[2] - SHORT) * G28[4], f"Short · {SHORT} of {G28[2]}"))
out = piece("4 · One is Out", "tap Yes, it is Out · slide", card(item(G28), f'<div style="border-top: 1px solid {LINE}">{item(RIDGE, yes("Out", "bad", "x"), gone=True)}</div>', pad="2px 12px"), v4(k.slide("Send · 1 Yes, 1 Out"), q1, "Out · Ridge cap 3 m"))
back = piece("6 · Goes back to you", "with Denis's next trip", card(row(tile("back2", "warn", 44), grow(txt("Goes back to you", 16, 700), txt(f"{RIDGE[0]} · next trip", 13, 600, SOFT)), mono(2, 24), gap=12)))
fixed = piece("6 · Denis answers", "Corrected or Kept as it was", card(row(k.av("DO", 44), grow(txt("Corrected", 17, 700, GOOD), row(struck(54, 15), mono(f"→ {P['ready']}", 17), txt("Checked in", 13, 600, SOFT), gap=6)), gap=12)))


# ── states ───────────────────────────────────────────────────────────────────
def title(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 8px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


bad = lambda t: k.banner(t, "Your answer is kept", "bad", "alert")
off = lambda s="Kept on this phone": k.banner("Not sent yet", s, "warn", "wifi")
RETRY = k.slide("Try again", "ready", "retry")
skel = lambda: row(f'<span style="width: 48px; height: 48px; border-radius: 12px; background: {TILE}"></span>', col(f'<span style="width: 120px; height: 13px; border-radius: 6px; background: {TILE}"></span>', f'<span style="width: 76px; height: 17px; border-radius: 6px; background: {TILE}"></span>', gap=8), gap=12, extra="padding: 11px 0")
done_yes = lambda t="Yes · all 2", s=None: card(row(k.av("DO", 44), grow(txt(t, 17, 700, GOOD), told("Denis", s or t, done=True)), pill("Change", "line"), gap=12))
s1 = k.states({
    "default": me_card + red_btn("Open"), "pressed": me_card + red_btn("Open", "pressed"), "disabled": k.banner("This link is old", "", "warn", "link") + red_btn("Open", "off") + card(row(k.av("ML", 40), txt("Moses · Sourcing", 15, 700, INK, "flex: 1"), pill("Ask"), gap=12)),
    "sending": me_card + red_btn("Opening", "busy"), "success": k.toast(f"Open<br>{told('Moses', 'In the app', True, True)}", False) + next_card(), "error": k.banner("It did not open", "", "bad", "alert") + me_card + red_btn("Try again", icon="retry"),
    "offline": k.banner("No signal", "Opens when it is back", "warn", "wifi") + me_card + red_btn("Open", "off"), "empty": k.empty("link", "No link", "", pill("Use PIN"))}, {"default": "the link · Open", "disabled": "used once, or over 7 days", "sending": "never a green tick", "success": "lands on phone 3 or 7", "offline": "sends itself when signal is back", "empty": "leads to phone 2"})
wh = lambda t, c="#fff": txt(t, 15, 700, c)
s2 = k.states({
    "default": pin_box(3), "pressed": pin_box(4, here=False), "disabled": k.banner("PIN locked", "", "bad", "lock") + pin_box(0, here=False) + new_pin(pill("Ask")),
    "sending": pin_box(4, row(ic("spin", 20, 2.4, "#fff"), wh("Opening")), here=False), "success": pin_box(4, row(ic("check", 20, 3, MINT), wh("Open", MINT)), tone=MINT, here=False),
    "error": pin_box(4, wh("Wrong PIN · 4 tries left", "#F0A8A0"), tone="#F0A8A0", here=False) + new_pin(), "offline": k.banner("No signal", "Opens when it is back", "warn", "wifi") + pin_box(4, here=False), "empty": pin_box(0)},
    {"default": "three of four typed", "pressed": "the fourth opens it · no button", "disabled": "5 wrong tries", "error": "the number is kept", "empty": "nothing typed"})
s3 = k.states({
    "default": ask_card(), "pressed": ask_card(k.slide("Yes · all 2", "pressed")), "disabled": ask_card(lines=[skel(), skel()], foot=ask_dock(k.slide("Loading", "off"), 0, tail="<span></span>", flat=True)),
    "sending": ask_card(foot=ask_dock(k.slide("Sending", "busy"), tail="<span></span>", flat=True)), "success": k.toast(f"Yes · all 2<br>{told('Denis', 'Yes · all 2', True, True)}") + done_yes() + next_card(1, "09:06"),
    "error": bad("Not sent") + ask_card(foot=ask_dock(RETRY, tail="<span></span>", flat=True)), "offline": off() + card(row(k.av("DO", 44), grow(txt("Yes · all 2", 17, 700), row(k.chip("Sends itself", "warn", "clock"))), pill("Undo", "line", "undo"), gap=12)), "empty": clear},
    {"default": "7 taps today · 1 slide", "disabled": "the lines are still coming", "success": "10 s to undo · Change until Denis sets off", "error": "every line stays as set", "offline": "sends itself when signal is back", "empty": "phone 7"})
s4 = k.states({
    "default": edit(RIDGE, new_tag, NOW) + dock4(k.slide(S4), True, False), "pressed": edit(RIDGE, new_tag, NOW) + dock4(k.slide(S4, "pressed"), True, False),
    "disabled": edit(RIDGE, new_tag, 0) + ask_dock(k.slide("Type the price", "off"), tail="<span></span>"), "sending": edit(RIDGE, new_tag, NOW, on="") + ask_dock(k.slide("Sending", "busy"), T1, tail="<span></span>"),
    "success": k.toast(f'Sent<br>{mono(f"New price {n(NOW)}", 12, 600, MINT)}') + row(told("Denis, Moses", "New price", done=True)) + card(item(G28), f'<div style="border-top: 1px solid {LINE}; padding: 10px 0">{row(tile("ridge", "blue", 48), grow(txt(RIDGE[0], 15, 700), row(struck(n(WAS)), mono(f"→ {n(NOW)}", 15), gap=6)), new_tag, gap=12)}</div>', pad="0 12px"),
    "error": bad("Not sent") + edit(RIDGE, new_tag, NOW, on="") + ask_dock(RETRY, T1, tail="<span></span>"), "offline": off() + card(row(tile("ridge", "blue", 48), grow(txt(RIDGE[0], 15, 700), row(struck(n(WAS)), mono(f"→ {n(NOW)}", 15), gap=6)), pill("Undo", "line", "undo"), gap=12)),
    "empty": edit(RIDGE, k.chip("Yes", "good", "check"), None, on="") + ask_dock(k.slide("Yes · all 2"))}, {"default": "typed in place", "disabled": "the price is rubbed out", "success": "60 is Yes now · the price waits for Denis", "error": "the 27,000 stays", "offline": "sends itself when signal is back", "empty": "nothing differs yet"})
s5 = k.states({
    "default": ready_card(P["ready"]) + dock5(k.slide(f"Ready · {of}"), inline=True), "pressed": ready_card(P["ready"]) + dock5(k.slide(f"Ready · {of}", "pressed"), inline=True), "disabled": ready_card(0) + dock5(k.slide("How many?", "off"), 0, True, ""),
    "sending": dock5(k.slide("Sending", "busy"), inline=True, tail=""), "success": k.toast(f"Ready · {of}<br>{told('Denis', f'Ready · {of}', True, True)}") + card(track([("Ready", "box", P["ready_at"]), ("Paid", "cash", ""), ("Checked in", "shop", "")], 1), pad="14px 8px 12px"),
    "error": bad("Not sent") + dock5(RETRY, inline=True, tail=""), "offline": off() + card(row(tile("roof", "blue", 44), grow(txt(f"Ready · {of}", 16, 700), mono(n(day.pick_paid), 13, 500, SOFT)), pill("Undo", "line", "undo"), gap=12)), "empty": k.empty("truck", "No one is coming")},
    {"default": "starts at 60 · set to 56", "disabled": "none set", "success": "Denis knows before he loads", "offline": "sends itself when signal is back"})
why = lambda a="soft", b="soft", ta=None, words=f"Not right · paid {n(day.pick_paid)}": card(col(txt("What is not right?", 15, 700), row(pill(ta or f"Paid {n(day.pick_paid)}", a, "" if ta else "cash", 52, "flex: 1.5; padding: 0 8px"), pill(f"{P['ready']} in", b, "shop", 52, "flex: 1; padding: 0 8px"), gap=8), told("Denis", words), gap=10))
s6 = k.states({
    "default": nr() + why(words="Not right"), "pressed": why("pressed"), "disabled": card(row(k.av("DO", 44), grow(txt("Not right", 16, 700), mono(f"paid {n(day.pick_paid)}", 13, 500, SOFT)), k.chip("With Denis", "warn", "clock"), gap=12)) + nr(tone="off"),
    "sending": why("busy", "off", ic("spin", 20)), "success": k.toast(f"Not right<br>{told('Denis', f'paid {n(day.pick_paid)}', True, True)}"),
    "error": bad("Not sent") + why(ta="Try again", a="navy"), "offline": off() + card(row(tile("alert", "warn", 44), grow(txt("Not right", 16, 700), mono(f"paid {n(day.pick_paid)}", 13, 500, SOFT)), pill("Undo", "line", "undo"), gap=12)), "empty": k.empty("shop", "Nothing on its way")},
    {"default": "the reason is the button", "disabled": "one question at a time", "success": "10 s to undo", "offline": "sends itself when signal is back"})

# ── the board ────────────────────────────────────────────────────────────────
c = lambda key: f"{handoffs.cheapest(handoffs.B[key])} → {sum(handoffs.B[key][5])}"
b = lambda key: f"{handoffs.B[key][4]} → {handoffs.B[key][5][0]}"
r1 = row(k.page(1, "Open", "08:40", p1, f"{b('open')} · the link, then Open"), k.page(2, "PIN", "08:41", p2, "number kept · 4 digits · no button"),
         k.page(3, "An ask waits", OPENED, p3, f"{b('yes')} · one slide"), k.page(4, "One line differs", SEEN, p4, f"{b('price')} · with opening it"), k.page(5, "Denis is coming", "11:50", p5, f"{c('ready')} · all 60; to set 56, open it"), gap=40, a="flex-start")
scores = col('<div style="height: 14px"></div>', f'<div style="width: 360px; height: 780px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px"><!--SCORES--></div>', gap=8)
r2 = row(k.page(6, "Where it is", "14:56", p6, "0 taps · Not right 1 + why"), k.page(7, "Nothing waits", "17:10", p7, f"{b('paid')} · paid when? the first figure"), scores,
         k.page("3 5", "On the lock screen", ASKED, lock, "Yes and Ready, without opening"), col(not_needed, later, back, gap=18), gap=40, a="flex-start")
invite = piece("1 · The invite", "WhatsApp · from Moses", card(row(tile("whats", "good", 44), grow(txt("Mukasa Hardware", 15, 700), txt("Open your app", 13, 600, SOFT)), ic("link", 20, 2.2, SOFT), gap=12)))
taken = piece("5 · Collected · Paid", "a push at the stall · 0 taps", notice("DO", f"Collected {P['ready']}", row(ic("cash", 18, 2, GOOD), mono(n(day.pick_paid), 18, 600, GOOD), txt("Cash", 13, 700, SOFT), gap=6), when=P["got_at"]))
counted = piece("5 · Checked in", "a push from the yard · 0 taps", notice("MK", "Checked in", row(ic("check", 18, 3, GOOD), mono(P["ready"], 18, 600, GOOD), txt("agrees", 13, 700, SOFT), gap=6), when=P["checked"]))
def block(num, t, s, *side): return row(col(title(num, t), s, gap=20, extra="width: 1560px; flex: none"), col(*side, gap=18, extra="padding-top: 48px"), gap=40, a="flex-start")
main = block("1", "Open", s1, invite) + block("2", "PIN", s2) + block("3 · 7", "Yes · the ask on Today", s3, again) + block("4", "Send · one line differs", s4, short, out) + block("5", "Ready", s5, taken, counted) + block("6", "Not right", s6, fixed)
bars = k.taps([(handoffs.B[x][1], handoffs.cheapest(handoffs.B[x]), sum(handoffs.B[x][5])) for x in ("yes", "out", "short", "price", "ready", "paid")])
top = col(k.ids("Comes in", [(25, "Open"), (1, "Asked"), (5, "Asked again"), (6, "Not needed"), (7, "Coming"), (8, "Not today"), (9, "Collected · Paid"), (10, "Checked in"), (11, "Goes back to you")], "in"),
          k.ids("Goes back", [(25, "In the app"), (26, "New PIN"), (1, "Yes"), (2, "Short"), (3, "Out"), (4, "New price"), (7, "Ready"), ("9 10", "Not right")], "out"), gap=8, extra="align-items: flex-end")
if __name__ == "__main__":
    print(k.board("Today", "Today", "supplier.html · tab 1 of 3 · Sat 17 Oct · mirrors Agent Today", r1 + r2 + main + bars, h=6600, top=top))
