"""The sample day the Supplier boards draw: Namanve Sheets, Sat 17 Oct 2026, seen from their side of the counter.
Same facts as the Buyer canvas (asked 09:05; Ridge cap 24,000 -> 27,000; got 36 of 40 + 20; paid 2,128,000) and the
Accounts canvas (bill 2207, 2,660,000, due Sat 24 Oct; Katwe's 4 wheelbarrows). Boards never type a total: read it here."""
SHOP = "Mukasa Hardware"
# Denis's ask, 09:05. He asks for two orders at once; the supplier sees one ask, an item once, and no order number.
ASK = [("Iron sheet G28", "roof", 60, "pcs", 38_000), ("Ridge cap 3 m", "ridge", 10, "pcs", 24_000)]
NEW = {"Ridge cap 3 m": 27_000}                                  # their answer, 09:17
ask_total = lambda new=False: sum(q * (NEW.get(i, p) if new else p) for i, _, q, _, p in ASK)
# The pickup. Denis sets off 11:45. Ridge cap is not on it: its new price is with the shop.
PICK = dict(item="Iron sheet G28", asked=60, ready=56, price=38_000, off="11:45", ready_at="12:05", got_at="13:40", back="14:40", checked="14:55")
pick_asked, pick_paid = PICK["asked"] * PICK["price"], PICK["ready"] * PICK["price"]
# Moses's ask for an item, 10:11 -> 10:25
ITEM = dict(name="Valley flashing 3 m", qty=15, unit="pcs", price=28_000)
# Moses's price check, Mon 19 Oct 09:15 (another day: on Sat the order's own answer already covered G28 and Ridge cap)
CHECK = [("Iron sheet G30", "roof", "pc", 29_000, 34), ("Valley gutter 2.4 m", "gutter", "pc", 41_000, 36), ("Roofing nails 3 in", "screw", "kg", 8_000, 32)]
CHANGED = ("Valley gutter 2.4 m", 41_000, 43_000)
PRICES = [("Iron sheet G28", "roof", "pc", 38_000, "Sat 17 Oct", ""), ("Ridge cap 3 m", "ridge", "pc", 27_000, "Sat 17 Oct", ""), ("Valley flashing 3 m", "valley", "pc", 28_000, "Sat 17 Oct", ""),
          ("Flashing 2.4 m", "valley", "pc", 18_000, "Fri 9 Oct", ""), ("Gutter 4 in", "gutter", "pc", 32_000, "Thu 8 Oct", "Out")]
COUNT = 32                                                       # 31 on the shop's price list + Valley flashing, new on Sat
# Money
BILL = dict(no="2207", item="Iron sheet G28", icon="roof", qty=70, price=38_000, came="Sat 10 Oct", due="Sat 24 Oct", days=7, terms=14)
owed = BILL["qty"] * BILL["price"]
PAID = [("Sat 17 Oct", pick_paid, "Cash", "Denis", "Iron sheet G28 · 56"), ("Sat 3 Oct", 1_900_000, "Bank", "Esther", "Bill 2191"), ("Tue 22 Sep", 1_140_000, "Mobile", "Esther", "Bill 2184")]
MONTHS = [("May", 3_420_000), ("Jun", 4_180_000), ("Jul", 2_850_000), ("Aug", 5_320_000), ("Sep", 4_560_000), ("Oct", 1_900_000 + pick_paid)]  # paid to them, by month
ONTIME = (11, 12)
PAY_AT = ("Sat 24 Oct", "10:20", "Bank")
# Goods left with the shop: Katwe Fabricators' own app
LEFT = dict(who="Katwe Fabricators", item="Wheelbarrow", icon="barrow", left=10, sold=4, price=95_000, due="Mon 19 Oct", since="Tue 1 Sep", counted="Thu 15 Oct")


def check():
    assert ask_total() == 2_520_000 and ask_total(True) == 2_550_000
    assert pick_asked == 2_280_000 and pick_paid == 2_128_000 and pick_asked - pick_paid == 152_000
    assert owed == 2_660_000 and LEFT["sold"] * LEFT["price"] == 380_000
    assert MONTHS[-1][1] == sum(p[1] for p in PAID if "Oct" in p[0]) == 4_028_000


check()
if __name__ == "__main__": print("ask", ask_total(), ask_total(True), "pickup", pick_asked, pick_paid, "owed", owed)
