"""The owner's log for the one sample day (Sat 17 Oct 2026), on top of ../../accounts-agent/tools/day.py.
Boards never type a total: they read it here. `python3 day.py` checks every sum and prints the moments.
One act is one entry: a void that writes five lines today is one row here."""
import importlib.util, os
_h = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("aday", os.path.join(_h, "../../accounts-agent/tools/day.py"))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)

# step: back = Put back in one tap (Undo 10 s) · set = the same, and another value can be set · call = can't be put back by a tap, so Call
# why = the reason it stands out ("" = routine) · score orders the ones that stand out · asked = whose ask it answered
F = ("id", "t", "who", "word", "what", "ref", "was", "now", "amount", "asked", "step", "why", "score", "instead")
_L = [
 (1, "07:55", "RN", "Price approved", "Iron sheet G28", "#0549", "", "47,500", 1_425_000, "BO", "call", "", 0, "It is on the road"),
 (33, "08:20", "EA", "Closed", "Fri 16 Oct", "", "", "3,000 over", 3_000, "", "call", "3,000 over", 30, "Esther can open it again"),   # Friday, closed late on Saturday morning
 (2, "08:30", "24", "Billed", "Mukono Roofing", "#0546", "", "", 400_000, "", "call", "", 0, "Ruth can void it"),
 (3, "09:41", "RN", "On credit", "Nansana Hardware", "#0551", "Cash only", "1,500,000 · 14 d", 1_240_000, "MK", "set", "First credit", 80, ""),
 (4, "09:43", "RN", "Credit note", "Lubowa Builders", "#0547", "", "", 56_250, "BO", "call", "", 0, "A new bill for the goods"),
 (5, "09:46", "RN", "Price set", "Ridge cap 3 m", "#0552", "26,000", "33,750", 337_500, "DO", "call", "", 0, "It is out of Checking"),
 (6, "09:49", "RN", "Written off", "Cement 50 kg · 3 bags", "", "26", "23", 102_000, "MK", "call", "", 0, "Ask for a fresh count"),
 (7, "09:52", "RN", "Price approved", "Iron sheet G28", "#0555", "47,500", "46,000", 1_380_000, "GA", "call", "", 0, "It is out of Checking"),
 (8, "09:52", "EA", "Corrected", "Lubowa Builders", "", "No bill", "Tue 22 Sep", 276_000, "", "call", "", 0, "Esther can correct it again"),
 (9, "09:52", "EA", "Corrected", "Ggaba Stores", "", "Thu 1 Oct", "Fri 9 Oct", 600_000, "FN", "call", "", 0, "Esther can correct it again"),
 (10, "09:55", "RN", "Cancelled", "Ggaba Stores", "#0556", "", "", 430_000, "GA", "call", "", 0, "A new order"),
 (11, "09:57", "RN", "Packed short", "Kato Construction", "#0550", "1,900,000", "1,710,000", 1_710_000, "MK", "call", "", 0, "Ruth can still change it"),
 (12, "09:59", "RN", "Go ahead", "Wall plugs · a carton", "", "", "200 packs", 298_500, "DO", "call", "", 0, "Bought already"),
 (13, "10:06", "ML", "New price", "Y12 rebar 12 m", "Kiseka Steel", "42,000", "43,500", 0, "", "call", "", 0, "Moses can change it"),
 (14, "10:10", "EA", "Money out", "Fuel", "Cash", "", "", 40_000, "", "call", "", 0, "Esther can correct it"),
 (15, "10:15", "RN", "Took the check-in", "PVC pipe 4 in", "Owino Plumbing", "12", "11", 28_000, "MK", "call", "", 0, "Answered once only"),
 (16, "10:20", "EA", "Bill paid", "Kiseka Steel", "Bank", "", "", 1_240_000, "", "call", "", 0, "The money is gone"),
 (17, "10:20", "EA", "Bill paid", "Nakawa Cement Depot", "Bank", "", "", 1_020_000, "", "call", "", 0, "The money is gone"),
 (18, "10:20", "EA", "Bonus paid", "Peter Sserwadda", "Cash", "", "", 84_000, "", "call", "", 0, "The money is gone"),
 (19, "11:20", "RN", "Price approved", "Cement 50 kg", "Counter", "42,500", "40,000", 400_000, "GA", "call", "", 0, "It is sold"),
 (20, "11:25", "RN", "Agreed", "Cement 50 kg", "#0560", "20", "12", 510_000, "PS", "call", "", 0, "Peter was told"),
 (21, "11:40", "RN", "Limit", "Ggaba Stores", "", "2,000,000", "3,000,000", 1_000_000, "EA", "set", "", 0, ""),
 (22, "11:45", "EA", "Gave", "Denis, for a trip", "Cash", "", "", 3_500_000, "DO", "call", "", 0, "It is counted back"),
 (23, "12:10", "EA", "Bill recorded", "Nakawa Cement Depot", "", "", "", 680_000, "", "call", "", 0, "Esther can correct it"),
 (24, "13:10", "RN", "On credit", "Mukono Roofing", "#0552", "Cash only", "3,000,000 · 30 d", 1_287_500, "FN", "set", "Largest limit this month", 70, ""),
 (25, "14:20", "RN", "Voided", "Kato Construction", "#0545", "", "", 320_000, "EA", "call", "200,000 refunded", 90, "#0544 still stands"),
 (26, "14:46", "EA", "Counted", "Denis’s trip", "Cash", "", "Agrees", 182_000, "", "call", "", 0, "The day is counted on it"),
 (27, "15:05", "EA", "Refund given", "Kato Construction", "#0545", "", "", 200_000, "RN", "call", "", 0, "The money is gone"),
 (28, "15:20", "RN", "Markup", "Cement 50 kg", "", "25%", "20%", 0, "", "set", "New orders use 20%", 100, ""),
 (29, "16:10", "RN", "Given away", "Wall plugs · 2 packs", "#0563", "", "0", 6_000, "BO", "call", "Under cost", 45, "Ruth can still change it"),
 (30, "16:40", "EA", "Moved", "Cash to Bank", "", "", "", 800_000, "", "call", "", 0, "Esther can move it back"),
 (31, "17:00", "24", "Billed", "Kato Construction", "#0548", "", "", 430_000, "", "call", "", 0, "Ruth can void it"),
 (32, "18:12", "EA", "Closed", "Sat 17 Oct", "", "", "5,000 short", 5_000, "", "call", "5,000 short", 50, "Esther can open it again"),
]
LOG = [dict(zip(F, x)) for x in _L]
BY = {e["id"]: e for e in LOG}
NAMES = {"RN": "Ruth", "EA": "Esther", "ML": "Moses", "24": "By itself"}
CEMENT = dict(cost=34_000, was=25, now=20)                       # markup in %, the worked example of stepping in (id 28)
CEMENT["was_price"], CEMENT["now_price"] = 34_000 * 125 // 100, 34_000 * 120 // 100

