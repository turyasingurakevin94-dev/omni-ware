"""canvas.json: where each board sits. Heights are read from the boards."""
import json, os, re
from handoffs import H
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
R = [("How the shop and the supplier talk", [("Main", f"Hand-offs · {len(H)}, one flow"), ("Flow", "The supplier's day and the taps")]),
     ("The app", [("Today", "Today and signing in"), ("Prices", "Prices"), ("Money", "Money"), ("Small", "Three small pages · approved"), ("Fixes", "Three answers put right · approved"), ("You", "You, filled · to approve")]), ("The scores", [("Scores", "Scores beside the Agent app")])]
def size(f):
    m = re.search(r'"width":(\d+),"height":(\d+)', open(f"{D}/{f}.dc.html").read()); return int(m[1]), int(m[2])
b, notes, y = {}, {}, 0
for i, (name, row) in enumerate(R):
    row = [r for r in row if os.path.exists(f"{D}/{r[0]}.dc.html")]
    if not row: continue
    notes[f"t{i}"] = {"x": 0, "y": y - 240, "text": name, "kind": "title1", "maxW": 4000}; x = 0
    for f, t in row: w, hh = size(f); b[f + ".dc.html"] = {"x": x, "y": y, "w": w, "h": hh, "title": t}; x += w + 80
    y += max(size(f)[1] for f, _ in row) + 400
json.dump({"v": 3, "createdOnFiles": {"v": 1, "at": "2026-12-28T19:30:00Z"}, "title": "Supplier — Agent language", "launch": {"view": "canvas"}, "pages": [], "boards": b, "order": list(b), "notes": notes, "designSystems": []}, open(f"{D}/canvas.json", "w"), indent=1, ensure_ascii=False)
