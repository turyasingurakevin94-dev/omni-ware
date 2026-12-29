"""Flow: the five-second check, one step-in end to end, and the taps, before -> after."""
import kit as k, day, flows as h
T = "19:05"
E = {e["id"]: e for e in day.LOG}
gap = E[32]["now"]
n, out, moving = len(day.until(T)), day.look(T), sum(v for _, v in day.STAGES[T])


def q(sec, ask, tile, today, tone):
    c, i, bg = {"good": (k.GOOD, "check", k.GOODBG), "look": (k.WARN, "eye", k.WARNBG)}[tone]
    return k.card(k.row(k.mono(sec, 15, 600, k.SOFT, "width: 16px"), k.txt(ask, 17, 700, k.INK, "flex: 1")),
                  k.row(f'<span style="width: 44px; height: 44px; border-radius: 14px; background: {bg}; color: {c}; display: flex; align-items: center; justify-content: center">{k.ic(i, 22, 2.4)}</span>', k.grow(k.txt(tile[0], 20, 700, c), k.mono(tile[1], 13, 500, k.SOFT)), gap=12),
                  k.row(k.txt("App today", 12, 700, k.SOFT, "width: 72px"), k.txt(today, 13, 600, k.SOFT)), extra="flex: 1; display: flex; flex-direction: column; gap: 14px", pad="18px")


five = k.row(
    q("1", "Is the shop on course?", (f"{day.sold(T) / day.GOAL:.0%} of the goal", f"{day.f(day.sold(T))} · {day.f(day.sold(T) - day.PACE)} ahead"), "The goal, among numbers to set", "good"),
    q("2", "Is the money right?", (gap[0].upper() + gap[1:], f"{day.f(day.A.book(T))} in hand · closed 18:12"), "Not on Today", "look"),
    q("3", "Are orders moving?", ("Moving", f"{moving} open · nothing past its limit"), "Stages, with old words", "good"),
    q("4", "Anything unusual?", (f"{len(out)} stand out", f"of {n} decided · the top 3 follow"), "Opens the whole log", "look"), gap=16, a="stretch")
W3 = "".join(f'<div style="flex: 1; min-width: 0; background: {k.TILE}; border-radius: 14px; padding: 12px 14px; display: flex; gap: 10px; align-items: center">{k.av(e["who"], 32)}{k.grow(k.txt(e["word"] + " · " + e["what"], 14, 700, k.INK, "white-space: nowrap; overflow: hidden; text-overflow: ellipsis"), k.was_now(e["was"], e["now"]) if e["was"] else k.mono(day.f(e["amount"]), 13, 600))}{k.why(e["why"])}</div>' for e in out[:3])
top3 = k.card(k.row(k.mono("5", 15, 600, k.SOFT, "width: 16px"), k.txt("Worth a look, already ranked", 17, 700, k.INK, "flex: 1"), k.txt(f"the other {n - 3} fold away", 13, 600, k.SOFT)), f'<div style="display: flex; gap: 12px">{W3}</div>', extra="display: flex; flex-direction: column; gap: 14px", pad="18px")

S = [("RN", "15:20", "Ruth sets 20%", "Markup · Cement 50 kg"), ("log", "15:20", "It is in the log", "25% → 20%, both kept"), ("eye", "19:05", "Joseph sees it first", "Every order from now"), ("undo", "19:05", "Put back", "1 tap · Undo 10 s"), ("bell", "19:05", "Ruth hears", "Joseph put it back · 25% again"), ("tag", "19:05", "Sales sells at 42,500", "new orders only")]
strip = "".join(f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px"><div style="position: relative; height: 44px"><span style="position: absolute; left: 0; right: {0 if i == len(S) - 1 else -12}px; top: 21px; height: 2px; background: rgba(255,255,255,.2)"></span><span style="position: relative; display: inline-flex">{k.av("RN", 44) if a == "RN" else f"""<span style="width: 44px; height: 44px; border-radius: 999px; background: {"#fff" if a != "undo" else k.MINT}; color: {k.NAVY}; display: flex; align-items: center; justify-content: center">{k.ic(a, 21)}</span>"""}</span></div>{k.mono(t, 12, 500, k.ON)}{k.txt(b, 16, 700, "#fff")}{k.txt(c, 13, 600, k.ON)}</div>' for i, (a, t, b, c) in enumerate(S))
rep = [t for t in h.T if t[1] is not None]
A, B = sum(t[1] for t in rep), sum(t[2] for t in rep)
score = k.row(k.mono(A, 34, 600, k.SOFT), k.ic("dbl", 22, 2.4, k.SOFT), k.mono(B, 40, 600, k.GOOD), k.txt(f"taps for the {len(rep)} jobs the owner can do today · one more can’t be done at all", 15, 700, k.INK, "flex: 1"), gap=14)
job = lambda j, a, b, how: k.card(k.row(k.txt(j, 15, 700, k.INK, "flex: 1"), k.mono("new" if a is None else "=" if a == b else f"−{a - b}", 18, 600, k.SOFT if a == b else k.GOOD)), k.col(*(k.row(k.txt(nm, 12, 600, k.SOFT, "width: 44px"), *([f'<span style="height: 8px; width: {v * 20}px; border-radius: 9px; background: {c}"></span>'] if v else []), k.mono("can’t" if v is None else v, 13, 600)) for nm, v, c in (("Today", a, k.DASH), ("New", b, k.GOOD))), gap=4), k.txt(how, 13, 600, k.SOFT), extra="display: flex; flex-direction: column; gap: 9px", pad="14px 16px")
grid = f'<div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px">{"".join(job(*t) for t in h.T)}{k.card(k.row(k.tile("check", "good", 44), k.grow(k.txt("0 taps wait for the owner", 17, 700), k.txt("No badge, no queue, nothing to approve", 13, 600, k.SOFT)), gap=12), extra="display: flex; align-items: center", pad="14px 16px")}</div>'
k.board("Flow", "The five-second check", "Sat 17 Oct 2026, 19:05 · what Joseph knows from Today before any tap, in the order it is read", five + top3 + k.txt("One decision, put back", 22, 700) + f'<div style="background: {k.NAVY}; border-radius: 26px; padding: 22px 24px; display: flex; gap: 12px">{strip}</div>' + score + grid, h=1180)
