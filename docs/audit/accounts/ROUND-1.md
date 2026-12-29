# Accounts · Round 1: interface and core workflows, live

Tested 28 Dec 2026, 22:50–23:08 Kampala, on the live page (`accounts.html`, builds 2fd2244c050a and 33aee5a12891; the no-signal test ran on an older copy the browser had kept, 3e5b518a6e98), as Accounts on "Omni-ware (old records)", at 360 px wide in desktop Chrome. Every write was read back in the database. WhatsApp was blocked; nothing went to a client.

## Works (do not regress)

| Job | Booked |
|---|---|
| Expense with a note, other income, a move there and back | one line each, right account, right sums |
| A partial slide; a move larger than the drawer | nothing booked; the slide says why |
| Take payment by Mobile with an ID; the same ID again in other letters | booked; refused, "Already in: …" with the time |
| Correct it to Cash (10 s Undo, then sent) | the same receipt moved, no second line |
| New bill by hand, then paid alone from Cash | recorded, then paid; what was unticked is untouched |
| Trip count (gave = paid) | one cost for each stop, "Counted · agrees", push sent |
| Asset bought, then sold | both lines, off the list after |
| Promise, Give cash, a day off, each undone within 10 s | nothing sent |
| Close with 1,000 short | gap booked, day closed, new money refused |
| Open the day again | the gap reversed by its own line |
| No signal: an expense kept on the phone, then signal back | sent once, by itself |

## Fixed, on the branch `claude/accounts-round-1-fixes`, live 29 Dec 2026

| ID | What was built |
|---|---|
| ACC-001 | `core/supabase/client.ts signOutHere`: a session another app on the browser still holds is only forgotten here, not ended; the shared login is carried in once, never again after a sign-out or a refusal. All six new apps. `sales.html`, `owner.html` and `agent.html` are the old apps and keep their own sign-out. Test: `sign-out-here-only` |
| ACC-002 | `shell/store.ts`: once the server says yes the slide answers and the new state shows (the same `ops` a tap shows); the books are read behind it. A read that overlapped a write is dropped. A line with no id yet is not sent: "Still saving". Test: `accounts-slides` |
| ACC-003 | `today/Give.tsx`: that person's own cash |
| ACC-004 | `core/owing.ts undated`: "No date" in Accounts, Sales and the Manager; its own part of the age bar, no late chip, no day on the statement. Board Owed. Sales still lists it under "Under 21 days", with "no date" on the row. Test: `no-date-debt` |

## Fixed next, on the branch `claude/accounts-round-1-rest`, live 29 Dec 2026

| ID | What was built |
|---|---|
| ACC-005 | The strip is the last six working days, with an arrow to earlier ones, back to the first day in the books (`hand.ts dayPage`). An old day nobody closed opens its book to read, not a count |
| ACC-006 | A bill with no number says the day it came: "Bill · Tue 6 Oct" |
| ACC-007 | Amount and day on the row. With no price on the paper, the day alone |
| ACC-008 | The last note is offered beside the pen; a tap takes it. Never filled in by itself |
| ACC-009 | More always shows; a kind from behind it takes the last tile's place. Out's Other is "Other cost" |
| ACC-010 | Other income takes a note. A line booked with no note no longer says its kind twice |
| ACC-011 | `parts/moneySlide.tsx`: every slide that books money (the +, Pay, Take, Refund, Count) is locked, "Closed", with Open again beside it |
| ACC-012 | One Closed page from every way in, with Open again on it |
| ACC-013 | Names wrap on Today, Owed, the +, Bills and Wages |
| ACC-014 | "Gave" shows the sum, as a move |
| ACC-015 | No reason picked for a customer past the hold; the button says "Pick why" |
| ACC-016 | "With Kevin 440,000 · Not in the count", its own row |

What each was, as found:

