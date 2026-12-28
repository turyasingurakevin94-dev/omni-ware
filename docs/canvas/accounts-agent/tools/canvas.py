"""canvas.json: where each board sits. Heights are read from the boards."""
import json, os, re
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
from handoffs import T, H
R = [[("Main", f"Hand-offs · {len(H)}, one flow"), ("Shilling", "One shilling, end to end"), ("Flow", f"The treasurer's day · {sum(t[1] for t in T)} → {sum(t[2] for t in T)} taps")],
     [("Today", "Today"), ("Owed", "Owed"), ("Plus", "The +"), ("You", "You, the face on the hero")], [("Bills", "Bills"), ("Cash", "Cash book and the daily close"), ("Scores", "Scores beside the Agent app")]]
ht = lambda f: int(re.search(r'"height":(\d+)', open(f"{D}/{f}.dc.html").read())[1])
b, notes, y = {}, {}, 0
for i, (row, name) in enumerate(zip(R, ["How the money moves", "Every day", "Bills, the close and the scores"])):
    notes[f"t{i}"] = {"x": 0, "y": y - 240, "text": name, "kind": "title1", "maxW": 4000}
    for j, (f, t) in enumerate(row): b[f + ".dc.html"] = {"x": j * 2120, "y": y, "w": 2040, "h": ht(f), "title": t}
    y += max(ht(f) for f, _ in row) + 400
json.dump({"v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-28T12:00:00Z"}, "title": "Accounts — Agent language", "launch": {"view": "canvas"}, "pages": [], "boards": b, "order": list(b), "notes": notes, "designSystems": []}, open(f"{D}/canvas.json", "w"), indent=1, ensure_ascii=False)
