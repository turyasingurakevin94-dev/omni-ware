# Line-up ledger: every scenario, every role app

**Goal (Kevin, 31 Dec 2026):** one order travels receive → buy → yard → deliver →
get paid through every role app, in every scenario the shop really has, with no
step that fails, confuses or is not needed. A 15-year-old who has never seen the
apps can do any role's part from the screen alone. Simple beats complete.

This file is the memory of that work. A later session reads it first, then takes
the worst row that is not "clean". It is updated and committed after every walk.

## How a walk is done

- In real Chrome, on the running site, 360px wide, one tab per role, each signed
  in as that role's test user. Tap, type and read like a person.
- Test customers only. Client names, phones and places are real and never go
  into this file, a commit, a test or the code.
- At every screen the junior's four questions: (1) where am I and what is this
  for, (2) what do I tap next, (3) did it work, (4) did I need to know anything
  not on the screen. Any "no" or hesitation is a finding. So is any tap, field,
  screen, word or approval the junior could do without.
- A screenshot at every step, kept under `docs/audit/cross-app/lineup/<id>/`.
  Taps are counted per role.

## Status words

`untested` · `fails` (a step cannot be done) · `friction` (works, with a
finding) · `clean` (three walks in a row, online and offline, no finding).

## The edge runs

Every scenario is also run these six ways. A cell is blank until run, then
`ok` or the finding's id.

| Code | Run |
|---|---|
| E1 | Offline in the middle of a step, then back online |
| E2 | Double tap on the action |
| E3 | App closed and opened again in the middle of the flow |
| E4 | Wrong role tries the step |
| E5 | Empty state (nothing of this kind yet) |
| E6 | First day, a shop with no data |

## The scenarios

Roles: Sa Sales · So Sourcing · Bu Buyer · St Store · Wo Worker · Ma Manager ·
Ac Accounts · Ow Owner · Ag Agent · Su Supplier · Cl Client · Ca Catalogue ·
SL staff link · Co console. Taps: `before → now`, blank until counted on screen.

### A. The main road

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | Stock sale from the yard: every line on our shelf, skips Checking, packed, delivered, billed, paid | Sa → St → Ma (bill) → Ac (send) → Sa or Ac (paid) | | untested | | | | | | | |
| A2 | An item that must be bought: suppliers asked, trip planned, cash given, ridden, handed in, checked in, then as A1 | Sa → Bu ⇄ Su → Ac (cash) → Bu → St → Ac (count) → St → Ma → Ac | | untested | | | | | | | |
| A3 | An item that must be sourced: Sales forwards "we don't sell it", Sourcing finds, prices, lists; Manager sets markup; Sales told; then as A2 | Sa → So ⇄ Su → Ma → Sa → Bu … | | untested | | | | | | | |
| A4 | Counter sale at or above the shop's price: sold, paid, billed in one slide | Sa (St sees stock out; Ac sees income) | | untested | | | | | | | |
| A5 | Counter sale below the shop's price: waits for the Manager's yes, then sold | Sa → Ma → Sa | | untested | | | | | | | Review 29 Dec: "approved as asked" told nobody at the counter; 0205 says it now does. Check on screen. |
| A6 | Pickup at the gate: packed, Ready to collect, handed over | Sa → St → Ma → Ac | | untested | | | | | | | Review: Sales and Store used two tests for "is it a pickup". Check both screens on one order. |

### B. Orders that come from outside the shop

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| B1 | Agent order: agent sends, shop confirms, agent pays first (prepay) or on terms, delivered to agent's client | Ag → Bu → St → Ma → Ac → Ag | | untested | | | | | | | Review: no salesperson on the order, so "unpaid at the gate" told nobody. Agents get none of the new pushes. |
| B2 | Agent asks to change or cancel an order | Ag → Ma → Bu, Ag | | untested | | | | | | | |
| B3 | Client portal order | Cl → Bu → St → Ma → Ac → Cl | | untested | | | | | | | Same gap as B1: who is the salesperson? |
| B4 | Website (Catalogue) order or enquiry | Ca → Sa … | | untested | | | | | | | |
| B5 | WhatsApp order: cart becomes an order; chat taken by a salesperson | customer → Sa … | | untested | | | | | | | Must not message a real client. Walk only with a test number, else mark "could not walk" and say why. |

