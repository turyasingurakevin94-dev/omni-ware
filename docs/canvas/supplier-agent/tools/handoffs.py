"""Every hand-off between the shop and a supplier, once. The Main and Flow boards and docs/audit/supplier/*.md are made from this.
`python3 handoffs.py` rewrites the tables between the <!-- made:x --> marks.
state of a push: now = sent today · word = sent today, its words change · new = nothing today, goes in the migration · none = nothing waits, so no push."""

# id, from, group, what is sent, one word, (push to supplier, state, "text"), what the supplier does, [answers], (push back, state, to, "text"), today
H = [
 (1, "DO", "An order", "Asks for goods", "Asked", ("supplier.ask", "new", "Denis asks · 2 items · 2,520,000"), "slide", ["Yes"], ("supplier.answered", "word", "Denis", "Namanve Sheets · Yes · all 2"), "WhatsApp, no link; the app shows it only if they open it"),
 (2, "DO", "An order", "Not all of it", "Short", ("", "", "the same ask"), "tap", ["Short"], ("supplier.answered", "word", "Denis", "Namanve Sheets · Short · 40 of 60 Iron sheet G28"), "Denis sees Not found on every line, the 40 is lost"),
 (3, "DO", "An order", "None of it", "Out", ("", "", "the same ask"), "tap", ["Out"], ("supplier.answered", "word", "Denis", "Namanve Sheets · Out · Ridge cap 3 m"), "“has none of it”; the other lines go to Not found too"),
 (4, "DO", "An order", "At another price", "New price", ("", "", "the same ask"), "tap", ["New price"], ("supplier.answered", "word", "Denis, Moses", "Namanve Sheets · New price · Ridge cap 3 m 27,000 (24,000)"), "In a note no screen of Denis's shows"),
 (5, "DO", "An order", "No answer in 30 min", "Asked again", ("supplier.ask", "new", "Denis asks again · 2 items"), "slide", ["Yes"], ("supplier.answered", "word", "Denis", "Namanve Sheets · Yes · all 2"), "Ask again books it, sends nothing"),
 (6, "DO", "An order", "Changes it, drops it or buys elsewhere", "Not needed", ("supplier.ask.changed", "new", "Not needed · Ridge cap 3 m"), "nothing", [], ("", "none", "", ""), "Nobody tells them; it just goes"),
 (7, "DO", "A pickup", "Sets off", "Coming", ("supplier.pickup", "new", "Denis is coming · Iron sheet G28 60"), "slide", ["Ready"], ("supplier.ready", "new", "Denis", "Namanve Sheets · Ready · 56 of 60"), "Nothing; the trip is written after the first stop"),
 (8, "DO", "A pickup", "Puts the pickup off", "Not today", ("supplier.pickup", "new", "Not today · Iron sheet G28 60"), "nothing", [], ("", "none", "", ""), "A phone call, or nothing"),
 (9, "DO", "A pickup", "Loads and pays at the stall", "Collected · Paid", ("supplier.collected", "new", "Collected 56 · Paid 2,128,000 · Cash"), "nothing", ["Not right"], ("supplier.question", "new", "Denis", "Namanve Sheets · Not right · how much · paid 2,128,000"), "Nothing"),
 (10, "MK", "A pickup", "Counts it into the yard", "Checked in", ("supplier.checked_in", "new", "Checked in · 56 · agrees"), "nothing", ["Not right"], ("supplier.question", "new", "Denis", "Namanve Sheets · Not right · how many · 56 checked in"), "The app shows Denis's count and calls it the shop's"),
 (11, "RN", "A pickup", "Sends an extra back", "Goes back to you", ("supplier.goes_back", "new", "Goes back to you · 2 pcs Ridge cap 3 m · next trip"), "nothing", [], ("", "none", "", ""), "A phone call"),
 (12, "ML", "Prices", "Checks prices", "Asked", ("supplier.prices.ask", "new", "Moses asks · 3 prices"), "slide", ["All same"], ("supplier.priced", "word", "Moses", "Namanve Sheets · All same · 3"), "WhatsApp; the app picks its own 3 and tells nobody “still”"),
 (13, "ML", "Prices", "One has changed", "New price", ("", "", "the same ask"), "tap", ["New price"], ("supplier.priced", "word", "Moses", "Namanve Sheets · New price · Valley gutter 2.4 m 43,000 (41,000)"), "Pushes Moses; his app has no screen for it"),
 (27, "NS", "Prices", "Is cheaper for many", "New price", ("", "none", ""), "slide", ["New price"], ("supplier.priced", "word", "Moses", "Namanve Sheets · New price · Flashing 2.4 m 17,500 from 20"), "Pushes Moses; his app has no screen for it"),
 (14, "ML", "Prices", "Decides a new price", "Price saved · Old price kept", ("supplier.price.decided", "new", "Price saved · Valley gutter 2.4 m 43,000, or Old price kept · Valley gutter 2.4 m 41,000"), "nothing", [], ("", "none", "", ""), "Only the old console decides; they hear nothing"),
 (15, "ML", "Prices", "Asks for an item we don't have", "Asked", ("supplier.item.ask", "new", "Moses asks · Valley flashing 3 m · 15 pcs"), "slide", ["New price", "Out"], ("supplier.priced", "word", "Moses", "Namanve Sheets · New price · Valley flashing 3 m 28,000"), "WhatsApp; the answer is typed in by Moses"),
 (16, "NS", "Prices", "Runs out, or has it again", "Out", ("", "none", ""), "tap", ["Out", "Have it"], ("supplier.priced", "word", "Moses", "Namanve Sheets · Out · Gutter 4 in"), "Changes the price list, tells nobody"),
 (17, "NS", "Prices", "Offers something they sell", "Offered", ("", "none", ""), "slide", ["Offer"], ("supplier.priced", "word", "Moses", "Namanve Sheets · Offers Flashing 3 m · 21,000"), "Saved, tells nobody"),
 (18, "ML", "Prices", "Answers an offer, or an item priced", "Listed · Not listed", ("supplier.price.decided", "new", "Listed · Flashing 3 m 21,000, or Not listed"), "nothing", [], ("", "none", "", ""), "Only the old console decides"),
 (19, "EA", "Money", "Records their bill", "Bill recorded", ("supplier.bill", "new", "Bill 2207 · 2,660,000 · due Sat 24 Oct"), "nothing", ["Not right"], ("supplier.question", "new", "Esther", "Namanve Sheets · Not right · Bill 2207 · how many"), "Nothing; the app calls it PINV-0405"),
 (20, "EA", "Money", "Answers Not right", "Corrected · Kept as it was", ("supplier.question.decided", "new", "Corrected · Bill 2207 · 2,736,000"), "nothing", [], ("", "none", "", ""), "A phone call"),
 (21, "EA", "Money", "Pays", "Paid", ("supplier.paid", "new", "Paid 2,660,000 · Bank · Bill 2207"), "nothing", ["Not right"], ("supplier.question", "new", "Esther", "Namanve Sheets · Not right · not in the bank"), "Nothing; they phone to ask"),
 (22, "EA", "Money", "Takes off what never came", "Taken off", ("supplier.bill", "new", "28,000 taken off your next bill · 1 PVC pipe never came"), "nothing", ["Not right"], ("supplier.question", "new", "Esther", "Owino Plumbing · Not right · taken off 28,000"), "Shown as a bill of 0"),
 (23, "EA", "Money", "Sells goods left with us", "Goods left with us · with Mukasa", ("supplier.paid", "new", "Paid 380,000 · Mobile · 4 Wheelbarrow sold"), "nothing", ["Not right"], ("supplier.question", "new", "Esther", "Katwe Fabricators · Not right · sold 4"), "Sold is not in what they are owed"),
 (24, "EA", "Money", "Commission, where a supplier pays one", "Commission", ("", "none", ""), "nothing", [], ("", "none", "", ""), "Sent to the app, never drawn"),
 (25, "ML", "The app", "Invites them", "Open", ("WhatsApp link", "word", "Mukasa Hardware · open your app: link"), "tap", ["Open"], ("supplier.joined", "new", "Moses", "Namanve Sheets · In the app"), "Only the old console; a link and a PIN to type"),
 (26, "NS", "The app", "Loses the PIN", "New PIN", ("", "none", ""), "tap", ["Ask for a new PIN"], ("supplier.pin.asked", "new", "Moses", "Namanve Sheets · New PIN asked"), "Shown in the old console, pushes nobody"),
]
NAME = {"DO": "Denis, Buyer", "ML": "Moses, Sourcing", "EA": "Esther, Accounts", "MK": "Musa, Store", "RN": "Ruth, Manager", "NS": "The supplier"}