| ID | Sev | UI | What happens | Cause | Accept when |
|---|---|---|---|---|---|
| ACC-001 | High | no | Another Omni-ware app opened in the same browser signs Accounts out. Seen in the auth log: a `logout` 3 s after another page read the Accounts login; Accounts then lost its session at the next reload. Which app it was is inferred (the Buyer login follows) | `core/supabase/client.ts carryLogin` copies the shared login into any app with none; an app that refuses the role calls `signOut({scope:'local'})`, which ends that same session | an app never carries a login whose role it does not take, and refusing one only forgets its own copy. All apps: shared code |
| ACC-002 | High | yes | Every slide holds "Sending" 2.5–9.6 s (median about 6). The server's part was 0.5–5.5 s; the rest is reading all 28 tables again before it answers | `shell/store.ts run`: `await refresh()` before it returns | the slide answers when the server does; the read follows behind. Then look at `trip_cash_count` (5.5 s), `receive_payment` (4.6 s), `record_bill` (4.4 s) |
| ACC-003 | High | yes | Give cash shows all the cash that is out as if this person had it: "With The owner 760,000 → 1,096,000", when the 760,000 was the Buyer's | `today/Give.tsx`: `h.out` for everyone | their own figure (`heldBy`), 0 → 336,000 here |
| ACC-004 | High | no | A debt with no date is "today" every day: never late, in the 0–7 band, and its statement starts today | `core/owing.ts` `firstDay … \|\| today` | it reads "No date" and is not counted as new. Shared rule: Sales and the Manager change with it |
| ACC-005 | Medium | yes | Earlier weeks cannot be opened. On a Monday the strip holds only today, so Saturday's book is out of reach | `hand.ts week` is this week only; the strip has no way back | any day in the last 150 can be opened from the Cash book |
| ACC-006 | Medium | yes | Later: 12 bills, five of one supplier, each only "Bill" | `core/accounts/pay.ts` `what` is the number or nothing | a bill with no number shows its day |
| ACC-007 | Medium | yes | Bills to record on Today say "Paper bill · 1": no amount, no day; two rows look the same | `today/Rows.tsx case 'record'` | amount and day on the row |
| ACC-008 | Medium | yes | The + opens with the last expense's note filled in; it goes on the next one unless it is wiped (it did in the test) | `plus/Money.tsx` `was.note` | the kind and account are remembered, the note is offered, not filled. The canvas draws it filled: Kevin decides |
| ACC-009 | Medium | yes | After an expense outside the first three, its tile takes More's place: Airtime, Power, Asset and Owner are behind a tile that looks chosen. With Other last, two tiles both say "Other" | `plus/Money.tsx` `folded` | More always shows |
| ACC-010 | Medium | yes | Other income has no note, so the book reads "Other Income · Other Income" | `plus/Money.tsx`: Note is for Out only | a note, as for a cost |
| ACC-011 | Medium | yes | On a closed day the + takes everything, waits 8 s, then says "Accounts opens it again first" to Accounts, with Try again, which cannot work | nothing in `plus/` reads `isClosed` | the slide is locked from the start, "Closed", with Open again |
| ACC-012 | Medium | yes | Closed, opened by its button, has no way to open the day again; only a tap on the day in the strip does | `cash/closed` with and without `again` | one Closed page, with Open again |
| ACC-013 | Low | yes | Cut at 360: "The owner asks for ca…", "Andre…" on Wages, a long supplier's name | one-line names | they wrap |
| ACC-014 | Low | yes | Done today: "Gave" shows no amount | `needs.ts` puts null | the sum, as a move |
| ACC-015 | Low | yes | Ask for a limit comes with "Pays every 2 weeks" picked, for a customer 110 days late | `owed/Limit.tsx` | no reason picked for a late customer |
| ACC-016 | Low | yes | Closed says 3,109,139 and In hand 3,549,139; the 440,000 with the Buyer is not on the page | `cash/Closed.tsx` | its own row |

## Not tested live

Loan, refund, an agent's cash and bonus, wages and rent paid, asking the Manager (limit, void, return), statements and bills sent (WhatsApp), photos, a push arriving on a phone, two phones at once, 320 px.

## Left in the books by this test (all in the test shop)

Lines 22874–22885, 22887, 22889, 22890: airtime 1,000 twice, other income 1,000, two moves that cancel, a customer's payment of 1,000, a bill of 1,000 (TEST-28) paid, "TEST wheelbarrow" bought and sold, a gap of 1,000 and its reversal; and the Buyer's 320,000 trip, counted. 28 Dec is open again, with its count kept.
