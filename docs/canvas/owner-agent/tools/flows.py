"""Everything that flows into and out of the Owner's app, once. The Main and Flow boards and docs/audit/owner/{handover,flow}.md are made from this.
`python3 flows.py` rewrites the tables between the <!-- made:x --> marks. PUSH = the one new push kind; its words change with what the owner did."""
PUSH = "owner.changed"

# A decision kind on its way into the log.
# id, app, task, one word, what the log says today, stands out when, step-in: (how, button, function), who hears, their words, what is missing today
# how: back = Put back, one tap, Undo 10 s · set = Put back or another value · call = can't be put back; Call + the honest way instead
K = [
 (1, "RN", "price.approve", "Price approved · Price set", "“Approve a price below the shop’s”", "under half the shop’s markup", ("call", "Call", "Ruth sets it again while it is in Checking"), "—", "", "Words agree; the price is spent once goods leave Checking"),
 (2, "RN", "markup.set", "Markup", "“Markup changed on X”: no figures", "always, a policy number", ("set", "Put back", "owner_step_in → set_product_markup"), "RN", "Markup · Cement 50 kg · 25% again", "Works today, tells nobody"),
 (3, "RN", "markup.set", "Shop’s markup", "“Shop’s default markup changed”", "always, a policy number", ("set", "Put back", "owner_step_in → set_shop_preset"), "RN", "Shop’s markup · 25% again", "Works today, tells nobody"),
 (4, "RN", "credit.set", "Limit", "“limit …, terms …”", "first credit, a late customer, or the largest in 30 days", ("set", "Put back", "owner_step_in, new branch · logs, then tell_customer_change"), "RN, GA", "Limit · Ggaba Stores · 2,000,000 again", "No step-in; an owner’s own change isn’t logged (N1)"),
 (5, "RN", "credit.set · team.limits", "Hold after N days · Stage limits", "“Credit hold line”, “Time limits … changed”", "always, a policy number", ("set", "Put back", "owner_step_in → set_shop_preset"), "RN", "Hold after 21 days again", "Works today, tells nobody"),
 (6, "RN", "credit.release", "On credit · Cash first", "“Release a credit hold”", "a cash customer’s first credit", ("set", "Put back", "the limit, as 4 · this order stays on credit"), "RN, GA", "Limit · Nansana Hardware · cash only again", "One act, two lines; before is missing (T3)"),
 (7, "RN", "debt.open", "Opening balance", "raw code debt.open", "over the customer’s limit", ("call", "Call", "Ruth sets it again before they trade"), "—", "", "No name for the task (D8)"),
 (8, "RN", "customer.edit · customer.merge", "Edited · Merged", "raw code customer.merge", "a merge that moves money", ("call", "Call", "a merge can’t be split"), "—", "", "No name for the task (D8)"),
 (9, "RN", "invoice.void", "Voided", "“Void an invoice”, up to 5 lines", "money goes back, or the largest in 30 days", ("call", "Call", "a new order"), "—", "", "No amount, no why (T1); not logged when the owner does it (N2)"),
 (10, "RN", "order.cancel · cancel.ask", "Cancelled · Kept", "raw code order.cancel", "money goes back", ("call", "Call", "a new order"), "—", "", "No amount, no why (T1); N2"),
 (11, "RN", "credit_note.raise", "Credit note", "the same, up to 3 lines", "the largest in 30 days", ("call", "Call", "a new bill for the goods"), "—", "", "Goods-back line opens nothing (T15)"),
 (12, "RN", "pick.settle", "Packed short", "“Settle a short pick”", "billed in full, though short", ("call", "Call", "Ruth changes it before the bill"), "—", "", "Words differ (D10)"),
 (13, "RN", "invoice.make", "Billed", "“Invoiced INV-…”", "never", ("call", "Call", "Ruth can void it"), "—", "", "Bill or invoice (D12); an order the run skips isn’t logged (N11)"),
 (14, "RN", "agent.change", "Agreed · Not yet", "“Answered {agent} on …”", "never", ("call", "Call", "the agent was told"), "—", "", "Doesn’t say yes or no (T4)"),
 (15, "RN", "stock.writeoff", "Written off · Kept on the shelf", "“Wrote off …”", "the largest in 30 days", ("call", "Call", "a fresh count"), "—", "", "—"),
 (16, "RN", "stock.correct", "Count taken · Count it again", "“Accept a stock take”", "the largest in 30 days", ("call", "Call", "a fresh count"), "—", "", "No value (T6); asking again isn’t logged (N5)"),
 (17, "RN", "trip.difference", "Took the check-in", "“Accepted the yard’s count”", "never", ("call", "Call", "answered once only"), "—", "", "An extra answered from a push isn’t logged (N4)"),
 (18, "RN", "restock.hold", "Not yet · Go ahead", "“Held restock”", "over six months of selling", ("back", "Put back", "owner_step_in → hold_restock_buy, until bought"), "RN, DO", "Restock · Wall plugs · Not yet", "No step-in today"),
 (19, "RN", "goal.set", "Goal", "“Goal for X: N in sales”", "never", ("set", "Put back", "owner_step_in → set_person_goal"), "RN, GA", "Goal · Brian · 30,000,000 again", "No step-in today; the first goal can only be changed"),
 (20, "RN", "order.move · order.assign · team.nudge", "Moved on · Job given · Nudged", "“Moved #… from … to …”", "never", ("call", "Call", "—"), "—", "", "A job given isn’t logged (N10)"),
 (21, "RN", "chat.move · chat.take", "Chat moved", "raw codes", "never", ("call", "Call", "Ruth moves it back"), "—", "", "Who had it is missing (T14)"),
 (22, "EA", "day.close · variance.book", "Closed · Short · Over", "one net figure", "any short or over; not closed by 08:00", ("call", "Call", "Esther opens the day again"), "—", "", "Net hides cash short with Mobile over (N3, T13)"),
 (23, "EA", "day.open", "Opened again", "“reopen a day”", "always", ("call", "Call", "Esther closes it"), "—", "", "Words differ (D11)"),
 (24, "EA", "payment.edit", "Corrected · Kept as it was", "two lines with no name", "after the day was closed", ("call", "Call", "Esther corrects it again"), "—", "", "Two lines say nobody (T9)"),
 (25, "EA", "payment.edit", "Refund given", "“Correct a payment”", "never, its void stands out", ("call", "Call", "the money is gone"), "—", "", "Wrong name (D13)"),
 (26, "EA", "bill.record · bill.pay · consign.settle", "Bill recorded · Bill paid · Goods left with us, paid", "“paper bill”, “consignor”", "never", ("call", "Call", "the money is gone"), "—", "", "Words banned by the glossary (D11)"),
 (27, "EA", "cash.expense · cash.income · cash.transfer", "Money out · Money in · Moved", "“{category} N {account}”", "the largest money out in 30 days", ("call", "Call", "Esther corrects it, or moves it back"), "—", "", "—"),
 (28, "EA", "payroll.run · agent.pay", "Wages paid · Rent paid · Bonus paid", "“commission paid”", "never", ("call", "Call", "the money is gone"), "—", "", "One line says commission (D11)"),
 (29, "EA", "loan.edit · asset.edit", "Loan · Asset bought · Asset sold", "“Bought … over y years”", "always, it is rare", ("call", "Call", "—"), "—", "", "—"),
 (30, "EA", "trip.cash", "Gave · Counted", "“Count a trip’s cash” for both", "a trip’s cash short or over", ("call", "Call", "—"), "—", "", "Give and count share a name (D13); older lines have no name (T10)"),
 (31, "ML", "price.confirm · price.list", "New price", "a line only when a price moves", "a cost up by a fifth", ("call", "Call", "Moses changes it"), "—", "", "Confirmed the same shows as 0 (D4)"),
 (32, "ML", "price.confirm", "Prices a day", "“Prices Sourcing confirms a day”", "always, a policy number", ("set", "Put back", "owner_step_in → set_prices_per_day"), "ML", "Prices a day · 6 again", "No step-in today"),
 (33, "ML", "product.edit · sourcing.lead", "Listed · Edited · Same item · Dropped", "“Listed … from n suppliers”", "never", ("call", "Call", "Moses changes it"), "—", "", "—"),
 (34, "ML", "supplier.edit", "Merged · Edited", "“Add and edit suppliers”", "a merge", ("call", "Call", "a merge can’t be split"), "—", "", "—"),
 (35, "DO", "price.confirm", "New price", "“Price paid on trip …”: no item, no name", "a cost up by a fifth", ("call", "Call", "Moses changes it"), "—", "", "One line per price, even unchanged (T8)"),
 (36, "GA", "counter.sell", "Sold at the counter", "“Sold over the counter INV-…”", "never: a sale, not a decision", ("call", "Call", "Ruth can void it"), "—", "", "Counted as a decision today; it leaves the count"),
 (37, "GA", "promise.record", "Promise recorded", "“Promise to pay …”", "never", ("call", "Call", "—"), "—", "", "The new Sales and Accounts apps don’t log it (N6)"),
]
APP = {"RN": ("Manager", "Ruth"), "EA": ("Accounts", "Esther"), "ML": ("Sourcing", "Moses"), "DO": ("Buyer", "Denis"), "GA": ("Sales", "Grace")}