GOAL, PACE, DAYS_LEFT, SOLD_0940 = 105_000_000, 59_500_000, 14, 61_110_000
SELLERS = [("GA", "Grace", 23_400_000, 35_000_000), ("BO", "Brian", 16_170_000, 30_000_000), ("FN", "Faith", 14_910_000, 30_000_000)]   # at 09:40
COUNTER = 6_630_000
SALES = [("09:43", -56_250), ("11:25", 400_000), ("14:20", -320_000), ("17:00", 430_000)]   # what moved "sold" after 09:40
STAGES = {"08:02": [("Checking", 2), ("Buying", 2), ("Packing", 2), ("On the road", 2)], "09:40": [("Checking", 3), ("Buying", 2), ("Packing", 2), ("On the road", 1)], "19:05": [("Checking", 1), ("Buying", 1), ("Packing", 3), ("On the road", 1)]}
# 08:02: as 09:40, without #0555 (asked 08:35) and with #0557 still on the road (delivered 08:50)
ORDERS_1905 = {"Checking": ["#0562"], "Buying": ["#0554"], "Packing": ["#0552", "#0553", "#0560"], "On the road": ["#0555"], "Delivered today": ["#0549", "#0550", "#0551", "#0557"]}
ORDERS_1905_OPEN = [(k_, v_) for k_, v_ in ORDERS_1905.items() if k_ != "Delivered today"]
# time in its stage at 19:05, minutes, against the shop's stage limits (2 h, 1 day, 2 h, 4 h). Sample figures of this canvas; nothing is late
LIMIT = {"Checking": (120, "2 h"), "Buying": (1440, "1 day"), "Packing": (120, "2 h"), "On the road": (240, "4 h")}
BEEN = {"#0562": 40, "#0554": 520, "#0552": 95, "#0553": 70, "#0560": 45, "#0555": 150}
def span(m): return f"{m // 60} h {m % 60:02d}" if m >= 60 else f"{m} min"
assert all(BEEN[o] < LIMIT[st][0] for st, os_ in ORDERS_1905_OPEN for o in os_)
STUCK = dict(order="#0554", customer="Lubowa Builders", who="DO", stage="Checking", been="2 h 40", limit="2 h", over="40 min")   # 09:40 only
FRIDAY = dict(day="Fri 16 Oct", book=2_147_000, count=2_150_000)     # 08:02: not closed; closed by 09:40, 3,000 over
TEAM = [(i, n, w) for i, n, w in A.WAGES]                            # initials, name, pay a month
ROLES = [("Manager", ["RN"]), ("Accounts", ["EA"]), ("Sourcing", ["ML"]), ("Buyer", ["DO"]), ("Sales", ["GA", "BO", "FN"]), ("Store", ["MK", "JN"]), ("Drivers", ["SS", "HS"])]
NOV_GOAL = 110_000_000


