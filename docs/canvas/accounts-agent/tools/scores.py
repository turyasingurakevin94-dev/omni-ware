"""The reviewer's scores, from review/round-N.json (the newest): a panel beside each page, and the Scores board."""
import glob, json, os, re
M = [("consistency", "Looks the same"), ("taps", "Fewest taps"), ("glance", "At a glance"), ("polish", "Polish"), ("step", "In step"), ("figures", "Adds up")]
_d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../review")


def rounds(): return [json.load(open(f)) for f in sorted(glob.glob(_d + "/round-*.json"), key=lambda f: int(re.findall(r"\d+", os.path.basename(f))[0]))]
def avg(s): return sum(s[m] for m, _ in M) / len(M)


def panel(board):
    import kit as k
    rs = rounds()
    if not rs: return ""
    tall = board in ("Owed", "Plus", "Bills")
    ps = [p for p in rs[-1]["pages"] if p["page"].startswith(board + "-")]
    def cell(a, b): return f'<span style="width: 38px; text-align: right">{k.mono(f"{a:.1f}", 13, 600, k.GOOD if a >= b else k.BAD)}</span>'
    head = k.row(k.txt("Out of 10", 11, 600, k.SOFT, "flex: 1"), *(f'<span style="width: 38px; text-align: right">{k.mono(i + 1, 12, 600, k.SOFT)}</span>' for i in range(len(ps))), f'<span style="width: 46px; text-align: right">{k.txt("Agent", 11, 600, k.SOFT)}</span>', gap=4)
    rows = "".join(f'<div style="border-top: 1px solid {k.LINE}; padding: {16 if tall else 6}px 0">{k.row(k.txt(w, 13, 700, k.INK, "flex: 1; white-space: nowrap"), *(cell(p["scores"][m], p["agentScores"][m]) for p in ps), f"<span style=&#39;width: 46px; text-align: right&#39;>".replace("&#39;", chr(39)) + k.mono(f"{sum(p['agentScores'][m] for p in ps) / len(ps):.1f}", 13, 600, k.SOFT) + "</span>", gap=4)}</div>' for m, w in M)
    a, b = sum(avg(p["scores"]) for p in ps) / len(ps), sum(avg(p["agentScores"]) for p in ps) / len(ps)
    legend = "".join(f'<div style="{"border-top: 1px solid " + k.LINE + ";" if tall else ""} padding: {9 if tall else 2}px 0; display: flex; align-items: baseline; gap: 8px">{k.mono(i + 1, 12, 600, k.SOFT)}<span style="flex: 1; font-size: 13px; font-weight: 700; color: {k.INK}">{p["name"]}</span>{k.mono(f"{avg(p['scores']):.2f}", 13, 600, k.GOOD if avg(p["scores"]) >= avg(p["agentScores"]) else k.BAD)}{k.mono(f"{p['agent'].split(' ')[0].strip(',')} {avg(p['agentScores']):.2f}", 11, 500, k.SOFT)}</div>' for i, p in enumerate(ps))
    return k.col(k.txt(f'Independent review · round {rs[-1]["round"]}', 12, 700, k.SOFT), k.row(k.mono(f"{a:.1f}", 34, 600, k.GOOD if a >= b else k.BAD), k.txt(f"Agent {b:.1f}", 14, 700, k.SOFT), gap=10, a="baseline"), f"<div>{head}{rows}</div>", f"<div>{legend}</div>", gap=24 if tall else 10, extra="padding: 4px")


def board():
    import kit as k
    rs = rounds(); r = rs[-1]
    out = ""
    for p in r["pages"]:
        a, b = avg(p["scores"]), avg(p["agentScores"])
        cs = "".join(f'<div style="width: 170px; display: flex; align-items: center; gap: 8px"><span style="flex: 1; height: 8px; border-radius: 9px; background: {k.TILE}; position: relative"><span style="position: absolute; left: 0; top: 0; bottom: 0; width: {p["scores"][m] * 10:.0f}%; border-radius: 9px; background: {k.GOOD if p["scores"][m] >= p["agentScores"][m] else k.BAD}"></span><span style="position: absolute; left: {p["agentScores"][m] * 10:.0f}%; top: -3px; height: 14px; width: 2px; background: {k.INK}"></span></span>{k.mono(f"{p['scores'][m]:.1f}", 13)}</div>' for m, _ in M)
        out += f'<div style="display: flex; align-items: center; gap: 24px; min-height: 44px; border-top: 1px solid {k.LINE}; padding: 0 20px"><div style="width: 300px">{k.txt(p["name"], 14, 700)}</div><div style="width: 170px">{k.mono(p["agent"][:20], 12, 500, k.SOFT)}</div>{cs}<div style="width: 110px; text-align: right">{k.mono(f"{a:.1f}", 17, 600, k.GOOD if a >= b else k.BAD)} {k.mono(f"/ {b:.1f}", 12, 500, k.SOFT)}</div></div>'
    head = "".join(f'<div style="width: 170px">{k.txt(w, 12, 700, k.SOFT)}</div>' for _, w in M)
    hd = f'<div style="display: flex; gap: 24px; padding: 12px 20px"><div style="width: 300px">{k.txt("Page", 12, 700, k.SOFT)}</div><div style="width: 170px">{k.txt("Agent screen", 12, 700, k.SOFT)}</div>{head}<div style="width: 110px; text-align: right">{k.txt("Average", 12, 700, k.SOFT)}</div></div>'
    al = lambda q, key: sum(avg(p[key]) for p in q["pages"]) / len(q["pages"])
    tr = k.row(*(k.card(k.row(k.txt(f'Round {q["round"]}', 13, 700, k.SOFT), k.mono(f'{al(q, "scores"):.2f}', 26, 600, k.GOOD if al(q, "scores") >= al(q, "agentScores") else k.BAD), k.txt(f'Agent {al(q, "agentScores"):.2f}', 13, 700, k.SOFT), gap=12, a="baseline"), pad="12px 18px") for q in rs), gap=16)
    k.board("Scores", "Every page against the Agent app", "scored by an independent reviewer from the rendered screens · the black tick is the Agent's own score", tr + f'<div style="background: #fff; border: 1px solid {k.LINE}; border-radius: 16px">{hd}{out}</div>', h=260 + 46 * len(r["pages"]) + 60)


if __name__ == "__main__": board()