# job, id, WhatsApp (supplier, shop), a call (supplier, shop), the app today (supplier, None = can't), new (supplier, shop), how
# A tap, a typed field, a slide or a send counts 1. Opening from the notification counts 1. Talking counts 0.
T = [
 ("yes", "Yes to everything", (4, 3), (2, 3), 7, (1, 1), "Yes on the notification, or open and slide"),
 ("out", "One item is out", (4, 5), (2, 5), 5, (3, 1), "open · tap Out · slide"),
 ("short", "Not all of it", (4, 5), (2, 5), None, (4, 1), "open · tap 60 · type 40 · slide"),
 ("price", "One price changed", (4, 5), (2, 5), 6, (4, 1), "open · tap the price · type · slide"),
 ("same", "3 prices still right", (4, 3), (2, 3), 6, (1, 1), "All same on the notification"),
 ("newprice", "1 of 3 prices changed", (4, 6), (2, 6), 8, (4, 2), "open · tap it · type · slide; Moses saves it"),
 ("item", "Price an item Moses asks for", (4, 4), (2, 4), None, (3, 2), "open · type · slide; Moses lists it"),
 ("ready", "The goods are ready", (4, 1), (2, 2), None, (1, 0), "Ready on the notification"),
 ("fewer", "Ready, but not all of it", (4, 1), (2, 2), None, (3, 0), "Fewer on the notification · type 56 · slide"),
 ("stock", "Out of an item", (4, 4), (3, 4), 4, (4, 0), "open · Prices · the item · Out"),
 ("paid", "When am I paid?", (4, 3), (3, 3), 1, (1, 0), "open: it is the first figure"),
 ("bill", "A bill is not right", (4, 4), (3, 4), None, (4, 1), "open · the bill · Not right · why"),
 ("open", "First time in", None, None, 3, (2, 1), "the link · Open"),
]
B = {t[0]: t for t in T}