def in_hand(t): return A.book(t) - (FRIDAY["count"] - FRIDAY["book"] if t < BY[33]["t"] else 0)   # before Friday is closed, the book has no 3,000 over
def until(t): return [e for e in LOG if e["t"] <= t]
def look(t): return sorted((e for e in until(t) if e["why"]), key=lambda e: -e["score"])
def routine(t, who=None): return [e for e in until(t) if not e["why"] and (not who or e["who"] == who)]
def by(who, t): return [e for e in until(t) if e["who"] == who]
def sold(t): return SOLD_0940 + sum(v for x, v in SALES if x <= t)
def f(v): return f"{v:,}"


def check():
    assert len({e["id"] for e in LOG}) == len(LOG) == 33 and [e["t"] for e in LOG] == sorted(e["t"] for e in LOG)
    assert sum(s[2] for s in SELLERS) + COUNTER == SOLD_0940 and SOLD_0940 - PACE == 1_610_000
    paid = {(x[0], abs(x[2])) for x in A.LINES}
    for i in (14, 16, 17, 18, 27, 30, 32): assert BY[i]["amount"] in {a for _, a in paid}, i
    assert BY[33]["amount"] == FRIDAY["count"] - FRIDAY["book"]
    assert BY[22]["amount"] == A.TRIP["asked"] and BY[26]["amount"] == A.TRIP["back"]
    assert BY[7]["amount"] == 30 * 46_000 and BY[5]["amount"] == 10 * 33_750 and BY[20]["amount"] == 12 * 42_500 and BY[6]["amount"] == 3 * CEMENT["cost"]
    assert (CEMENT["was_price"], CEMENT["now_price"]) == (42_500, 40_800)
    assert sum(len(p) for _, p in ROLES) == len(TEAM) == 11 and sum(x[2] for x in TEAM) == 9_100_000
    assert {k: len(v) for k, v in ORDERS_1905.items() if k != "Delivered today"} == dict(STAGES["19:05"])
    assert all(e["step"] != "set" or e["was"] for e in LOG) and all(e["step"] != "call" or e["instead"] for e in LOG)
    assert len(until("19:05")) == len(look("19:05")) + len(routine("19:05"))


check()
if __name__ == "__main__":
    for t in ("08:02", "09:40", "15:21", "19:05"):
        print(t, "decided", len(until(t)), {n: len(by(w, t)) for w, n in NAMES.items()}, "stand out", [(e["word"], e["what"], e["why"]) for e in look(t)], "sold", f(sold(t)), f"{sold(t) / GOAL:.1%}", "ahead", f(sold(t) - PACE), "in hand", f(A.book(t)), "owed", f(A.owed(t)))
