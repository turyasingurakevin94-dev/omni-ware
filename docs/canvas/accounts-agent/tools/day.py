"""The one sample day every Accounts board draws: Sat 17 Oct 2026, Mukasa Hardware.
Boards never type a total: they read it here. `python3 day.py` checks every sum and prints the moments.
Agrees with the Manager canvas (in today 2,836,000 at 09:40; to collect 6,679,000 from 5; #0545 voided 14:20) and the
Buyer canvas (trip: asked 11:30, given 11:45 3,500,000; paid 3,318,000; back 182,000; handed in 14:40)."""
ACC = {"cash": "Cash", "momo": "Mobile", "bank": "Bank"}
OPEN = {"cash": 2_150_000, "momo": 1_840_000, "bank": 9_260_000}

# time, account, signed amount, who/what, kind, taken by, note. kind in: sale, cust, agent | out: buy, bill, cost, refund, bonus, gap | move
LINES = [
 ("08:05", "cash",    340_000, "Counter sales", "sale", "BO", "6 sales"),
 ("08:20", "cash",  1_200_000, "Kato Construction", "cust", "GA", "bill of Mon 5 Oct"),
 ("08:55", "momo",    600_000, "Ggaba Stores", "cust", "FN", "bill of Thu 1 Oct"),
 ("09:05", "cash",    420_000, "Counter sales", "sale", "FN", "9 sales"),
 ("09:31", "momo",    276_000, "Lubowa Builders", "cust", "BO", "no bill until matched 09:52 to Tue 22 Sep"),
 ("10:10", "cash",    -40_000, "Fuel", "cost", "EA", "Ssali's truck"),
 ("10:20", "bank", -1_240_000, "Kiseka Steel", "bill", "EA", "bill 4471"),
 ("10:20", "bank", -1_020_000, "Nakawa Cement Depot", "bill", "EA", "bill 0932"),
 ("10:20", "cash",    -84_000, "Peter Sserwadda", "bonus", "EA", "September bonus"),
 ("11:25", "cash",    400_000, "Counter sales", "sale", "GA", "Cement 50 kg, 10 bags"),
 ("14:46", "cash",   -650_000, "Nakawa Cement Depot", "buy", "DO", "Denis's trip"),
 ("14:46", "cash",   -540_000, "Owino Plumbing", "buy", "DO", "Denis's trip"),
 ("14:46", "cash", -2_128_000, "Namanve Sheets", "buy", "DO", "Denis's trip"),
 ("15:05", "cash",   -200_000, "Kato Construction", "refund", "EA", "Refund, #0545 voided"),
 ("15:10", "bank",    600_000, "Mukono Roofing", "cust", "EA", "bill of Mon 5 Oct, part"),
 ("15:40", "momo",    860_000, "Kyaligonza & Sons", "cust", "EA", "bill of Mon 14 Sep"),
 ("16:20", "cash",    210_000, "Peter Sserwadda", "agent", "EA", "#0560 Mukono Roofing"),
 ("16:40", "cash",   -800_000, "Bank the cash", "move", "EA", "banked"),
 ("16:40", "bank",    800_000, "Bank the cash", "move", "EA", "banked"),
 ("18:07", "cash",     -5_000, "Cash short", "gap", "EA", "booked at the close"),
]
# Shop cash in Denis's pocket: not a line, a place. Given 11:45, counted back 14:46.
WITH_DENIS = [("11:45", 3_500_000), ("14:46", -3_500_000)]
TRIP = dict(asked=3_500_000, paid=3_318_000, back=182_000, stops=[("Nakawa Cement Depot", 650_000, "#0550"), ("Owino Plumbing", 540_000, "#0553"), ("Namanve Sheets", 2_128_000, "#0550 #0552")])

