"""Three answers put right (found testing the app, 29 Dec 2026): everything Out, none ready, and fewer at a new price. Run: python3 fixes.py"""
import kit as k, day, today as T, parts as pt
from kit import n, mono, txt, row, col, grow, tile, card, ic
from kit import NAVY, LINE, INK, SOFT, GOOD, WARNINK, REDSOFT, REDDEEP, MF
from parts import slide, struck

G, R, P = T.G28, T.RIDGE, T.P
OUT = k.chip("Out", "out", "ban") if "out" in getattr(k, "CHIP", {}) else T.out_chip.replace("height: 32px", "height: 28px").replace("font-size: 15px", "font-size: 13px").replace("0 12px 0 9px", "0 10px 0 8px").replace('width="16" height="16"', 'width="14" height="14"')
HAVE, NEW = 40, G[4] + 1_000
SENT = T.OPENED
TOTAL = HAVE * NEW + R[2] * R[4]


# ── the one new thing: how it ended, in place of the track ───────────────────
def ended(time, right=""):
    """Out ends it: nothing is coming, so no track and no cash. One line: Out, when, and Change while it can still change."""
    dot = f'<span style="width: 36px; height: 36px; flex: none; border-radius: 999px; background: {REDSOFT}; color: {REDDEEP}; display: flex; align-items: center; justify-content: center">{ic("ban", 18, 2.4)}</span>'
    return row(dot, grow(txt("Out", 15, 700, REDDEEP), mono(time, 12, 500, SOFT), gap=0), right, gap=10, extra="min-height: 60px")


said_row = lambda l, fig, chip: f'<div style="padding: 8px 0">{row(tile(l[1], "plain" if chip == OUT else "blue", 44), grow(txt(l[0], 15, 700), fig), chip, gap=10)}</div>'
qty = lambda t: mono(t, 13, 500, SOFT)
change = k.pill("Change", "line", "edit")
hero = T.owes_hero("Good morning, Namanve")

# ── 1 · everything is Out ────────────────────────────────────────────────────
all_out = pt.says((2, "Out"))
before = pt.ask_card(T.asks(), [pt.line(*G, h=78, on="Out"), pt.line(*R, h=78, on="Out")], pt.foot(slide(all_out), "Denis", "", "Total", 0))
after = T.group([said_row(G, qty(G[2]), OUT), said_row(R, qty(R[2]), OUT), ended(SENT, change)])
p1 = k.phone(hero, k.body(before, gap=14, pad="16px 16px 0"), k.tabbar("Today", {"Today": 1}))
p2 = k.phone(hero, k.body(after, gap=14, pad="16px 16px 0"), k.tabbar("Today"), T.done_at(all_out) if hasattr(T, "done_at") else f'<div style="position: absolute; left: 12px; right: 12px; bottom: 84px">{pt.done(all_out, "Denis", False)}</div>')

# ── 2 · none of it is ready ──────────────────────────────────────────────────
none_row = said_row(G, qty(f"0 of {P['asked']}"), OUT)
p3 = k.phone(hero, k.body(T.group([none_row, ended("11:50", k.round_btn("call", "plain", 44, "Call Denis"))]), T.waiting, gap=16, pad="16px 16px 0"), k.tabbar("Today"), f'<div style="position: absolute; left: 12px; right: 12px; bottom: 84px">{pt.done("Out", "Denis", False)}</div>')

# ── 3 · fewer, at a new price ────────────────────────────────────────────────
BOTH = "1 Short + new price · 1 Yes"
faces = "Denis, Moses"
p4 = k.phone(k.body(T.asks(1, lead=k.round_btn("x", "white", 44), s=44), pt.editor(*G, new=NEW, have=HAVE, focus="price", on="Short"), card(pt.line(*R, h=58), pad="0 9px"), gap=10, pad="12px 16px 0"),
             pt.foot(slide(BOTH), faces, "", "", TOTAL, T.ups("+1,000"), "dock"))
fig = col(f'<span style="{MF}; font-size: 14px; font-weight: 600; color: {WARNINK}">{HAVE} of {G[2]}</span>', row(struck(G[4]), mono(f"→ {n(NEW)}", 15), gap=6), gap=1)
track = T.chain(1, None, [SENT], extra=T.change)
p5 = k.phone(hero, k.body(T.group([said_row(G, fig, pt.held("DO")), said_row(R, qty(R[2]), k.chip("Yes", "good", "check"))]), track, gap=14, pad="16px 16px 0"), k.tabbar("Today"), f'<div style="position: absolute; left: 12px; right: 12px; bottom: 84px">{pt.done(BOTH, faces, False)}</div>')

phones = row(k.page("1a", "Everything is Out", "before the slide", p1, "no track, no cash: nothing will come"), k.page("1b", "Sent", SENT, p2, "was: a green Yes, and Coming still to come"),
             k.page(2, "None ready", "11:50", p3, "was: a green Ready, and Denis pays cash"), k.page("3a", "Fewer, at a new price", "before the slide", p4, "was: only New price"), k.page("3b", "Sent", SENT, p5, "was: the 40 was nowhere"), gap=40, a="flex-start")
if __name__ == "__main__": print(k.board("Fixes", "Three answers put right", "found testing the app, 29 Dec 2026 · approved by Kevin · no new screen", phones, h=1000))
