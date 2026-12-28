"""Flow: the supplier's day and the taps, both sides, before -> after."""
import kit as k, day, handoffs as h
M = [("08:40", "hand", "Opens the link", "no PIN to type", "2 taps"), ("09:05", "bell", "Denis asks", "2 items · 2,520,000", ""), ("09:17", "dbl", "Answers", "1 Yes · 1 New price", "4 taps"), ("10:25", "tag", "Prices an item", "for Moses · 28,000", "3 taps"),
     ("11:45", "truck", "Denis is coming", "60 sheets", ""), ("12:05", "box", "Ready · 56 of 60", "Fewer on the push", "3 taps"), ("13:40", "out", "Collected · Paid", "2,128,000 cash", "0 taps"), ("14:55", "shop", "Checked in", "56 agrees", "0 taps"), ("Sat 24", "bank", "Paid", "2,660,000 · Bank", "0 taps")]
MAX = 10


def who(a, b, c1, c2):
    """One bar: their taps then the shop's."""
    u = 24
    s = lambda n, c: f'<span style="width: {n * u}px; height: 12px; background: {c}; {"border-radius: 3px" if n else ""}"></span>' if n else ""
    return f'<div style="display: flex; gap: 2px; align-items: center">{s(a, c1)}{s(b, c2)}</div>'


def job(t):
    _, j, w, c, app, n, how = t
    def r(name, x, c1, c2, strong=False):
        if not x: return ""
        return k.row(k.txt(name, 12, 700 if strong else 600, k.INK if strong else k.SOFT, "width: 74px; flex: none"), who(*x, c1, c2), k.mono(sum(x), 15 if strong else 13, 600, k.GOOD if strong else k.SOFT), gap=8, extra="min-height: 20px")
    if not w: return k.card(k.txt(j, 16, 700), k.col(r("App today", (app, 0), "#8E98AE", k.DASH), r("New", n, k.GOOD, "#8CCBAE", True), gap=3), k.txt("the link · Open. No number and no PIN to type; Moses sends it once", 13, 600, k.SOFT), extra="display: flex; flex-direction: column; gap: 10px; min-height: 142px; box-sizing: border-box; ", pad="14px 18px")
    a = k.mono("can’t today" if app is None else f"the app today: {app}", 12, 500, k.SOFT)
    return k.card(k.row(k.txt(j, 16, 700, k.INK, "flex: 1"), a), k.col(r("WhatsApp", w, "#8E98AE", k.DASH), r("A call", c, "#8E98AE", k.DASH), r("New", n, k.GOOD, "#8CCBAE", True), gap=3), k.txt(how, 13, 600, k.SOFT), extra="display: flex; flex-direction: column; gap: 10px; min-height: 142px; box-sizing: border-box", pad="14px 18px")


strip = "".join(f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px"><div style="position: relative; height: 44px"><span style="position: absolute; left: 0; right: {0 if i == len(M) - 1 else -12}px; top: 21px; height: 2px; background: rgba(255,255,255,.2)"></span><span style="position: relative; width: 44px; height: 44px; border-radius: 999px; background: {k.RED if ic == "dbl" else "#fff"}; color: {"#fff" if ic == "dbl" else k.NAVY}; display: flex; align-items: center; justify-content: center">{k.ic(ic, 21)}</span></div>{k.mono(t, 12, 500, k.ON)}{k.txt(a, 15, 700, "#fff")}{k.txt(b, 12, 600, k.ON)}{k.txt(c or "the shop", 13, 700, k.MINT if c else k.ON)}</div>' for i, (t, ic, a, b, c) in enumerate(M))
rep = [t for t in h.T if h.cheapest(t)]
A, N = sum(h.cheapest(t) for t in rep), sum(sum(t[5]) for t in rep)
score = k.row(k.mono(A, 34, 600, k.SOFT), k.ic("dbl", 22, 2.4, k.SOFT), k.mono(N, 40, 600, k.GOOD), k.txt(f"taps for {len(rep)} jobs, both sides, against the cheaper of WhatsApp and a call", 15, 700, k.INK, "flex: 1"),
              *(k.row(f'<span style="width: 14px; height: 12px; border-radius: 3px; background: {c}"></span>', k.txt(t, 13, 600, k.SOFT), gap=6) for c, t in [(k.GOOD, "their taps"), ("#8CCBAE", "the shop's taps")]), gap=14)
DO = [("check", "Every line starts at Yes, every price at Same"), ("link", "Two orders, one ask, each item once"), ("tag", "An order's answer is the price check"), ("wifi", "No signal: kept, sent by itself"), ("bell", "Paid and Checked in come to them")]
auto = k.card(k.sec("The app does these itself"), f'<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 16px">{"".join(k.row(k.tile(i, "good", 36), k.txt(t, 14, 700), gap=10) for i, t in DO)}</div>', pad="14px 18px", extra="display: flex; flex-direction: column; gap: 12px; grid-column: span 3; box-sizing: border-box")
grid = f'<div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px">{"".join(job(t) for t in h.T)}{auto}</div>'
k.board("Flow", "The supplier's day", "Sat 17 Oct 2026 · Namanve Sheets · a tap, a slide, a send counts 1; a typed figure or message counts 1 on every side; talking counts 0", f'<div style="background: {k.NAVY}; border-radius: 26px; padding: 22px 24px; display: flex; gap: 12px">{strip}</div>{score}{grid}', h=1090)