# Governance out: id, what the owner changes, one word, function, which apps change, who hears, their words, today
G = [
 ("A", "Switches a job off or on", "Off · On", "owner_set_task", ["RN", "EA", "ML", "DO", "GA", "MK"], "RN", "Void · off for you", "Buttons stay, then fail; nobody told (D2)"),
 ("B", "Hires someone", "Hired", "staff row + invite-worker", ["RN", "EA", "MK"], "the new person", "their link to sign in, on WhatsApp", "Accounts isn’t told, though it pays them"),
 ("C", "Changes pay", "Pay", "staff.edit", ["EA"], "EA", "Pay · Joy · 650,000 a month", "Nobody told (D18)"),
 ("D", "Changes a role, or marks someone off", "Role · Off today", "staff.edit", ["RN", "MK"], "RN, HS", "Off today · Hassan", "Finds their app shut; three words for off (D17, D18)"),
 ("E", "Sets the shop’s goal", "Shop’s goal", "goal.shop", ["RN"], "RN", "Shop’s goal · November · 110,000,000", "The Manager’s app ignores it once a seller has a goal (D3)"),
 ("F", "Sets prices a day", "Prices a day", "owner_set_preset", ["ML"], "ML", "Prices a day · 8", "Nobody told; two different limits (D15)"),
 ("G", "Sets the shop’s markup", "Shop’s markup", "set_shop_preset", ["RN", "GA"], "RN", "Shop’s markup · 27%", "Prices move and Ruth isn’t told"),
 ("H", "Moves the evening summary", "Evening summary", "owner_set_preset", [], "only the owner", "", "Reaches only role owner"),
 ("I", "Edits the receipt", "Receipt", "owner_set_preset", ["GA"], "nobody needs to", "", "Only the desk prints it (D16)"),
 ("J", "Sets up mobile payments", "Mobile payments", "shop_payment_providers", ["PS"], "nobody needs to", "", "—"),
 ("K", "Edits aisles", "Aisles", "owner_set_preset", ["MK", "ML"], "nobody needs to", "", "Called categories; Sourcing doesn’t read them (D7)"),
]
# Drop from the app: no role app reads them (D6, D7)
DROPPED = ["Units", "Places", "Money-in words", "Money-out words"]

