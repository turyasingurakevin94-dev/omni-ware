"""Every hand-off into and out of Accounts, once. The Main board and docs/audit/accounts/handover.md are both made from this list.
`python3 handoffs.py` rewrites the tables in handover.md and flow.md (between the <!-- made:… --> marks).
state of a push: now = sent today · word = sent today, its words change · new = missing, goes in 0196 · off = stop sending it."""

# id, from (initials), who+what they send, word (the ONE word both sides show), push in (kind, state, "title · body"), what Esther taps,
# the one write (or "" when no money or record moves), push back (kind, state, to, words), money?
H = [
 (1, "GA", "Takes a payment", "Paid", ("payment.taken", "new", "Kato paid · 1,200,000 cash · Grace"), "nothing", "receive_payment", ("", "", "", ""), True),
 (2, "FN", "Counter sale", "Counter sale", ("payment.taken", "new", "Counter sales · 420,000 cash · Faith"), "nothing", "counter_sale", ("", "", "", ""), True),
 (3, "BO", "A payment with no bill", "Being checked", ("payment.taken", "new", "Lubowa paid · 276,000 mobile · no bill"), "Matches", "ow_correct_payment", ("payment.ask.decided", "word", "Brian", "Corrected · 276,000 on Tue 22 Sep"), True),
 (4, "FN", "Asks to correct a payment", "Being checked", ("payment.ask", "word", "Faith · Correct · Ggaba 600,000 was for Fri 9 Oct"), "Correct · Leave it", "ow_correct_payment", ("payment.ask.decided", "word", "Faith", "Corrected · Kept as it was"), True),
 (5, "BO", "Says a bill is already paid", "Being checked", ("payment.ask", "word", "Brian · Already paid · Ggaba, Fri 9 Oct"), "Move it · Still owed", "ow_correct_payment", ("payment.ask.decided", "word", "Brian", "Corrected · Still owed"), True),
 (6, "GA", "Paid over: change or deposit", "Paid over", ("payment.ask", "word", "Grace · Paid over 90,000 · Give change"), "Give change · Deposit", "ow_settle_over", ("payment.ask.decided", "word", "Grace", "Change given · Deposit"), True),
 (7, "RN", "Balance and bills disagree", "Being checked", ("payment.ask", "word", "Being checked · Ggaba · 25,000 apart"), "Put it right", "ow_correct_payment", ("payment.ask.decided", "word", "Ruth, Grace", "Corrected · Kept as it was"), True),
 (8, "RN", "Bills an order (or it bills itself after 24 h)", "Bill to send", ("order.invoiced", "word", "Bill to send · #0548 · Kato 430,000"), "Send", "invoice_order", ("bill.sent", "new", "Grace", "Bill sent · #0548"), True),
 (9, "RN", "Voids a bill that has money on it", "Refund", ("refund.due", "new", "Refund 200,000 · Kato · #0545 voided"), "Give refund", "pay_refund", ("refund.given", "new", "Grace, Ruth", "Refund given · 200,000 cash"), True),
 (10, "RN", "Cancels an order that has money on it", "Refund", ("refund.due", "new", "Refund · Ggaba · #0556 cancelled (only when it was paid)"), "Give refund", "pay_refund", ("refund.given", "new", "Grace, Ruth", "Refund given"), True),
 (11, "RN", "Credit note", "Credit note raised", ("credit_note.raised", "now", "Lubowa · 5 Timber back · 56,250 off what they owe"), "nothing, or Give refund", "raise_credit_note", ("refund.given", "new", "Grace, Ruth", "Refund given, when it was cash back"), True),
 (12, "EA", "Takes a payment herself", "Paid", ("payment.taken", "new", "to Grace: Kyaligonza paid · 860,000 mobile · owes 1,450,000"), "slide", "receive_payment", ("", "", "", ""), True),
 (27, "EA", "Corrects a payment herself", "Corrected", ("payment.ask.decided", "word", "to Faith: Corrected · Ggaba 600,000 · Bank"), "Correct", "ow_correct_payment", ("", "", "", ""), True),
 (13, "EA", "Asks Ruth for a limit", "Credit asked", ("credit.limit.ask", "now", "to Ruth: Credit asked · Ggaba · 3,000,000 · 14 days"), "Ask Ruth", "ask_credit_limit", ("credit.limit.ask.decided", "now", "Esther", "Limit 3,000,000 · 14 days · Cash only"), False),
 (14, "EA", "Asks Ruth to void or credit a bill", "Void asked · Return asked", ("invoice.ask", "now", "to Ruth: Void asked · #0545 · entered twice"), "Ask Ruth", "ask_invoice", ("invoice.ask.decided", "now", "Esther", "Voided · Kept as billed · Credit note raised · Kept as sold"), False),
 (15, "EA", "Records a promise", "Promise recorded", ("promise.made", "now", "to Ruth: Lubowa promised · Mon 19 Oct"), "the day", "record_promise", ("", "", "", ""), False),
 (16, "DO", "Asks for trip cash", "Cash asked", ("trip.cash.ask", "now", "Denis needs 3,500,000 · 3 stops"), "Give cash", "give_trip_cash", ("trip.cash.ready", "word", "Denis", "Gave 3,500,000 · 11:45"), True),
 (17, "DO", "Takes the ask back", "Taken back", ("trip.cash.withdrawn", "new", "Denis took the cash ask back"), "nothing", "", ("", "", "", ""), False),
 (18, "DO", "Hands in: cash back, or paid over", "Cash back", ("trip.cash", "word", "Denis is back · 182,000 cash back"), "slide · 182,000 counted", "trip_cash_count", ("trip.cash.counted", "new", "Denis; Ruth if it differs", "Counted · agrees · 5,000 short · Paid back 20,000"), True),
 (19, "DO", "Cash no trip used", "Cash back", ("trip.cash", "word", "Denis · 500,000 cash back · not used"), "slide · 500,000 counted", "trip_cash_count", ("trip.cash.counted", "new", "Denis", "Counted · agrees"), True),
 (20, "MK", "Checks in a supplier's delivery", "Bill to record", ("delivery.checked", "word", "Bill to record · Nakawa · Cement 20 bags"), "Record", "record_bill", ("bill.recorded", "new", "Denis", "Bill recorded · Nakawa 680,000"), True),
 (21, "RN", "Keeps goods that were extra", "Bill to record", ("store.ask.decided", "word", "Bill to record · Kiseka · 2 Y12 rebar kept"), "Record", "record_bill", ("bill.recorded", "new", "Denis", "Bill recorded · Kiseka 62,000"), True),
 (22, "RN", "Says goods we paid for never came", "Supplier owes us", ("trip.difference.decided", "new", "Owino owes us 28,000 · PVC pipe, 1 short"), "Take it off", "record_bill", ("bill.recorded", "new", "Denis", "Taken off Owino's next bill"), True),
 (23, "PS", "Asks for a bonus", "Bonus asked", ("agent.bonus.asked", "new", "Peter · Bonus asked · September · 84,000"), "slide · with the day's bills", "pay_bills", ("agent.paid", "new", "Peter", "Bonus paid · 84,000"), True),
 (24, "PS", "Brings an order's cash", "Cash at the counter", ("agent.cash.coming", "new", "Peter brings 210,000 · #0560"), "slide · 210,000 counted", "settle_agent", ("agent.paid", "new", "Peter", "Paid · #0560"), True),
 (25, "", "The calendar: bills, rent, wages, loan", "To pay", ("pay.due", "new", "3 to pay today · 2,344,000"), "slide · Pay 2,344,000", "pay_bills", ("", "", "", ""), True),
 (26, "", "A day left open", "Not closed", ("day.open", "new", "Fri 16 Oct is not closed"), "Count, then slide", "close_day", ("owner.digest", "log", "Joseph", "in the log: Closed · 5,000 short"), True),
]
NAME = {"FN": "Faith, Sales", "GA": "Grace, Sales", "BO": "Brian, Sales", "RN": "Ruth, Manager", "EA": "Esther, Accounts", "DO": "Denis, Buyer", "MK": "Musa, Store", "PS": "Peter, agent", "": "The app"}