def cheapest(t):
    """The cheaper of WhatsApp and a call, both sides' taps together."""
    c = [sum(x) for x in (t[2], t[3]) if x]
    return min(c) if c else None


for _t in T:
    if cheapest(_t): assert sum(_t[5]) < cheapest(_t), _t
    if _t[2]: assert _t[5][0] <= _t[2][0], _t

NEWP = sorted({p[0] for r in H for p in (r[5], r[8]) if p[1] == "new"})
WORDP = sorted({p[0] for r in H for p in (r[5], r[8]) if p[1] == "word"})


def md_handoffs():
    o = ["| # | Who and what | One word | What the supplier gets | What they do | What the shop gets | Today |", "|---|---|---|---|---|---|---|"]
    st = {"new": " **(new)**", "word": " *(new words)*", "now": "", "none": "", "": ""}
    for i, w, g, what, word, p, act, ans, b, today in H:
        a = f"`{p[0]}`{st[p[1]]} {p[2]}" if p[0] else (p[2] or "—")
        q = f"{b[2]}: `{b[0]}`{st[b[1]]} {b[3]}" if b[0] else "nothing waits"
        o.append(f"| {i} | {NAME[w]}: {what.lower() if w != 'NS' else what.lower()} | **{word}** | {a} | {(act + ' · ' + ' / '.join(ans)) if ans else 'nothing'} | {q} | {today} |")
    return "\n".join(o)


def md_taps():
    o = ["| Job | WhatsApp (them + shop) | A call (them + shop) | The app today | New (them + shop) | How |", "|---|---|---|---|---|---|"]
    f = lambda x: f"{x[0]} + {x[1]} = {sum(x)}" if x else "—"
    for k, j, w, c, a, n, how in T: o.append(f"| {j} | {f(w)} | {f(c)} | {a if a is not None else 'can’t'} | **{f(n)}** | {how} |")
    return "\n".join(o)


if __name__ == "__main__":
    import os, re
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../audit/supplier/")
    for f, k, fn in [("handover.md", "handoffs", md_handoffs), ("flow.md", "taps", md_taps)]:
        if not os.path.exists(d + f): continue
        s = open(d + f).read()
        s = re.sub(rf"(<!-- made:{k} -->\n).*?(<!-- /made:{k} -->)", lambda m: m[1] + fn() + "\n" + m[2], s, flags=re.S)
        open(d + f, "w").write(s)
    print(len(H), "hand-offs · new:", NEWP, "· new words:", WORDP)
    print("taps, both sides:", sum(cheapest(t) or 0 for t in T), "->", sum(sum(t[5]) for t in T if cheapest(t)))
