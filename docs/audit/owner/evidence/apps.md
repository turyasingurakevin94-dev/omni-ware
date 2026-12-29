# The Owner's app against the role apps (evidence, 29 Dec 2026)

Read from code only; nothing was run against the live books. Short names: **own** = `owner.html`; **M/** = `src/apps/manager/`, **Mc/** = `src/core/manager/`; **A/** = `src/apps/accounts/`, **Ac/** = `src/core/accounts/`; **So/** = `src/apps/sourcing/`, **Soc/** = `src/core/sourcing/`; **St/** = `src/core/store/`; **ix** = `index.html`; `0197:927` = a line in that migration. `TASK_WORDS` is own:3263–3284; an unknown task falls back to its raw code (`taskWords`).

Three things to know first:
- `manager.html`, `accounts.html`, `sourcing.html`, `buyer.html`, `store.html` are built from `src/`. `sales.html` is frozen; the new Sales is `src/apps/sales`.
- `docs/audit/store/handover.md` does not exist; the Store uses `docs/audit/store/OTHER-APPS.md`.
- The console (`ix`) does not read `decision_log` at all.

## 1. Words

"Log line" is the sentence stored in `decision_log.what`. TW = the TASK_WORDS name the owner sees on the entry, the role's switches and the digest.

| Decision (task) | The deciding app says | Glossary / handover | Owner's app / log line | Agree? | Use |
|---|---|---|---|---|---|
| Price below the shop's (`price.approve`) | "Under the shop's price"; Approve · Set price · Use shop's price (Mc/words.ts:28, 72–74, 115) | same (GLOSSARY:186–196) | TW "Approve a price below the shop's"; line "Approved/Set … at …" (Mc/supabase/write.ts:143) | yes | **Price approved · Price set** |
| Item markup (`markup.set`) | "Set markup"; "its own" (Mc/words.ts:226; M/money/Markups.tsx:135) | Markups (GLOSSARY:206) | TW "Change markups"; line "Markup changed on X" (0122:414) | yes | **Markup** |
| Shop's markup (`markup.set`) | "Shop's markup", "Shop's 25%" (Mc/words.ts:222–223) | same | line "Shop's default markup changed" (0122:341); label "Wholesale markup" (own KEY_WORDS) | no | **Shop's markup** |
| Credit limit (`credit.set`) | "Limit 2M · 30 days", "Cash only" (M/money/Limit.tsx:25) | Cash only | TW "Set credit limits and the hold"; line "Credit for X: limit …, terms …" (0122:183) | near | **Limit** |
| Terms (`credit.set`) | "Days to pay" (A/owed/Limit.tsx:69), "30 days" (Manager) | — | "Terms" (own KEY_WORDS) | no | **Days to pay** |
| Hold days (`credit.set`) | Goals and limits page (M/team/Goals.tsx:45, 74) | — | "Hold after" (KEY_WORDS); "Credit hold line set to N days" (0122:342) | near | **Hold after N days** |
| Release of a held order (`credit.release`) | "On credit?" → Allow credit · Cash first · Load it (Mc/words.ts:31, 76–78) | same | TW "Release a credit hold"; line "On credit/Cash first: X" (Mc/supabase/write.ts:123) | TW no, line yes | **On credit · Cash first** |
| Opening balance (`debt.open`) | "Opening balance · N"; page "Old books" (M/money/Opening.tsx:59, 62) | Opening balance (GLOSSARY:94) | **no TW: raw `debt.open`**; line "Opening balance for X" (0148:349) | TW no | **Opening balance** |
| Void (`invoice.void`) | "Void the bill" → Voided; Keep as billed (M/decide/kinds/void.tsx:38, 59–62) | same (GLOSSARY:194) | TW "Void an invoice"; "Voided order #" (0122:248) | no ("invoice") | **Voided** |
| Cancel (`order.cancel`) | "Cancel order" → Cancelled; Keep order | same (GLOSSARY:190) | **no TW: raw `order.cancel`**; "Cancelled … with …" (0197:1423) | TW no | **Cancelled** |
| Credit note (`credit_note.raise`) | "Raise credit note" → Credit note raised; Keep as sold | same | TW same; "Credit note CN · … on …" (0197:1566) | yes | **Credit note** |
| Short pick (`pick.settle`) | "Packed short": Bill what went · Bill it all (M/decide/kinds/short.tsx:50–52) | Bill what went | TW "Settle a short pick"; line "Billed the full quantity / what went on" (Mc/supabase/write.ts:220) | TW no | **Packed short** |
| Invoice / bill (`invoice.make`) | "Bill it"; done word **"Invoiced"** (M/decide/kinds/bill.tsx:35–36; M/orders/ToBill.tsx:46) | "bills itself", "Bill to send" (GLOSSARY:108, 215) | TW "Invoice a delivered order"; "Invoiced INV-…" (0119:1002; auto 0184:961) | the Manager differs from itself too | **Billed** |
| Yard difference (`trip.difference`) | "check-in differs": Take the check-in (Mc/words.ts:37, 85) | Check-in (GLOSSARY:54) | TW "Accept a yard difference"; "Accepted the yard's count on trip …" (0122:751) | no; "count" is banned here | **Took the check-in** |
| Stock take accepted (`stock.correct`) | "A count to check": Take the count · Count it again (Mc/words.ts:40, 90) | Count taken (GLOSSARY:193) | TW "Accept a stock take"; "Count taken: aisle" (Mc/supabase/write.ts:260) | TW no | **Count taken** |
| Write-off (`stock.writeoff`) | "Write off" → Written off; Keep on the shelf | same | TW same; "Wrote off …" (0161:276) | yes | **Written off** |
| Merge customers (`customer.merge`) | "Taken twice?"; "Merge into X" · Not the same (M/money/Merge.tsx:74–75) | — | **no TW: raw `customer.merge`**; "Merged A into B" (0169:720) | TW no | **Merged** |
| Merge suppliers (`supplier.edit`) | "Merge into X" (So/decide/Merge.tsx:69) | — | TW "Add and edit suppliers" | TW too broad | **Merged** |
| Chat moved (`chat.move`, `chat.take`) | Sales gives or takes a chat (src/apps/sales/chats/GiveSheet.tsx, List.tsx:310) | — | **no TW: raw codes**; line 0170:138 | TW no | **Chat moved** |
| Seller goal (`goal.set`) | "Goals", "{month} · set" (M/team/Goals.tsx:117–118) | — | TW "Set each seller's goal"; "Goal for X: N in sales" (0122:990) | yes | **Goal** |
| Stage limits (`team.limits`) | "Stage limits" (M/team/Goals.tsx:121) | stage words GLOSSARY:32 | TW "Set stage time limits"; "Time limits for each order stage changed" (0122:344) | near | **Stage limits** |
| Hand a job (`order.assign`) | "Who rides it" (Mc/words.ts:239) | — | TW "Hand a job to someone" | near | **Job given** |
| Move an order on (`order.move`) | "Move it on · Delivered" (Mc/words.ts:231) | GLOSSARY:211 | TW "Move orders along"; "Moved #… from … to …" (Mc/supabase/jobs.ts:75) | near | **Moved on** |
| Agent change (`agent.change`) | "asks: fewer": Agree · Not yet (Mc/words.ts:45) | Agree | TW "Decide an agent's change"; "Answered {agent} on …" (Mc/supabase/write.ts:328) | near | **Agent's ask · Agreed / Not yet** |
| Restock hold (`restock.hold`) | Not yet · Go ahead (M/orders/Stock.tsx:52–53) | same | TW "Hold a restock line"; "Held restock: / Let restock go ahead:" (0122:820) | near | **Not yet · Go ahead** |
| Day closed (`day.close`) | "Close the day", "Close · Agrees" (A/cash/Close.tsx:102, 129) | Closed · Not closed | TW same; "Closed · …" (0197:2632) | yes | **Closed** |
| Day opened again (`day.open`) | "Open {day} again" (A/cash/Closed.tsx:156) | — | TW "Set an opening, **reopen** a day"; "Opened {day} again" (0197:2664) | TW no | **Opened again** |
| Short / over (`variance.book`) | Agrees · Short · Over (A/cash/Close.tsx:102) | same (GLOSSARY:106) | TW "Book a short or over" | yes | **Short · Over** |
| Supplier bill paid (`bill.pay`) | "Pay N" (A/bills/pay.tsx:91) | Bill paid | TW "Pay suppliers' bills"; "Paid {supplier} N {account}" (0197:2193) | yes | **Bill paid** |
| Bill recorded (`bill.record`) | "Bill to record" → Record (A/bills/Supplier.tsx:91, 133) | same; "paper bill" banned (GLOSSARY:109) | TW "Record a supplier's **paper bill**" | no | **Bill recorded** |
| Expense (`cash.expense`) | "Out": Fuel, Transport, Casual … (Ac/kinds.ts:33–40) | — | TW "Record an expense"; "{category} N {account}" (0197:2502) | near | **Money out** |
| Other income (`cash.income`) | "In": Other (Ac/kinds.ts:31) | — | TW "Record other income" | near | **Money in** |
| Transfer (`cash.transfer`) | "Bank the cash", "Mobile to Bank", "Bank to Cash" (Ac/kinds.ts:41–43) | Mobile, never MoMo (GLOSSARY:102) | TW "Move money between accounts"; "Moved N: …" (0197:2477) | yes | **Moved** |
| Wages / rent (`payroll.run`) | Wages, Rent (A/bills/Wages.tsx; A/bills/rules.ts:99) | — | TW "Run wages and rent" | near | **Wages paid · Rent paid** |
| Loan (`loan.edit`) | "Loan", "Take N" (A/plus/Loan.tsx:24–29) | — | TW "Record and repay loans" | yes | **Loan** |
| Asset (`asset.edit`) | "Asset", "Asset sold" (A/plus/Asset.tsx:27, 53) | — | TW "Record assets" | yes | **Asset bought · Asset sold** |
| Agent bonus (`agent.pay`) | "Bonus paid" (A/bills/Home.tsx:44) | Bonus paid; "commission", "settled" banned (GLOSSARY:114) | TW "Pay agents"; "Bonus paid" (0197:2244) but "Settled with {agent}: … commission paid" (0197:2391) | one line no | **Bonus paid** |
| Payment corrected (`payment.edit`) | "Correct" → Corrected (A/cash/Line.tsx:45, 61) | same | TW "Correct a payment"; "Corrected · …" (0197:927) | yes | **Corrected** |
| Trip cash (`trip.cash`) | "Give" → Gave (A/today/Give.tsx:49); "N counted" (A/today/CountDock.tsx:33) | Give cash → Gave; "Counted a trip's cash" (accounts handover:165) | TW "Count a trip's cash"; also used for "Gave {who} N for a trip" (0197:1646) | TW wrong when it is a give | **Gave · Counted** |
| Consignment (`consign.settle`) | "Goods left with us" (A/bills/rules.ts:99) | same; "consignor" banned (GLOSSARY:110) | TW "Settle with a **consignor**"; "Settled {supplier} N for what sold" (0197:2232) | no | **Goods left with us · paid** |
| Refund (logged as `payment.edit`) | "Give refund" (A/today/Refund.tsx:60) | Refund given (GLOSSARY:111) | line "Refund given · " (0197:1235), but TW reads "Correct a payment" | no | **Refund given** |
| Prices confirmed (`price.confirm`) | All same · Same · New price; page "Confirm today's prices" (Soc/moves.ts:92–99; So/decide/Ask.tsx:64) | same | TW "Confirm the day's prices"; line only when a figure moves (Soc/supabase/write.ts:152–174) | word yes, count no (D4) | **Prices confirmed** |
| Prices per day (`price.confirm`) | "a day" stepper (So/suppliers/You.tsx:40–90) | — | "Prices a day" (KEY_WORDS) | yes | **Prices a day** |
| Product added / edited (`product.edit`) | "List it · {Manager} sets the markup" (So/decide/List.tsx:74); aisle "Move to …" (So/today/Rows.tsx:8) | Listed | TW "Add and edit items"; "Listed “x” from n suppliers", "Edited “x”: aisle" (Soc/supabase/write.ts:220, tidy.ts:110) | near | **Listed · Edited** |
| Item twins / names (`product.edit`) | "Same item" · "Different" (Soc/moves.ts:65) | — | "“a” and “b” are one item" (Soc/supabase/tidy.ts:85) | near | **Same item · Different** |

Stage words: own STAGES (own:3370) says **"On road"** and **"Done today"**; GLOSSARY:32 and :44 ban both ("On the road", "Delivered today"). The Manager is right (Mc/words.ts:9–16).

## 2. Settings out

| The owner changes | Who reads it, and where | What the person sees | Told? | Ignored by |
|---|---|---|---|---|
| **A task switched off** (own:3906–3913 → `shop_task_off`) | Database only: `has_task()` and `ow_push_recipients` (0127:71, 89); price checks 0194:612–617 | The button is still there; after the tap, a refusal: "Your login cannot do this one" (src/core/notdone.ts:37), "… not on for this login" (Mc/supabase/write.ts:109, jobs.ts:48), Soc/supabase/tidy.ts:72–74 | **No.** Pushes for that task just stop | **Every app**: nothing in `src/` reads `shop_task_off` or `role_tasks`. Old `sales.html:6764` reads `role_tasks` but not the switches. If it was the only role with the task, the ask reaches nobody |
| **Hire** (own:3936–3994, `staff.hire`) | Manager and Store people lists; login by `invite-worker` | An invite email if one was typed | New person by email only; the Manager and Accounts no | — |
| **Pay** (`staff.edit`) | Accounts' wages: Ac/supabase/paying.ts:59, 72; write.ts:167. A wage already raised keeps its own rate (paying.ts:59) | New figure in Wages | **No**, neither Accounts nor the person | — |
| **Role** (`staff.edit`) | Login role moved by `invite-worker` (own:3989–3994) | Their old app refuses at the next open: "This login is not in …" (src/core/supabase/read.ts:62) | **No** | — |
| **Off work** (own:3956, `staff.unavailable`) | Manager Mc/supabase/rows.ts:225, M/team/Team.tsx:35, 99–109, 160; Store St/supabase/rows.ts:151; console pickers ix:65363, 71309 | Manager: "off today" | **No**; still gets pushes and can still sign in | Accounts (its own per-day "off", A/bills/Wages.tsx:78), Sales, Buyer, Sourcing |
| **Shop's goal** (own:3486; `manager_notes` target with no `who`) | Mc/supabase/rows.ts:244 `goal: goals \|\| own` | Team ring | **No**: 0184:1074 returns early with no `who` | **The Manager, once any seller has a goal** (their sum wins). Sales reads only its own goals (src/core/supabase/read.ts:86–113) |
| **Prices a day** (own:4039, 4064) | Soc/supabase/rows.ts:185 (default 6); So/suppliers/You.tsx:40–90 | New share on Today | **No** | Console's price review uses its own monthly `targetPerPeriod` (ix:123082, 123094). Limits differ: owner 1–200, Sourcing 1–100 |
| **Shop's markup** (own:4043, 4065; wholesale only) | src/core/supabase/read.ts:99; Mc/supabase/rows.ts:246; Ac/supabase/rows.ts:113; the client and agent functions; the database (0198) | New prices at once | **No**: the Manager is not told | Type "fixed" reads as 0 in the Manager (rows.ts:246), and a save there turns it into a percent |
| **Digest hour** (own:3834, 3848) | `ow_owner_digest` (0127) and own only | Owner's push | n/a | — (7, 13, 19, 21 offered) |
| **Receipt** (own:4116–4141) | Shop phone and address: src/core/supabase/rows.ts:38–39 (Sales picture, share); legal name in the agent catalogue. TIN and footer: old sales.html:7378 and the console (ix:46643, 121391). `autoPrintReceipt`: console only (ix:45698) | — | No | **New Sales** has no receipt print, so "Saved — the next receipt prints it" (own:4141) is true at the desk only |
| **MoMo set-up** (own:4147–4203) | `agent-initiate-momo-payment/index.ts:243`, `check-momo-payment-status/index.ts:217`, `mtn-provision-apiuser/index.ts:54`; console ix:89830 | Agents' clients can pay by phone | No | The seven shop and supplier apps (they do not take phone payments) |
| **Categories** (own:4213) | Store aisles St/supabase/rows.ts:164, 175; console; old sales.html:3936 | Aisle list | No | **Sourcing's List it** offers aisles from existing items only (So/decide/List.tsx:53, 86), though own:4234 says it suggests them |
| **Units** | Console only | — | No | Every app in `src/` |
| **Places** | Console only | — | No | Every app; the Buyer's route is fixed in code (src/core/buyer/rules.ts:28) |
| **Money words** (income, expense) | Console only | — | No | **Accounts**: fixed list Ac/kinds.ts:27–44, though own:4234 says it suggests them |

## 3. On a step-in

- What happens: `owner_step_in` (0127:295–331) changes the value back and writes a log line with `steps_in`. **It sends no push.**
- What the owner is told: "{name} sees it in the log" (own:3760). **False for the Manager and Sourcing.** The read policy (0123:643–645) allows only the owner and admins, the person who wrote the line, and a role with `finance.see` — Accounts alone (0123:76). The step-in line is written by the owner.
- `steps_in` is read by own:1327 only. No app in `src/` mentions it.

| Role | Where they could see it today | Do they? |
|---|---|---|
| Manager | "Today's answers" (M/decide/Done.tsx:52, from Mc/supabase/read.ts:147, 162) | No: the row is hidden from them. Only the changed figure shows, on Markups (M/money/Markups.tsx:90), with no name |
| Accounts | Allowed by the policy, but no screen shows the log (only writes it: Ac/supabase/write.ts:47) | No |
| Sourcing | Reads only `price.confirm` and `supplier.edit` lines (Soc/supabase/read.ts:52–54) | No |

Reach today: Step in works only for a markup on an item, and for the shop's markup, hold days and stage limits (`canStepIn`, own:3321–3325). For anything else the entry says it is not built yet and to call (own:3726).

Smallest fix: one push from `owner_step_in` to `decision_log.by` of the line changed, plus a read rule for the person whose line it answers. Then one mark, "{Owner} changed it back", on the Manager's Today's answers.

## 4. Permanent

What own PAGE.backup says (own:4269–4297): "Save a copy to this phone · every table"; Restore, Delete for good and Clear all data are rows that only show "runs on the desk … Settings › Data"; the heading over the last two is "FOR GOOD · EACH ONE ASKS YOU TO TYPE IT".

| Action | How it works in the console | Guard | Phone or desk |
|---|---|---|---|
| **Make a backup** | ix:123162 downloads the whole in-memory `data` | none | **Phone already** (own:4298): 23 tables + settings. Not "every table": leaves out sourcing_leads, supplier_commissions, follow_ups, product_links, media, places, rival_prices and more. The list of past copies lives on that phone only |
| **Restore** | ix:123171–123281: needs `products`, `suppliers`, `prices` at the top of the file, then replaces everything on every device with the mass-delete brake off (ix:123273) | One `confirm()`; nothing typed; no backup taken first | **Desk.** A phone would need a new server function |
| **Clear all data** | ix:123283–123311; menu ix:37564, 37681. Empties each listed collection, brake off (ix:123306) | Type `ERASE` | **Desk** (or a new server function) |
| **Delete a customer** | ix:98706 | Refused while they owe or have an open bill; then `confirm()` | Could run from the phone: one row, through a server function with the same refusals |
| **Delete a supplier** | ix:84252 | Refused while we owe them; then `confirm()` | Same |
| **Delete a product / variant** | ix:111906 / 111915 | `confirm()`; prices stay with a blank product | Product: same. Variant: desk (moves stock and price keys) |
| **Delete an order** | ix:63600; warning ix:66128. Also removes its payments from the cash book and puts stock back | `confirm()` | **Desk**; day to day this is Cancel or Void |
| **Delete a cash entry** | ix:120078: refused when a payment stands on it; both legs of a transfer go | `confirm()` | Desk |
| **Delete staff** | ix:86187: frees the orders and trips they hold | `confirm()` | Off work covers it on the phone |
| **Loan · asset · rent** | ix:135506 · 135821 · 106563 | `confirm()` | Desk |

Server guard under all of these: "owner only deletes" (0058:38, `is_shop_owner`); an admin cannot.

**The two backup files do not match.** The phone writes `{kind:'tables', tables:{…}}` (own:4298); the console refuses any file without top-level `products` (ix, "bad shape") and says "Could not read that file — is it an Omni-Ware backup?". Both are called `omni-ware-backup-DATE.json`. **A copy saved on the phone cannot be restored today.**

## 5. Today's taps (from the app opened on Today)

Counted from the code, not timed on a phone. Typing is not counted as a tap; a tap into a field is.

| Job | Taps | The way |
|---|---|---|
| See today's decisions | **1** | hero ring (own:3597) or Log tab |
| Open one decision | **2** | Log, row (1 for a price row in "Worth a look", own:3587) |
| Put a markup back | **4** | Log, row, Step in, the red button |
| Set another value | **5+** | Log, row, Step in, choose or step the value, Set; +1 for each extra point |
| Call the person | **3** | Log, row, Call; then the dialler. No Call button if they have no phone on file (own:3729) |
| Switch a task off | **4** | Yours, Team, role, switch. No question asked, no push |
| Change someone's pay | **6** | Yours, Team, role, person, field, Save |
| Hire someone | **5** by name only; about **9** with phone, role, pay and email | Yours, Team, Hire someone, name … Save |
| Set next month's goal | **3** | goal card, field, Set |
| Change prices a day | **3+** | goal card, stepper (1 each), Save |
| Change the shop's markup | **3+** | goal card, stepper (1 % each), Save |
| Change digest hour | **2** | Yours, hour |
| Make a backup | **3** | Yours, Backups, Save (then the share sheet on a phone) |
| Fix the receipt | **5** | Yours, Set-up, Receipt, field, Save |
| Yesterday's log | **2** | Log, ‹ |

## 6. Places the apps disagree

- **D1 Step-in.** Owner: "sees it in the log" (own:3760). Database: the Manager and Sourcing cannot read it (0123:643), nobody is pushed (0127:295). Fix: push and read rule in the database; the Manager's app marks the line; the Owner app says "told" only then.
- **D2 Switched-off task.** Owner: "refused by the database, in every app" (own:3907). Apps: buttons stay, the refusal comes after the work. Fix: role apps read their tasks at sign-in and hide or lock the button; the database pushes the role; the Owner app warns when nobody else holds the task.
- **D3 Shop's goal.** Owner: "shows … in the Manager's app" (own:4025). Manager: ignored once a seller has a goal (Mc/supabase/rows.ts:244). Fix: the Manager shows the owner's goal, and the sellers' sum against it.
- **D4 Prices confirmed.** Owner counts log lines (own:4006, 4040). Sourcing writes one only when a figure moves (Soc/supabase/write.ts:152–174). A full day of "All same" shows 0. Fix: the Owner app counts prices checked today, as Sourcing does.
- **D5 Backup file.** Phone file cannot be restored (own:4298 against ix:123171). Fix: the console accepts `kind:'tables'`, or the phone writes the console's shape.
- **D6 Money words.** Owner: suggested when Accounts records money (own:4234). Accounts: fixed list (Ac/kinds.ts:27–44). Fix: remove the editor from the Owner app (smaller), or Accounts reads it.
- **D7 Categories, units, places.** Owner: suggested in the apps (own:4234). Only Store aisles read categories; nothing in `src/` reads units or places. Fix: Sourcing's List it reads categories; drop units and places from the Owner app.
- **D8 Raw codes.** `debt.open`, `order.cancel`, `customer.merge`, `chat.move`, `chat.take`, `cancel.ask` have no TASK_WORDS entry, so they show as code on switches and digest (own:3906, 3798); an entry shows the raw code for every task (own:3713). Fix: Owner app.
- **D9 Stage words.** "On road", "Done today" (own STAGES) against GLOSSARY:32, 44. Fix: Owner app.
- **D10 Manager's words.** "Release a credit hold", "Settle a short pick", "Accept a yard difference", "Accept a stock take", "Void an invoice" against the Manager's own (section 1). Fix: Owner app; "Accepted the yard's count" (0122:751) in the database.
- **D11 Accounts' words.** "consignor", "paper bill", "reopen" (TASK_WORDS) and "commission paid" (0197:2391) are banned by GLOSSARY:109–114. "MTN MoMo" (own:4203) is a product name, so it can stay on set-up. Fix: Owner app; one database line.
- **D12 Bill or invoice.** Manager's button "Bill it", its done word "Invoiced" (M/decide/kinds/bill.tsx:35), the log "Invoiced INV-…". Fix: "Billed · #0550" in the Manager and the database line.
- **D13 Refund.** Logged as `payment.edit` (0197:1235), so its name is "Correct a payment". The same for giving trip cash, named "Count a trip's cash" (0197:1646). Fix: the Owner app leads with the log line, not the task name.
- **D14 "Only you set them".** The owner's numbers page (own:4019) against the Manager changing the shop's markup (Mc/supabase/jobs.ts:33–36) and Sourcing changing prices a day (0145). `docs/decision-rights.md`:179 gives both rights. Fix: Owner app shows who set it last.
- **D15 Prices a day range.** 1–200 (own:4064) against 1–100 (So/suppliers/You.tsx). The database allows 200 (0145:161). Fix: Sourcing allows 200 too.
- **D16 Receipt.** "The next receipt prints it" (own:4141): console only; the new Sales prints none. Fix: Owner app's words.
- **D17 Off work.** Owner "Off work for now", Manager "off today", console "unavailable"; Accounts does not know. No end date, still pushed. Fix: one word, **Off today**; pushes skip them.
- **D18 Pay or role changed.** Accounts pays from it and is not told; the person finds their app shut. Fix: one push to Accounts (pay) and to the person (role).
- **D19 Fixed markup.** An amount shows as 0 in the Manager (Mc/supabase/rows.ts:246). Fix: Manager.
- **D20 "Each one asks you to type it"** (own:4285). True for Clear only; deletes use a plain yes. Restore, which replaces everything, also asks only a plain yes. Fix: console asks for a typed word on Restore; Owner app's words.
- **D21 Worth a look.** Rows for a stuck order or a debtor open the whole Log (own:3583, 3585), not that order or customer. Fix: Owner app.