### C. Price and credit

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C1 | Price ask, approved as asked | Sa → Ma → Sa | | untested | | | | | | | |
| C2 | Price ask, changed by the Manager; Sales gets "Tell them" | Sa → Ma → Sa | | untested | | | | | | | |
| C3 | Price ask, refused: back to the shop's price | Sa → Ma → Sa | | untested | | | | | | | |
| C4 | Price coming: a line with no cost; Buyer finds the cost; the markup prices it | Sa → Bu → (Ma only if no markup) → Sa | | untested | | | | | | | |
| C5 | Credit sale inside the limit | Sa → … | | untested | | | | | | | |
| C6 | Credit sale over the limit, or no limit set: held, Manager releases / cash first | Sa → Ma → Sa | | untested | | | | | | | Review: two orders of reasons for a hold inside the Manager app. |
| C7 | Credit limit asked for a customer and answered | Sa or Ac → Ma → asker | | untested | | | | | | | |
| C8 | Packed, unpaid, cash customer at the gate: Store asks, Manager lets it go or not | St → Ma → St, Sa | | untested | | | | | | | |

### D. Getting paid

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| D1 | Payment in full on a bill | Sa or Ac (other is told quietly) | | untested | | | | | | | Review finding 1 (Sales sent no key) is marked done 29 Dec. E1 and E2 prove it. |
| D2 | Part payment | Sa or Ac | | untested | | | | | | | |
| D3 | Overpayment: give change, or keep as a deposit | Sa → Ac | | untested | | | | | | | |
| D4 | Payment on account (no bill named), spread oldest first | Sa or Ac | | untested | | | | | | | |
| D5 | Payment taken before the bill exists (on the order) | Sa | | untested | | | | | | | |
| D6 | A payment corrected or moved to the right bill | Sa or Ma asks → Ac | | untested | | | | | | | |
| D7 | Promise to pay recorded; debtor chased; statement sent | Sa, Ma, Ac | | untested | | | | | | | Statement goes to a client: walk to the last screen before send only. |
| D8 | Auto-invoice 24 hours after delivery; a held one goes to the Manager | (job) → Ma → Ac, Sa | | untested | | | | | | | Cannot wait 24 h in a walk: check on an order delivered more than a day ago. |

### E. When something goes wrong

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| E-1 | Short pick: Store packs fewer; Manager bills what went or the full count | St → Ma → Sa | | untested | | | | | | | |
| E-2 | Failed delivery: comes back to the yard | St → Sa, Ma | | untested | | | | | | | |
| E-3 | Part delivery | St → Ma → Sa | | untested | | | | | | | |
| E-4 | Return and credit note (goods back on the shelf or not; refund due) | Sa, St or Ac asks → Ma → Ac (refund) | | untested | | | | | | | Review finding 3 (phones left credit notes out of what is owed) marked done 29 Dec. Check the figure in Sa, Ma, Ac. |
| E-5 | Void a bill, with its money | Sa or Ac asks → Ma → Ac | | untested | | | | | | | Review: Manager and Store called a voided bill "Cancelled". |
| E-6 | Cancel an order before it is billed: Sales asks, Manager decides, Store puts back, Buyer holds | Sa → Ma → St, Bu, Sa | | untested | | | | | | | |
| E-7 | Stock report and write-off (damaged, lost, stolen) | St → Ma → St | | untested | | | | | | | |
| E-8 | Stock count: Store counts blind, Manager takes it or asks again | St → Ma → St | | untested | | | | | | | |
| E-9 | Trip comes back different from the Buyer's count; an extra on the truck | St → Ma → Bu | | untested | | | | | | | |
| E-10 | A line nobody has: dropped at Checking, or the client waits | Bu → Sa, So | | untested | | | | | | | |
| E-11 | Supplier says short, none, or a new price; line switched to another supplier or item | Su → Bu → Sa, Ma | | untested | | | | | | | |

### F. Buying and suppliers

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| F1 | Restock: Store says "We need more", Buyer adds it to a trip, Manager may hold it | St → Bu → (Ma) → St | | untested | | | | | | | decision-rights said the Buyer's screen for these asks was still to come. Check. |
| F2 | Supplier's bill recorded and paid | St (counted) → Ac | | untested | | | | | | | |
| F3 | Buyer pays a trip from their own pocket; Accounts pays back | Bu → Ac | | untested | | | | | | | rebuild.md: the new Buyer passed on no `own_money`. Check. |
| F4 | Trip cash: asked, given, counted back, short or over | Bu → Ac → Bu, Ma | | untested | | | | | | | |
| F5 | Sourcing confirms the day's prices; a supplier proposes a price in the Supplier app | So ⇄ Su | | untested | | | | | | | |
| F6 | Supplier invited by link; answers an ask; says a pickup is ready | So or Bu → Su → Bu | | untested | | | | | | | |
| F7 | Goods left with us (a supplier paid when they sell) settled | Ac | | untested | | | | | | | |

