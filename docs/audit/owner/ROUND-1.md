# Owner · Round 1: interface and core workflows, live

Tested 29 Dec 2026, about 11:00–11:22 Kampala, on the live page (`owner.html`, main at `5019ebad`), as the owner on "Omni-ware (old records)", at 360 px wide in desktop Chrome. Writes were read back in the database. Nothing here is fixed yet.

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
