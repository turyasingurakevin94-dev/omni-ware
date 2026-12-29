"""The reviewer's scores, from review/round-N.json. The Scores board is Accounts'; the panel is ours: one line a page, for up to eight pages."""
import importlib.util, os
_h = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("ascores", os.path.join(_h, "../../accounts-agent/tools/scores.py"))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)
A.M = [("consistency", "Looks the same"), ("glance", "Five seconds"), ("taps", "Taps to step in"), ("polish", "Polish"), ("step", "In step")]
A._d = os.path.join(_h, "../review")
board, rounds, avg = A.board, A.rounds, A.avg


def panel(b):
    """BLIND=1 leaves the scores off the boards, for the next reviewer."""
    import kit as k
    rs = [] if os.environ.get("BLIND") else rounds()
    ps = [p for p in rs[-1]["pages"] if p["page"].startswith(b + "-")] if rs else []
    if not ps: return ""
    c = lambda t, w=34: f'<span style="width: {w}px; flex: none; text-align: right">{t}</span>'
    n = lambda v, o, s=13: k.mono(f"{v:.1f}", s, 600, k.GOOD if v >= o else k.BAD)
    a, g = sum(avg(p["scores"]) for p in ps) / len(ps), sum(avg(p["agentScores"]) for p in ps) / len(ps)
    out = ""
    for p in ps:
        s, o = p["scores"], p["agentScores"]
        out += (f'<div style="border-top: 1px solid {k.LINE}; padding: 9px 0; display: flex; flex-direction: column; gap: 3px">{k.row(k.mono(p["page"].split("-")[1], 12, 600, k.SOFT), k.txt(p["name"], 14, 700, k.INK, "flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"), n(avg(s), avg(o), 15), gap=8)}'
                f'{k.row(k.txt("Owner", 12, 600, k.SOFT, "flex: 1"), *(c(n(s[m], o[m])) for m, _ in A.M), gap=6)}'
                f'{k.row(k.txt("Agent " + p["agent"].split(" ")[0].strip(","), 12, 600, k.SOFT, "flex: 1"), *(c(k.mono(f"{o[m]:.1f}", 12, 500, k.SOFT)) for m, _ in A.M), gap=6)}</div>')
    head = k.row(k.txt("Out of 10", 12, 600, k.SOFT, "flex: 1"), *(c(k.txt(w, 12, 700, k.SOFT)) for w in ("Same", "5 s", "Taps", "Fine", "Step")), gap=6)
    return k.col(k.txt(f'Independent review · round {rs[-1]["round"]}', 12, 700, k.SOFT), k.row(k.mono(f"{a:.2f}", 34, 600, k.GOOD if a >= g else k.BAD), k.txt(f"Agent {g:.2f}", 14, 700, k.SOFT), gap=10, a="baseline"), head, f"<div>{out}</div>", gap=10, extra="padding: 4px")


if __name__ == "__main__": board()