### G. Money in the back office

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| G1 | Expense recorded | Ac → Ow log | | untested | | | | | | | |
| G2 | Other income recorded | Ac → Ow log | | untested | | | | | | | |
| G3 | Transfer between Cash, Mobile and Bank | Ac → Ow log | | untested | | | | | | | |
| G4 | Payroll and rent: days worked (Manager), dues paid (Accounts) | Ma → Ac → Ow log | | untested | | | | | | | |
| G5 | Loan received and repaid | Ac → Ow log | | untested | | | | | | | Review: loans and assets were not in the new Accounts app. Kevin said "not now" to thrown-away assets (29 Dec). Loans: check; if no screen, ask Kevin (a job with no home). |
| G6 | Daily close: three counts, agrees / short / over; day opened again | Ac → Ow log | | untested | | | | | | | |
| G7 | Agent commission (bonus) asked and paid; cash an agent brings in | Ag → Ac → Ag | | untested | | | | | | | |
| G8 | Refund given | Ma (void, cancel, credit note) → Ac → Sa, Ma | | untested | | | | | | | |

### H. The team and the owner

| Id | Scenario | Roles it crosses | Taps | Status | E1 | E2 | E3 | E4 | E5 | E6 | Findings |
|---|---|---|---|---|---|---|---|---|---|---|---|
| H1 | Goals: Manager sets each salesperson's goal; Sales sees it move | Ma → Sa → Ow log | | untested | | | | | | | |
| H2 | Debtors: Manager watches, sets limit and terms, opening balance | Ma → Ow log | | untested | | | | | | | |
| H3 | Markup set on a product and the shop default | Ma → Ow log | | untested | | | | | | | Review: markup and hold days set in both Manager and Owner. One place only. |
| H4 | Customer added, edited, merged; chat taken, handed, moved | Sa, Ma | | untested | | | | | | | Real client details: add a test customer; never edit a real one. |
| H5 | Owner's log: every decision above shows once; the evening summary | Ow | | untested | | | | | | | |
| H6 | Owner steps in: puts a decision back | Ow → the role | | untested | | | | | | | |
| H7 | Owner's settings: hire, role, task switch, policy numbers, receipt details | Ow | | untested | | | | | | | Review: no role app read the tasks the owner switched off. Check a switched-off task in the role's app. |
| H8 | New staff joins by the staff link; a yard worker by the Worker app | SL, Wo, Ow | | untested | | | | | | | Review asks 10: does the Worker page still have a job the Store app does not do? |
| H9 | Pass the yard to a colleague; close the yard | St → St, Ma | | untested | | | | | | | |
| H10 | Console: each workflow above that still passes through index.html | Co | | untested | | | | | | | Kevin, 29 Dec: six console screens are reports only. Check none still acts. |

## One family: each app beside the Agent app at 360px

| App | Reads as the Agent app? | Decorative elements left | States missing | Accessibility |
|---|---|---|---|---|
| Agent (the reference) | | | | |
| Sales | | | | |
| Sourcing | | | | |
| Buyer | | | | |
| Store | | | | |
| Worker | | | | |
| Manager | | | | |
| Accounts | | | | |
| Owner | | | | |
| Supplier | | | | |
| Client | | | | |
| Catalogue | | | | |
| Staff link | | | | |

## Findings

One row per finding. Id = scenario id + a number. Fix order: delete the step →
merge into a screen that exists → make it automatic → reword → redesign.

| Id | Where | What the junior hit | Fix | Commit | Re-walked |
|---|---|---|---|---|---|

## Decided without Kevin

| Date | Choice | Why the simpler option |
|---|---|---|

## For Kevin to decide

Only three kinds of thing stop here: a job with no role, two copies of a money
rule that disagree, and anything that would touch real client details.

| Date | Question | What waits on it |
|---|---|---|

## Removed

| Date | Screen, step or file | Lines before | Lines after |
|---|---|---|---|

## Session log

- **31 Dec 2026** · Ledger written from decision-rights, the spec's order
  journey and the 29 Dec review. Nothing walked yet.