# For good: id, what, what is named in full, function, where, what is safe
P = [
 ("P1", "Delete for good", "the customer, supplier or item, by its full name", "new delete_for_good · the desk’s own refusals", "phone", "Refused while money is owed or an order is open"),
 ("P2", "Restore a copy", "the copy’s day and time, and what is lost since", "new restore_copy · a copy is saved first", "phone once built, the desk until then", "A phone’s copy can’t be restored today (D5)"),
 ("P3", "Clear all data", "the shop’s name", "new clear_shop · a copy is saved first", "phone once built, the desk until then", "The desk asks to type ERASE"),
]

# Taps from the app opened on Today: job, today (None = can't), new, how. A tap into a field counts, typing does not.
T = [
 ("Know if the shop is healthy", 1, 0, "Three answers in the hero"),
 ("See what stands out", 2, 0, "Worth a look, on Today"),
 ("Put a markup back", 4, 1, "Put back on the row, Undo 10 s"),
 ("Put a limit back", None, 1, "Put back on the row, Undo 10 s"),
 ("Set another value", 5, 3, "Row, the value, Set"),
 ("Call who decided", 3, 1, "Call on the row"),
 ("See yesterday’s log", 2, 2, "Log, the day"),
 ("Switch a job off", 4, 3, "Team, the person, the switch"),
 ("Change someone’s pay", 6, 4, "Team, the person, Pay, Save"),
 ("Hire someone", 9, 6, "Team, Hire, name, phone, role, Send link"),
 ("Set next month’s goal", 3, 3, "Team, the goal, Set"),
 ("Set prices a day", 3, 3, "Team, the number, Set"),
 ("Save a copy", 3, 2, "Team, Save a copy"),
 ("Fix the receipt", 5, 4, "Team, Receipt, the line, Save"),
]
STEP = [k for k in K if k[6][0] != "call"]
CALL = [k for k in K if k[6][0] == "call"]


