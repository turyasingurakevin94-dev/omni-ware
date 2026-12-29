"""canvas.json: where each board sits. Heights are read from the boards."""
import json, os, re
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
import flows as h
A, B = sum(t[1] for t in h.T if t[1] is not None), sum(t[2] for t in h.T if t[1] is not None)
R = [("Watching, not working", [("Flow", f"The five-second check · {A} → {B} taps"), ("Main", f"Every flow · {len(h.K)} decisions in, {len(h.G)} settings out")]),
     ("The three tabs", [("Today", "Today"), ("Log", "Log"), ("Team", "Team & rules")]), ("How it scores", [("Scores", "Scores beside the Agent app")])]
R = [(n, [x for x in r if os.path.exists(f"{D}/{x[0]}.dc.html")]) for n, r in R]; R = [x for x in R if x[1]]   # boards still being drawn are left out
ht = lambda f: int(re.search(r'"height":(\d+)', open(f"{D}/{f}.dc.html").read())[1])
b, notes, y = {}, {}, 0
for i, (name, row) in enumerate(R):
    notes[f"t{i}"] = {"x": 0, "y": y - 240, "text": name, "kind": "title1", "maxW": 4000}
    for j, (f, t) in enumerate(row): b[f + ".dc.html"] = {"x": j * 2120, "y": y, "w": 2040, "h": ht(f), "title": t}
    y += max(ht(f) for f, _ in row) + 400
json.dump({"v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-29T12:00:00Z"}, "title": "Owner — Agent language", "launch": {"view": "canvas"}, "pages": [], "boards": b, "order": list(b), "notes": notes, "designSystems": []}, open(f"{D}/canvas.json", "w"), indent=1, ensure_ascii=False)
