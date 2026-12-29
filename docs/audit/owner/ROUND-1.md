# Owner · Round 1: interface and core workflows, live

Tested 29 Dec 2026, about 11:00–11:22 Kampala, on the live page (`owner.html`, main at `5019ebad`), as the owner on "Omni-ware (old records)", at 360 px wide in desktop Chrome. Writes were read back in the database. OWN-001 to 006, 008 and 011 are fixed and live since 29 Dec 2026.

## Works (do not regress)

| Job | Result |
|---|---|
| Evening summary 19 → 20 → 19 | saved, logged, "Nobody is told" |
| The same, undone within 10 s | nothing sent |
| No signal: a number changed, signal back | "Not sent yet", then sent once, by itself |
| A Manager job off, then on | saved, logged, pushes queued to the Manager |
| Put back one markup | the old value stands, logged as the answer to that line, push queued |
| Log: day strip, calendar, search by name and by order number | right days and lines |
| Money, Orders, Set-up, Delete or restore, You | open and read; no page errors seen |
| "Sold December 0" | agrees with the database: no order is invoiced in December |

Not tested: Delete for good, Hire, Save a copy, the Mobile payments switch, saving a goal, pay, phone or role, the limit sheet, a reload during Undo, 320 px, a real phone, pushes arriving.

## Fixed, on the branch `claude/owner-round-1`, live 29 Dec 2026

| ID | What was built |
|---|---|
| OWN-001 | `0204 owner_save_login`: the first change makes their staff record, with their own name and the job their login has; then it is anybody's change. Test: `owner-round-one-db` |
| OWN-002 | `0204 ow_is_handle`: a login handle is in no push and no new log line, whoever writes it; older lines are shown without it. You has Your name (`set_my_name`, there since 0164) |
| OWN-003 | `team/person.tsx`: every job keeps the place it had when the page opened |
| OWN-004 | `0204 ow_act_step`: the owner's own later change counts as one. An older decision whose value happens to stand again can still be put back: what it says is true |
| OWN-005 | `core/owner/rules.ts freshActs`: today's, and what stood out after the last working day's summary; Decided opens that day. The two missed on 28 Dec were at 19:58 and 23:03. The next evening's summary still counts its own day only |
| OWN-006 | Another value (prices 1 to 200, markup 1 to 200%, hold 1 to 365 days), and None for the shop's markup |
| OWN-008 | Faces wrap six a row, "+10" past two rows; a long name is cut with dots, never printed over the next |
| OWN-009 | From a day on, days: "140 days", with the hours only in the first two ("1 day 16 h"). A card a day or more in its stage says the limit and what is over it, on one line |
| OWN-010 | Add number, on every card and on an opened decision: their page opens at the phone, and Save comes back. An owner's own login with no record still says No number |
| OWN-011 | No name yet: "Good morning" alone |

Seen at 320 px, not fixed: figures in Today's top run to the edge. The shop's phones are 360.

## Serious

| ID | What happens | Cause | Smallest fix |
|---|---|---|---|
| OWN-001 | **Most of the desk team can't be changed.** "Off today" on the Manager is accepted, counts down 10 s, then "Not saved: This login has no staff record". The same holds for pay, phone and role. The Manager, Accounts, Sales and Sourcing logins have no staff record; nor do 16 of 17 floor logins and 1 of 2 Store logins | `core/owner/supabase/write.ts savePerson` refuses `user:` ids, after the hold | `owner_save_person` makes the staff record on the first change. Needs a migration |
| OWN-002 | **Staff are sent the owner's email handle** ("<handle> put it back"). It is also in the log's words and `by_name` | `ow_owner_word` reads the member's display name, which is itself a handle. You has no place to set a name | Never use a handle as a name: fall back to "The owner"; let the owner set the name in You |
| OWN-003 | **A job's switch moves when tapped.** "Send statements" off jumps left and "Take money" takes its place, so a second tap hits another job | `core/owner/rules.ts jobsOf` sorts switched-off jobs first | Keep the order while the page is open |
| OWN-004 | **"Put back" is offered on overtaken decisions.** After one put-back, three older lines on the same item offer it too, and the sheet's "Now" is an old value | `0203 ow_act_step`: a later change by the owner is deliberately not counted as "changed since" | Offer it on the newest line only; older ones say "Changed since". Read from the code and the screen; an overtaken one was not tapped |
| OWN-005 | **Unusual decisions after the day ends are missed.** Monday had 9 worth a look; on Tuesday Today says "All as usual" | `worthALook` reads today's decisions only | Count from the last summary, not from midnight |
| OWN-006 | **Some numbers can't be set back.** Prices a day is 20, but the choices are 4, 6, 8, 10 and the current one; Shop's markup can't go back to None | `team/rules.ts numbersOf` | Add "Another value", and None for the markup |
| OWN-007 | **Nobody can be taken off the team.** No "Left the shop"; 29 are listed, 17 of them floor logins, most named only "Staff" | never built | "Left the shop" on the person's page: ends the login, keeps the history. Needs a migration |

## Interface

| ID | What happens |
|---|---|
| OWN-008 | Team at 360 px: the Store card runs off the screen and the page scrolls sideways; drivers' names print over each other |
| OWN-009 | Hours never become days: "3379 h 11 · limit 2 h", "3377 h 11 over"; it wraps on the cards |
| OWN-010 | "No number" is a dead grey button on every card; it should add the number |
| OWN-011 | The greeting is cut: "Good morning, The ow…" |
| OWN-012 | Money shows one Cash figure; Accounts shows cash held by people apart from it |
| OWN-013 | A fixed markup reads as a bare "10,000" beside "2%" |
| OWN-014 | First names only: several people with one name look the same in Team, the Log and on cards |
| OWN-015 | Log rows say a thing twice: "Opened again / Opened again", "1,000 short / 1,000 short" |
| OWN-016 | Hire before a name is typed: "They gets", "Hi They" |
| OWN-017 | Undo on Numbers shows no countdown; everywhere else does |
| OWN-018 | Set-up: the receipt's phone number breaks over two lines |

## Left in the test shop

`digestHour` is now written as 19 (it was unset, which means 19). Anchor Bolts' markup is 2% (it was a fixed 10,000). Seven owner lines in the log, and three pushes queued to the Manager.