# what one function books, once. (function, new or now, what it books, what stops it twice)
W = [
 ("receive_payment", "now + key", "Money in, on the bills it pays, what they owe", "a key per slide: a retry finds the first one; a transaction ID can be used once"),
 ("counter_sale", "now + key", "Money in and the sale", "a key per sale"),
 ("ow_correct_payment", "now, wider", "Moves or changes one payment; takes payments with no bill, a new transaction ID, and closes the ask in the same write", "the payment is one row; a closed day refuses"),
 ("ow_settle_over", "now, wider", "Change out, or a deposit; closes the ask in the same write", "only while it is paid over"),
 ("invoice_order", "now, Ruth's", "What they owe, stock out, the suppliers' bills", "billed once"),
 ("pay_refund", "NEW", "Refund out, when the cash leaves the drawer. Void, cancel and credit note only mark it due", "clears the due mark; a second slide finds nothing"),
 ("raise_credit_note", "now, Ruth's; one split", "Off what they owe first; only the rest is a refund due", "quantity left on the line"),
 ("give_trip_cash", "NEW", "Moves cash from the drawer to With Denis. It is not spent yet, so no money out", "only an ask that is still open"),
 ("trip_cash_count", "now, mended", "Money out per stop from what Denis paid, the change back in the drawer, any gap, or what we owe Denis", "a trip is counted once"),
 ("record_bill", "NEW", "A supplier's bill (or what they owe us), from the goods the yard counted", "one bill per supplier bill number and per delivery"),
 ("pay_bills", "NEW", "Money out for every ticked line: suppliers, goods left with us, bonus, rent, wages, loan", "all or nothing; a paid line is refused"),
 ("settle_agent", "now, by order", "Money in for the orders ticked, at the sum counted", "an order is paid once"),
 ("book_money", "NEW", "A cost, other income, a loan, an asset, or a move between accounts, with its line in the log", "a key per slide"),
 ("close_day", "NEW", "The three counts, any gap, and the close, together. The server checks count = book", "a day is closed once"),
]

