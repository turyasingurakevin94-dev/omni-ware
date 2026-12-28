"""Main: every hand-off as one flow, from handoffs.py."""
import kit as k, handoffs as h
ST = {"now": ("Sent today", "plain"), "word": ("New words", "warn"), "new": ("New", "bad")}
GROUPS = [("Sales", ["GA", "FN", "BO"], "GA"), ("Ruth decides", ["RN"], "RN"), ("Esther sends", ["EA"], "EA"), ("Denis buys", ["DO"], "DO"), ("The yard", ["MK"], "MK"), ("Agents", ["PS"], "PS"), ("The calendar", [""], "")]
W = [400, 540, 250, 220, 420]


def cell(w, *x): return f'<div style="width: {w}px; flex: none; min-width: 0; display: flex; align-items: center; gap: 8px">{"".join(x)}</div>'
def wrap(t, s=13, w=600, c=k.INK, e=""): return f'<span style="font-size: {s}px; font-weight: {w}; color: {c}; line-height: 1.25; min-width: 0; {e}">{t}</span>'
def clock(): return f'<span style="width: 28px; height: 28px; flex: none; border-radius: 999px; background: {k.TILE}; color: {k.SOFT}; display: flex; align-items: center; justify-content: center">{k.ic("calendar", 15)}</span>'


def push(p):
    t, tone = ST.get(p[1], ("Log", "plain"))
    return k.ic("eye" if p[1] == "log" else "bell", 15, c=k.SOFT) + f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column">{wrap(p[-1], 13, 700)}{k.mono(p[0], 11, 500, k.FAINT)}</span>' + (k.chip(t, tone) if p[1] != "now" else "")


def line(x):
    i, who, what, word, p, act, wr, q, money = x
    num = f'<b style="width: 26px; height: 22px; flex: none; border-radius: 999px; background: {k.NAVY}; color: #fff; {k.MF}; font-size: 11px; display: flex; align-items: center; justify-content: center">{i}</b>'
    a = cell(W[0], num, k.av(who, 28) if who else clock(), f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column">{wrap(what, 13, 600)}{wrap(word, 12, 700, k.GOOD)}</span>')
    acts = [s.strip() for s in act.split("·")]
    if act.startswith("nothing"): m = wrap(act, 12, 600, k.FAINT)
    elif act.startswith("slide"): m = f'<span style="height: 28px; padding: 0 12px 0 4px; border-radius: 999px; background: {k.NAVY}; color: #fff; display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; white-space: nowrap"><span style="width: 20px; height: 20px; border-radius: 999px; background: {k.RED}; display: flex; align-items: center; justify-content: center">{k.ic("dbl", 11, 3)}</span>{act[8:] if len(act) > 6 else word}</span>'
    else: m = "".join(f'<span style="height: 28px; padding: 0 11px; border-radius: 999px; {"background: " + k.NAVY + "; color: #fff" if j == 0 else "background: #fff; border: 1.5px solid " + k.NAVY}; box-sizing: border-box; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; white-space: nowrap">{s}</span>' for j, s in enumerate(acts))
    w = f'<span style="height: 26px; padding: 0 9px; border-radius: 8px; background: {k.GOODBG if money else k.TILE}; color: {k.GOOD if money else k.INK}; {k.MF}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; white-space: nowrap">{wr}</span>' + (wrap("Ruth's", 12, 600, k.SOFT) if wr in ("invoice_order", "raise_credit_note") else "") if wr else wrap("no money moves", 12, 600, k.FAINT)
    b = push((q[0], q[1], (q[2] + " · " if q[2] else "") + q[3])) if q[0] else wrap("closes here", 12, 600, k.FAINT)
    return f'<div style="display: flex; gap: 20px; align-items: center; min-height: 48px; padding: 3px 16px; border-top: 1px solid {k.LINE}">{a}{cell(W[1], push(p))}{cell(W[2], m)}{cell(W[3], w)}{cell(W[4], b)}</div>'


def main():
    heads = "".join(f'<div style="width: {w}px; flex: none; font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: {k.SOFT}">{t}</div>' for w, t in zip(W, ["Who sends it · one word", "The push that arrives", "What Esther taps", "The one write", "The push back"]))
    out, seen = f'<div style="display: flex; gap: 20px; padding: 0 16px">{heads}</div>', 0
    for name, who, lead in GROUPS:
        rows = [x for x in h.H if x[1] in who]; seen += len(rows)
        out += f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden; flex: none"><div style="padding: 7px 16px; background: {k.TILE}; display: flex; justify-content: space-between">{k.txt(name, 14, 700)}{k.mono(len(rows), 13, 600, k.SOFT)}</div>{"".join(line(x) for x in rows)}</div>'
    assert seen == len(h.H)
    new = sorted({x[0] for r in h.H for x in (r[4], r[7]) if x[1] == "new"})
    word = sorted({x[0] for r in h.H for x in (r[4], r[7]) if x[1] == "word"})
    foot = k.row(k.card(k.row(k.mono(len(h.H), 28), k.txt("hand-offs, each with a push and one word", 14, 700), gap=12), extra="flex: 1", pad="12px 18px"),
                 k.card(k.row(k.mono(len(new), 28, 600, k.BAD), k.txt("pushes to add, one migration · 0196", 14, 700), gap=12), extra="flex: 1", pad="12px 18px"),
                 k.card(k.row(k.mono(len(word), 28, 600, k.WARN), k.txt("pushes that change their words", 14, 700), gap=12), extra="flex: 1", pad="12px 18px"),
                 k.card(k.row(k.mono(0, 28, 600, k.GOOD), k.txt("shillings booked in two places", 14, 700), gap=12), extra="flex: 1", pad="12px 18px"), gap=16)
    legend = k.row(f'<span style="display: inline-flex; gap: 6px; align-items: center">{k.chip("New", "bad")}{k.txt("no push today", 13, 600, k.SOFT)}</span>', f'<span style="display: inline-flex; gap: 6px; align-items: center">{k.chip("New words", "warn")}{k.txt("sent today", 13, 600, k.SOFT)}</span>', f'<span style="display: inline-flex; gap: 6px; align-items: center"><span style="width: 14px; height: 14px; border-radius: 4px; background: {k.GOODBG}; border: 1px solid {k.GOOD}"></span>{k.txt("books money or a debt", 13, 600, k.SOFT)}</span>', gap=20)
    k.board("Main", "Every hand-off, one flow", "who sends it → the push → Esther's tap → the one write → the push back", out + foot, h=2110, top=legend)


main()