HEAR = {"RN": "Ruth", "GA": "the salesperson", "EA": "Esther", "ML": "Moses", "DO": "Denis", "HS": "that person"}
def heard(who): return ", ".join(HEAR.get(x.strip(), x.strip()) for x in who.split(","))


def md_kinds():
    o = ["| # | From | Task | One word | The log says today | Stands out when | Step in | Who hears, in their words | Missing today |", "|---|---|---|---|---|---|---|---|---|"]
    for i, w, task, word, now, out, (how, btn, fn), who, words, gap in K:
        o.append(f"| {i} | {APP[w][0]} | `{task}` | **{word}** | {now} | {out} | **{btn}** · {fn} | {heard(who) + ': ' + words if words else 'nobody: nothing changed'} | {gap} |")
    return "\n".join(o)


def md_out():
    o = ["| # | The owner | One word | Through | Apps that change | Who hears, in their words | Today |", "|---|---|---|---|---|---|---|"]
    names = {**{k: v[0] for k, v in APP.items()}, "MK": "Store", "PS": "Agent"}
    for i, a, w, fn, apps, who, words, t in G: o.append(f"| {i} | {a} | **{w}** | `{fn}` | {', '.join(names[x] for x in apps) or '—'} | {heard(who)}{': ' + words if words else ''} | {t} |")
    o += ["", "| # | For good | Named in full | Through | Where | Note |", "|---|---|---|---|---|---|"] + [f"| {' | '.join(p)} |" for p in P]
    return "\n".join(o)


def md_taps(): return "\n".join(["| Job, from Today | Now | New | How |", "|---|---|---|---|"] + [f"| {j} | {a if a is not None else 'can’t'} | **{b}** | {h} |" for j, a, b, h in T])


assert all(b <= a for _, a, b, _ in T if a is not None) and len({k[0] for k in K}) == len(K)
if __name__ == "__main__":
    import os, re
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../audit/owner/")
    for f, k, fn in [("handover.md", "kinds", md_kinds), ("handover.md", "out", md_out), ("flow.md", "taps", md_taps)]:
        if not os.path.exists(d + f): continue
        s = re.sub(rf"(<!-- made:{k} -->\n).*?(<!-- /made:{k} -->)", lambda m: m[1] + fn() + "\n" + m[2], open(d + f).read(), flags=re.S)
        open(d + f, "w").write(s)
    print(len(K), "kinds ·", len(STEP), "step in by a tap ·", len(CALL), "by a call ·", len(G), "settings out")
    print("taps", sum(a for _, a, _, _ in T if a is not None), "->", sum(b for _, a, b, _ in T if a is not None))