# job, taps today, taps new, how. Rules as in evidence/facts-accounts.md §2: each tap 1, a typed field 1, a slide 1, a share 1; Today is open.
T = [
 ("Take payment, from who owes", 5, 3, "Owed · Take on the row · slide"),
 ("Take payment, from the +", 5, 4, "+ · Customer · who · slide"),
 ("Match a mobile payment to its bill", 3, 1, "Matches, on Today"),
 ("Correct a payment", 5, 4, "Cash book · the line · the right account · Correct"),
 ("Sales asks to correct", 2, 1, "Correct, on Today"),
 ("Sales asks: paid over", 2, 1, "Give change, on Today"),
 ("Being checked (a balance)", 2, 1, "Put it right, on Today"),
 ("Send a bill", 3, 2, "Send · share"),
 ("Send a statement", 3, 2, "Send · share"),
 ("Expense", 4, 3, "+ · amount · slide"),
 ("Other income", 5, 4, "+ · Other in · amount · slide"),
 ("Move money", 4, 3, "+ · Bank the cash · slide"),
 ("Pay a supplier", 4, 2, "Bills · slide"),
 ("Record a delivery's bill", 2, 1, "Record, on Today"),
 ("Record a paper bill by hand", 6, 5, "Bills · + bill · supplier · amount · Record"),
 ("Supplier credit", 6, 5, "Bills · supplier · They owe us · amount · Record"),
 ("Pay a bonus", 3, 2, "Bills · slide"),
 ("Cash an agent brings", 3, 2, "Count · slide"),
 ("Goods left with us, sold", 3, 2, "Bills · slide, on the day"),
 ("Wages and rent", 3, 2, "Bills · slide, on the day"),
 ("One person's day off", 6, 4, "Bills · Wages · the day · Save"),
 ("Rent alone", 9, 3, "Bills · Rent · slide"),
 ("Loan in", 5, 4, "+ · Loan · amount · slide"),
 ("Loan paid back", 3, 2, "Bills · slide, on the day"),
 ("Asset bought", 7, 5, "+ · Asset · amount · name · slide"),
 ("Asset sold", 6, 5, "+ · Asset sold · which · price · slide"),
 ("Count a trip's cash", 3, 2, "Count · slide"),
 ("Pay Denis what he paid over", 2, 0, "in the same count"),
 ("Cash no trip used", 3, 2, "Count · slide"),
 ("Give trip cash", 1, 1, "Give cash, with Undo"),
 ("Promise to pay", 4, 3, "Owed · customer · the day"),
 ("Ask Ruth to void", 5, 4, "Owed · customer · the bill · Entered twice"),
 ("Ask Ruth for a credit note", 5, 4, "Owed · customer · the bill · Damaged"),
 ("Close the day, all agree", 6, 5, "Cash book · cash count · Same · Same · slide"),
 ("Find and book a gap", 2, 0, "booked by the same slide"),
 ("Send the day's pictures", 3, 2, "Send · Send: who owes, then the day"),
 ("Close a missed day", 6, 5, "Count · three counts · slide"),
 ("Open a closed day again", 4, 3, "Cash book · the day · slide"),
 ("Opening balance", 5, 4, "Cash book · the first day · amount · Save"),
]
def B(name): return next((a, b) for j, a, b, _ in T if j == name)