# Owed to us: opening at 08:59 is what the Manager canvas shows at 09:40, then what changes it.
DEBT = {"Kyaligonza & Sons": 2_310_000, "Ggaba Stores": 1_615_000, "Mukono Roofing": 1_214_000, "Kato Construction": 878_000, "Lubowa Builders": 662_000}
DEBT_MOVES = [
 ("09:52", "Lubowa Builders", -276_000, "matched to Tue 22 Sep"),
 ("09:58", "Lubowa Builders", -56_250, "credit note, #0547"),
 ("14:20", "Kato Construction", -120_000, "#0545 voided (320,000 less the 200,000 paid, which goes back)"),
 ("15:10", "Mukono Roofing", -600_000, "paid, Bank"),
 ("15:40", "Kyaligonza & Sons", -860_000, "paid, Mobile"),
 ("17:00", "Kato Construction", 430_000, "#0548 billed itself 24 h after delivery"),
]
# Oldest open bill in days at 09:40. Lubowa is 11 from 09:52, when the bill of Tue 22 Sep is matched.
OLDEST = {"Kyaligonza & Sons": 38, "Ggaba Stores": 16, "Mukono Roofing": 12, "Kato Construction": 4, "Lubowa Builders": 25}
BILLS_OF = {  # open bills at 09:40; adds up to DEBT
 "Kyaligonza & Sons": [("Wed 9 Sep", 1_450_000, 38), ("Mon 14 Sep", 860_000, 33)],
 "Ggaba Stores": [("Opening balance · 1 Oct", 290_000, 16), ("Thu 1 Oct", 725_000, 16), ("Fri 9 Oct", 600_000, 8)],
 "Mukono Roofing": [("Mon 5 Oct", 814_000, 12), ("#0546", 400_000, 0)],
 "Kato Construction": [("Tue 13 Oct", 438_000, 4), ("#0544", 320_000, 1), ("#0545", 120_000, 1)],
 "Lubowa Builders": [("Tue 22 Sep", 276_000, 25), ("Tue 6 Oct", 386_000, 11)],
}
# To pay: name, kind, amount, due, days from today, what. Adds up to "to pay by 31 Oct".
PAY = [
 ("Kiseka Steel", "supplier", 1_240_000, "Wed 14 Oct", -3, "Y12 rebar · bill 4471"),
 ("Nakawa Cement Depot", "supplier", 1_020_000, "today", 0, "Cement 30 bags · bill 0932"),
 ("Katwe Fabricators", "consignor", 380_000, "Mon 19 Oct", 2, "4 wheelbarrows sold × 95,000"),
 ("Peter Sserwadda", "agent", 84_000, "today", 0, "September bonus"),
 ("Owino Plumbing", "supplier", 448_000, "Tue 20 Oct", 3, "PVC pipe 16 · bill 118"),
 ("Mr Kasozi", "rent", 1_200_000, "Tue 20 Oct", 3, "Rent · October"),
 ("Namanve Sheets", "supplier", 2_660_000, "Sat 24 Oct", 7, "Iron sheet G28 70 · bill 2207"),
 ("Centenary Bank", "loan", 687_500, "Wed 28 Oct", 11, "Loan · 7,500,000 left"),
 ("Wages", "wages", 9_100_000, "Sat 31 Oct", 14, "11 people · October"),
]
PAY_MOVES = [("10:20", "Kiseka Steel", -1_240_000), ("10:20", "Nakawa Cement Depot", -1_020_000), ("12:10", "Nakawa Cement Depot", 680_000), ("10:20", "Peter Sserwadda", -84_000)]
# Bills and statements waiting to go out at 09:40
SEND = [("Bill", "#0546", "Mukono Roofing", 400_000), ("Statement", "", "Kyaligonza & Sons", 2_310_000), ("Statement", "", "Ggaba Stores", 1_615_000)]
# Faith's ask at 09:20: Ggaba's 600,000 of 08:55 went on Thu 1 Oct, it was for Fri 9 Oct. What Ggaba owes does not move.
ASK = dict(who="FN", customer="Ggaba Stores", amount=600_000, was=("Thu 1 Oct", 725_000, 1_325_000), now=("Fri 9 Oct", 600_000, 0))
WAGES = [("RN", "Ruth", 1_400_000), ("EA", "Esther", 1_000_000), ("GA", "Grace", 900_000), ("DO", "Denis", 850_000), ("ML", "Moses", 850_000), ("BO", "Brian", 800_000), ("FN", "Faith", 800_000), ("MK", "Musa", 800_000), ("JN", "Joy", 600_000), ("SS", "Ssali", 550_000), ("HS", "Hassan", 550_000)]
COUNT = {"cash": 273_000, "momo": 3_576_000, "bank": 8_400_000}


