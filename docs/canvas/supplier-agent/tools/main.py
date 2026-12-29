"""Main: every hand-off between the shop and a supplier as one flow, from handoffs.py."""
import kit as k, handoffs as h
ST = {"new": ("New", "bad"), "word": ("New words", "warn")}
W = [320, 440, 230, 530, 320]
GROUPS = ["An order", "A pickup", "Prices", "Money", "The app"]
SUB = {"An order": "Denis asks, they answer", "A pickup": "Denis comes, the yard counts", "Prices": "Moses keeps them true", "Money": "Esther records and pays", "The app": "Getting in"}
FACE = {"Denis": "DO", "Moses": "ML", "Esther": "EA"}


def cell(w, *x): return f'<div style="width: {w}px; flex: none; min-width: 0; display: flex; align-items: center; gap: 8px">{"".join(x)}</div>'
def keep(t): return t.replace(" (", "\u00a0(").replace(" from ", "\u00a0from\u00a0")   # a figure never sits alone on a line
def wrap(t, s=13, w=600, c=k.INK, e=""): return f'<span style="font-size: {s}px; font-weight: {w}; color: {c}; line-height: 1.25; min-width: 0; {e}">{t}</span>'


def push(name, state, text, who=""):
    if not name: return wrap(text or "", 12, 600, k.SOFT)
    t = ST.get(state)
    faces = "".join(k.av(FACE[x.strip()], 24) for x in who.split(",") if x.strip() in FACE)
    lead = faces or k.ic("chat" if "WhatsApp" in name else "bell", 15, c=k.SOFT)
    return lead + f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column">{wrap(keep(text), 13, 700)}{k.mono(name, 11, 500, k.SOFT)}</span>' + (k.chip(*t) if t else "")


def act(kind, answers):
    if kind == "nothing" and not answers: return wrap("nothing to do", 12, 600, k.SOFT)
    if kind == "slide":
        x = f'<span style="height: 28px; padding: 0 12px 0 4px; border-radius: 999px; background: {k.NAVY}; color: #fff; display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; white-space: nowrap"><span style="width: 20px; height: 20px; border-radius: 999px; background: {k.RED}; display: flex; align-items: center; justify-content: center">{k.ic("dbl", 11, 3)}</span>{answers[0]}</span>'
        rest = answers[1:]
    elif kind == "nothing": x, rest = wrap("nothing, or", 12, 600, k.SOFT), answers
    else: x, rest = f'<span style="height: 28px; padding: 0 11px; border-radius: 999px; background: {k.NAVY}; color: #fff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; white-space: nowrap">{answers[0]}</span>', answers[1:]
    return x + "".join(f'<span style="height: 28px; padding: 0 11px; border-radius: 999px; background: #fff; border: 1.5px solid {k.NAVY}; box-sizing: border-box; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; white-space: nowrap">{r}</span>' for r in rest)


def line(x):
    i, who, _, what, word, p, a, ans, b, today = x
    num = f'<b style="width: 26px; height: 22px; flex: none; border-radius: 999px; background: {k.NAVY}; color: #fff; {k.MF}; font-size: 11px; display: flex; align-items: center; justify-content: center">{i}</b>'
    lead = k.av(who, 28) if who != "NS" else f'<span style="width: 28px; height: 28px; flex: none; border-radius: 9px; background: {k.TILE}; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center">NS</span>'
    first = "they start it" if p[1] == "none" and who == "NS" else "shown, nothing waits" if p[1] == "none" else p[2]
    c1 = cell(W[0], num, lead, f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column">{wrap(what, 13, 600)}{wrap(word, 13, 700, k.GOOD)}</span>')
    back = push(b[0], b[1], b[3], b[2]) if b[0] else wrap("closes here", 12, 600, k.SOFT)
    c5 = cell(W[4], wrap(today, 12, 600, k.SOFT))
    return f'<div style="display: flex; gap: 24px; align-items: center; min-height: 50px; padding: 4px 16px; border-top: 1px solid {k.LINE}">{c1}{cell(W[1], push(p[0], p[1], p[2]) if p[0] else wrap(first, 12, 600, k.SOFT))}{cell(W[2], act(a, ans))}{cell(W[3], back)}{c5}</div>'


def main():
    heads = "".join(f'<div style="width: {w}px; flex: none; font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: {k.SOFT}">{t}</div>' for w, t in zip(W, ["Who sends it · one word", "What reaches the supplier", "What the supplier does", "What reaches the shop", "Today"]))
    out, seen = f'<div style="display: flex; gap: 24px; padding: 0 16px">{heads}</div>', 0
    for g in GROUPS:
        rows = [x for x in h.H if x[2] == g]; seen += len(rows)
        out += f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden; flex: none"><div style="padding: 8px 16px; background: {k.TILE}; display: flex; gap: 12px; align-items: baseline">{k.txt(g, 15, 700)}{k.txt(SUB[g], 13, 600, k.SOFT, "flex: 1")}{k.mono(len(rows), 13, 600, k.SOFT)}</div>{"".join(line(x) for x in rows)}</div>'
    assert seen == len(h.H)
    c = lambda n, t, col=k.INK: k.card(k.row(k.mono(n, 28, 600, col), k.txt(t, 14, 700), gap=12), extra="flex: 1", pad="12px 18px")
    wp = [p for p in h.WORDP if p.startswith("supplier")]
    foot = k.row(c(len(h.H), "hand-offs, the same words on both sides"), c(len(h.NEWP), "pushes to add, one migration · 0199", k.BAD), c(len(wp), "pushes that change their words", k.WARN), c(0, "customers, selling prices or margins shown", k.GOOD), gap=16)
    dead = k.card(k.row(k.ic("chat", 20), k.txt("Not in the app, or no signal for a push:", 14, 700), k.txt("the same words go on WhatsApp, with the link that opens the same ask", 14, 600, k.SOFT), gap=10), pad="12px 18px")
    k.board("Main", "Every hand-off, one flow", "who sends it → what reaches the supplier → one answer → what reaches the shop", out + dead + foot, h=2165,
            top=k.row(k.chip("New", "bad"), k.txt("nothing is sent today", 13, 600, k.SOFT), k.chip("New words", "warn"), k.txt("sent today, says it differently", 13, 600, k.SOFT), gap=8))


main()