assert len(T) == 39 and sum(t[1] for t in T) == 158
assert all(b < a or (a == b == 1) for _, a, b, _ in T)
assert all(h[6] == "" or h[6] in {w[0] for w in W} or not h[8] for h in H)
assert all(h[4][0] for h in H)

if __name__ == "__main__":
    import os, re
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../audit/accounts/")
    st = {"now": "", "word": " *(new words)*", "new": " **NEW**", "log": " *(day's digest)*", "": ""}
    t1 = "| # | From | What they send | One word | Push to Accounts | Esther | The one write | Push back |\n|---|---|---|---|---|---|---|---|\n"
    for i, w, what, word, p, act, wr, q, m in H:
        back = f"{q[2]} · `{q[0]}`{st[q[1]]} \"{q[3]}\"" if q[0] else "—"
        t1 += f"| {i} | {NAME[w]} | {what} | **{word}** | `{p[0]}`{st[p[1]]} \"{p[2]}\" | {act} | {'`' + wr + '`' if wr else 'none: no money moves'} | {back} |\n"
    t2 = "| Function | State | Books | Why never twice |\n|---|---|---|---|\n" + "".join(f"| `{a}` | {b} | {c} | {e} |\n" for a, b, c, e in W)
    t3 = "| # | Job | Today | New | How |\n|---|---|---|---|---|\n" + "".join(f"| {i} | {j} | {a} | {b} | {h} |\n" for i, (j, a, b, h) in enumerate(T, 1)) + f"| | **39 jobs** | **{sum(t[1] for t in T)}** | **{sum(t[2] for t in T)}** | |\n"
    for f, marks in (("handover.md", {"handoffs": t1, "writes": t2}), ("flow.md", {"taps": t3})):
        s = open(d + f).read()
        for k, v in marks.items():
            s, c = re.subn(rf"(<!-- made:{k} -->\n).*?(<!-- end:{k} -->)", lambda m: m[1] + v + m[2], s, flags=re.S); assert c == 1, k
        open(d + f, "w").write(s)
    print("taps", sum(t[1] for t in T), "→", sum(t[2] for t in T), "· pushes new:", sorted({x[0] for h in H for x in (h[4], h[7]) if x[1] == "new"}))