def book(at, acct=None):
    """What the books say is in an account at a time (all three with no acct)."""
    a = [acct] if acct else list(ACC)
    return sum(OPEN[k] for k in a) + sum(x[2] for x in LINES if x[0] <= at and x[1] in a)


def with_denis(at): return sum(v for t, v in WITH_DENIS if t <= at)
def drawer(at): return book(at, "cash") - with_denis(at)
def money_in(at, acct=None):
    """Customer money in: no transfers, loans or gaps."""
    return sum(x[2] for x in LINES if x[0] <= at and x[2] > 0 and x[4] != "move" and (not acct or x[1] == acct))
def money_out(at, acct=None): return -sum(x[2] for x in LINES if x[0] <= at and x[2] < 0 and x[4] != "move" and (not acct or x[1] == acct))
def owes(who, at): return DEBT[who] + sum(m[2] for m in DEBT_MOVES if m[1] == who and m[0] <= at)
def owed(at): return sum(owes(w, at) for w in DEBT)
def to_pay(at, lo=-99, hi=99):
    """To pay with a due day lo..hi from today. Nakawa's recorded delivery (12:10) falls due Sat 31 Oct (+14)."""
    t = sum(p[2] for p in PAY if lo <= p[4] <= hi)
    for tm, w, v in PAY_MOVES:
        d = 14 if v > 0 else next(p[4] for p in PAY if p[0] == w)
        if tm <= at and lo <= d <= hi: t += v
    return t


def check():
    assert money_in("09:40") == 2_836_000 and money_in("09:40", "cash") == 1_960_000 and money_in("09:40", "momo") == 876_000
    assert owed("09:40") == 6_679_000
    assert all(sum(b[1] for b in BILLS_OF[w]) == v for w, v in DEBT.items())
    assert TRIP["asked"] - TRIP["paid"] == TRIP["back"] == 182_000 and sum(s[1] for s in TRIP["stops"]) == TRIP["paid"]
    assert sum(w[2] for w in WAGES) == 9_100_000
    assert {k: book("18:12", k) for k in ACC} == COUNT, {k: book("18:12", k) for k in ACC}
    assert sum(OPEN.values()) + money_in("18:12") - money_out("18:12") == book("18:12") == sum(COUNT.values())
    assert to_pay("09:40") == to_pay("09:40", -99, 6) + to_pay("09:40", 7, 99) == sum(p[2] for p in PAY)
    assert to_pay("09:40", -99, 0) == 2_344_000 and sum(ASK[k][1] for k in ("was", "now")) == sum(ASK[k][2] for k in ("was", "now"))
    assert min(drawer(x[0]) for x in LINES) >= 0


check()
if __name__ == "__main__":
    f = lambda v: f"{v:>12,}"
    print("time   in hand      cash bk      with Denis   drawer       mobile       bank         money in     money out    owed to us   to pay<7d    to pay all")
    for t in ("08:00", "09:40", "09:52", "10:20", "11:32", "11:46", "14:30", "14:46", "15:05", "15:10", "15:40", "16:45", "18:05", "18:12"):
        print(t, *(f(v) for v in (book(t), book(t, "cash"), with_denis(t), drawer(t), book(t, "momo"), book(t, "bank"), money_in(t), money_out(t), owed(t), to_pay(t, -99, 6), to_pay(t))))
    for t in ("09:40", "14:46", "15:40", "18:12"): print(t, {w: owes(w, t) for w in DEBT})
