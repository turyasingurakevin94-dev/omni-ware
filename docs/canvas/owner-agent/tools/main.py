"""Main: every flow into and out of the owner's app, from flows.py."""
import kit as k, flows as h
W = [300, 330, 330, 470, 400]
SUB = {"RN": "decides prices, credit, bills and stock", "EA": "runs the money", "ML": "keeps the prices right", "DO": "buys", "GA": "sells"}
def cell(w, *x): return f'<div style="width: {w}px; flex: none; min-width: 0; display: flex; align-items: center; gap: 8px">{"".join(x)}</div>'
def wrap(t, s=13, w=600, c=k.INK, e=""): return f'<span style="font-size: {s}px; font-weight: {w}; color: {c}; line-height: 1.25; min-width: 0; {e}">{t}</span>'
def num(i, red=False): return f'<b style="width: 26px; height: 22px; flex: none; border-radius: 999px; background: {k.REDSOFT if red else k.NAVY}; color: {k.REDDEEP if red else "#fff"}; {k.MF}; font-size: 12px; display: flex; align-items: center; justify-content: center">{i}</b>'
def small(t, icon, on): return f'<span style="flex: none; height: 28px; padding: 0 11px; border-radius: 999px; background: {k.NAVY if on else "#fff"}; border: 1.5px solid {k.NAVY}; box-sizing: border-box; color: {"#fff" if on else k.INK}; font-size: 12px; font-weight: 700; display: inline-flex; gap: 5px; align-items: center; white-space: nowrap">{k.ic(icon, 13, 2.4)}{t}</span>'


def hearing(who): return ''.join(k.av(x.strip(), 26) for x in who.split(',') if x.strip() in k.PEOPLE)


def kind(x):
    i, w, task, word, now, out, (how, btn, fn), who, words, gap = x
    first = out if out.startswith("never") else out[0].upper() + out[1:]
    c1 = cell(W[0], num(i), wrap(word, 14, 700))
    c2 = cell(W[1], wrap(now, 12, 600, k.SOFT))
    c3 = cell(W[2], *( [k.ic("flag", 14, 2.2, k.WARN), wrap(first, 13, 600, k.WARNINK)] if not out.startswith("never") else [wrap("Folded, routine", 12, 600, k.SOFT)]))
    name = h.APP[w][1]
    c4 = cell(W[3], small(btn if how != "call" else f"Call {name}", "undo" if how != "call" else "call", how != "call"), hearing(who) if words else '', f'<span style="min-width: 0; display: flex; flex-direction: column">{wrap(words, 13, 700) if words else wrap(fn[0].upper() + fn[1:] if fn != "—" else "Nothing to put back", 12, 600, k.SOFT)}{k.mono(fn, 11, 500, k.SOFT, "overflow: hidden; text-overflow: ellipsis") if words else ""}</span>')
    c5 = cell(W[4], wrap(gap if gap != "—" else "Nothing missing", 12, 600, k.SOFT if gap == "—" else k.INK))
    return f'<div style="display: flex; gap: 24px; align-items: center; min-height: 44px; padding: 3px 16px; border-top: 1px solid {k.LINE}">{c1}{c2}{c3}{c4}{c5}</div>'


def group(title, sub, n, rows, face=""):
    return (f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px; overflow: hidden; flex: none"><div style="padding: 8px 16px; background: {k.TILE}; display: flex; gap: 10px; align-items: center">{face}{k.txt(title, 15, 700)}{k.txt(sub, 13, 600, k.SOFT, "flex: 1")}{k.mono(n, 13, 600, k.SOFT)}</div>{"".join(rows)}</div>')


def heads(ts, ws): return f'<div style="display: flex; gap: 24px; padding: 0 16px">{"".join(f"""<div style="width: {w}px; flex: none; font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: {k.SOFT}">{t}</div>""" for w, t in zip(ws, ts))}</div>'


W2 = [380, 300, 330, 420, 400]
def out_row(x):
    i, a, w, fn, apps, who, words, t = x
    faces = "".join(k.av(p, 28) for p in apps) or wrap("no other app", 12, 600, k.SOFT)
    hear = [k.ic('bell', 15, c=k.SOFT), hearing(who), wrap(words, 13, 700)] if words else [wrap("Nobody needs to", 12, 600, k.SOFT)]
    return f'<div style="display: flex; gap: 24px; align-items: center; min-height: 44px; padding: 3px 16px; border-top: 1px solid {k.LINE}">{cell(W2[0], num(i, True), wrap(a, 14, 700))}{cell(W2[1], k.mono(fn, 12, 500, k.SOFT))}{cell(W2[2], faces)}{cell(W2[3], *hear)}{cell(W2[4], wrap(t if t != "—" else "Nothing missing", 12, 600, k.INK if t != "—" else k.SOFT))}</div>'


def good_row(p):
    i, what, named, fn, where, note = p
    knob = f'<span style="flex: none; height: 28px; padding: 0 12px 0 4px; border-radius: 999px; background: {k.NAVY}; color: #fff; display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; white-space: nowrap"><span style="width: 20px; height: 20px; border-radius: 999px; background: {k.RED}; display: flex; align-items: center; justify-content: center">{k.ic("dbl", 11, 3)}</span>Slide</span>'
    return f'<div style="display: flex; gap: 24px; align-items: center; min-height: 44px; padding: 3px 16px; border-top: 1px solid {k.LINE}">{cell(W2[0], num(i, True), wrap(what, 14, 700))}{cell(W2[1], k.mono(fn.split(" · ")[0], 12, 500, k.SOFT))}{cell(W2[2], wrap(where, 13, 600))}{cell(W2[3], knob, wrap("names " + named, 13, 600))}{cell(W2[4], wrap(note, 12, 600))}</div>'


def main():
    out = heads(["Decision · one word", "What the log says today", "Stands out when", "Stepping in · who hears, in their words", "Missing today"], W)
    seen = 0
    for w in h.APP:
        rows = [x for x in h.K if x[1] == w]; seen += len(rows)
        out += group(f"{h.APP[w][0]} · {h.APP[w][1]}", SUB[w], len(rows), map(kind, rows), k.av(w, 28))
    assert seen == len(h.K)
    out += heads(["The owner changes", "Through", "Apps that change", "Who hears, in their words", "Missing today"], W2)
    out += group("Rules out", "from Team & rules to every app", len(h.G), map(out_row, h.G), k.av("JM", 28)) + group("For good", "a slide, with the thing named in full", len(h.P), map(good_row, h.P), k.tile("trash", s=28))
    c = lambda n, t, col=k.INK: k.card(k.row(k.mono(n, 28, 600, col), k.txt(t, 14, 700), gap=12), extra="flex: 1", pad="12px 18px")
    foot = k.row(c(len(h.K), "decision kinds, one word each"), c(len(h.STEP), "put back in one tap, the role told", k.GOOD), c(len(h.CALL), "say Call, and why"), c(1, "new push, one migration · 0203", k.WARN), c(0, "that wait for the owner", k.GOOD), gap=16)
    k.board("Main", "Every flow, in and out", "each decision a role makes → the log → stepping in → who hears · then what the owner sets, and which apps change", foot + out, h=int(__import__("os").environ.get("H", 3370)))


main()
