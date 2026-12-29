# The Agent app's design language (agent.html, live, 29 Oct 2026)

The one shared reference for the Buyer redesign. Values are copied from
`agent.html` (`:root` at line 236 and the `.ax-*` rules after it) and checked
against Kevin's phone screenshots of the live app (Today, and the basket).
The old `.design/agent-app/*` canvas is out of date: do not use it.

## 1. The idea in one breath

A navy hero that says how you are doing in one number, a warm paper body of
white cards, and **one red move** — the round + in the tab bar, or a red slide
in a dark dock. Lists are short rows you act on in place (a navy pill
"Ask" on the row). Counts sit in four small tiles ("On the move"), each with a
face-dot strip and a red badge when something waits. Money is IBM Plex Mono.

## 2. Tokens (`agent.html` :root)

| Token | Value | Use |
|---|---|---|
| `--navy` | `#16203C` | hero, dock, round pill buttons ("Ask", "Play all"), active chip |
| `--navy-2` | `#243052` | avatar on navy, raised navy |
| `--navy-3` | `#2A3350` | the strip behind a sheet |
| `--bg` | `#F7F5F2` | paper ground |
| `--panel` | `#FFFFFF` | cards |
| `--tile` | `#F1EEE8` | tiles inside a card, icon grounds |
| `--line` | `#E6E3DD` | card hairline |
| `--dash` | `#C9C4BA` | dashed "not yet" tiles (Baskets), empty picker |
| `--ink` / `--ink-soft` / `--ink-faint` | `#1C2233` / `#5F6980` / `#6B7480` | text (faint on white only) |
| `--on-navy` | `#B3BCD2` | text on navy |
| `--accent` | `#C93A30` (deep `#A82D24`, soft `#FDE8E4`) | the + FAB, slide knob, red count badges |
| `--good` / `--good-bg` | `#0F6B43` / `#E4F4EA` | done, in hand |
| `--warn` / `--warn-bg` / `--warn-ink` | `#95530C` / `#FDEEE1` / `#7A4A02` | waiting, late |
| `--bad` / `--bad-bg` | `#8E2A22` / `#FBE5E2` | problem |
| `--mint` | `#6FDCB0` | good on navy ("● Live", "+0 yours") |
| `--font-sans` | Figtree | everything |
| `--font-money` | IBM Plex Mono, tabular, `-.02em` | every number |
| `--shadow` | `0 6px 20px rgba(27,36,56,.18)` | lifted things |
| `--shadow-up` | `0 -8px 24px rgba(22,32,60,.18)` | the dock |

Avatar tints (identity only, by id): `#DCEAF8/#1A5A8A`, `#F6E4F1/#7A3268`,
`#DDF1EE/#0E5E57`, `#E4E6FA/#3A3F9B`, `#E8EBF0/#3D4A5C`.

**Same family as the Buyer app today** (navy + paper + oxide red + mint, Figtree
+ Plex Mono). The differences are in the parts and the flow, not the palette:
the Agent hero is flat `--navy` (no radial glow); cards are white with a 1px
`--line` and radius 16; one red thing per screen; counts are tiles, not rings.

## 3. Type

| Where | Size / weight |
|---|---|
| Hero greeting | 24–26 / 700 white |
| Hero date line | 15 / 600 `--on-navy`, with "● Live" chip (12/600, mint dot pulsing) |
| Hero overline | 12 / 600 caps +.06em `--on-navy` ("YOURS · OCTOBER ›") |
| Hero figure | mono 32–44 / 600, "UGX" at half size `--on-navy` |
| Section head (`.ax-sec h2`) | 17 / 700; count right 13 / 600 `--ink-soft` |
| Row title (`.ax-nk .n`) | 14–15 / 700 |
| Row sub (`.ax-nk .s`) | **mono 11** `--ink-faint` ("ask the shop in one message") |
| Row count (`.ax-nk .c`) | mono 18 / 600 in the state colour |
| Tile number / label | mono 18 / 600 · 11 / 600 |
| Pill (`.ax-pill`) | 13 / 700, h 30, radius 999 |
| Tab label | 12 / 600 (active 700, icon filled) |
| Dock total | mono 22 / 600; earn line mono 13 mint |
| Slide label | 16 / 700 white |

## 4. Parts

- **Hero** (`.ax-hero`): navy, radius `0 0 28px 28px`, padding `18 20 26`,
  gap 18. Top row: greeting + date/Live chip; avatar 44 round right (ring when
  you have a goal). Then overline, big figure, a 6px progress bar
  (`rgba(255,255,255,.12)` track, white fill) with "5% of your 1M goal · 2 days left ›".
- **Section head** (`.ax-sec`): 17/700 title left, mono count right.
- **On the move** (`.ax-move` in an `.ax-card`): four tiles in a grid,
  `repeat(4,1fr)` gap 6, each 64 tall, radius 12, `--bg` ground; icon 15 +
  mono number 18; label 11. The first ("Baskets", not sent yet) is a
  **dashed** tile. A tile waiting on you has a red **need badge** (22 round,
  top-right, mono 11) and a strip of face dots under the label.
- **Needs you** (`.ax-nk-h` + `.ax-nk`): red dot + 17/700 "Needs you" + count.
  Each row: white card, radius 16, min-h 60; 38px icon tile radius 12 on the
  state's soft ground; title 14/700; mono 11 sub; mono 18 count in state colour;
  a **navy pill** "Ask" (h 36, radius 999) — the action is on the row.
- **Next move** (`.ax-nx`, carousel): head with a navy pill "▶ Play all 1 +23k";
  cards 300 wide, scroll-snap; the lead card is navy with an amber chip
  ("Due for their usual"), a ring avatar and the reason ("+8 days past their
  rhythm").
- **Tab bar** (`.ax-tabbar`): white, hairline top, grid `1fr 96px 1fr`:
  Today · **red + FAB 64 round** (4px `--bg` border, `0 6px 20px rgba(201,58,48,.35)`,
  navy count badge) · Clients. Two tabs only.
- **Order/basket head** (`.ax-strip`): close circle · **dashed "Who's this
  for?"** picker (h 52, radius 16, `1.5px dashed --ink-soft`, ⇕) · avatar +
  basket button with a count.
- **Search row** (`.ax-qrow`): search field h 48 radius 14 white hairline,
  navy mic circle inside; a 48 square grid button beside it.
- **Item card**: photo tile, name 15/700, "1 Ctn × 160,000" mono, a soft chip
  at the end ("+0" amber = your earn).
- **Suggest row** ("Often with …"): link icon + 15/700 head, faint "in your
  orders"; a card with icon tile, name, thin green progress bar + "1/1", mono
  price "580,000 per ctn", **navy round +** (48).
- **Category chips**: white pills h 44 with a tinted line icon.
- **Dock** (`.ax-dock`): navy, radius `26 26 0 0`, padding 16, `--shadow-up`.
  Row: segmented control (`.ax-seg`, white pill on, icon + word: "Pickup" /
  truck) · total (mono 22) with mint earn line. Under it the **slide**
  (`.ax-slide` h 60 radius 999, `rgba(255,255,255,.08)`; red knob 50 with »,
  nudging 6px every 1.6s; label 16/700). Not ready: the knob greys and the label
  says what is missing ("Pick a client to send").
- **Pills** (`.ax-pill` good/warn/bad/soft): h 30, 13/700, icon 14.
- **Toasts / banners**: offline banner `--warn-bg`; paused banner navy with
  mint icon.
- **Empty** (`.ax-empty`): centred 14 `--ink-soft`, one fact.

## 5. Status

Status is a **tile count with a badge** (On the move: Baskets → Sent → Packing
→ Out) and a **row in Needs you** with the action on it. Words are short and
the same everywhere: Baskets, Sent, Packing, Out; "Packing 2+ days".
Colour always comes with a word or number.

## 6. How few taps

- Ask the shop about late packing: **1 tap** (Ask on the Needs-you row).
- Start an order: **1 tap** (+), add items **1 tap each** (+ on a row),
  pick who: **1 tap** (dashed picker), send: **1 slide**.
- Play the next move: **1 tap** (Play all).
- Nothing is a separate page if a row can carry it; the dock carries the money
  and the one move.

## 7. Do / don't for the Buyer redraw

- Do: navy hero with one figure; On-the-move tiles for the pipeline; Needs-you
  rows with the action on the row; two tabs + the red FAB; dark dock with a
  slide for the one irreversible move; mono for every number; dashed for "not
  started"; red badge for "waits on you".
- Don't: rings, torn-paper slips, stamps, radial hero glows, three-plus
  coloured chips on one row, explanation sentences, more than one red thing.

## 8. Manager additions (same language)

Parts the Manager boards (`docs/canvas/manager/*.dc.html`) drew that the Agent
app does not have. One line each: what it shows · the Agent part it is built from.

- **Price scale**: cost · asker · shop's on one track, hatched "never under cost" zone left of cost · the hero's 6px bar.
- **Rung row**: each rung (Shop's price 33,750 · Same gain 29,000 · Another price) is a tappable answer · Suggest row.
- **Decision sheet head**: "From Grace · #0555 · 2 of 8", avatar, ask, age · Order head (`.ax-strip`).
- **Dock with a white tap answer**: reversible answer as a white pill, navy text · `.ax-dock` + the seg's white "on" pill.
- **Outline "Kept" pill**: the safe second answer beside a slide (1.5px white-35% ring) · `.ax-pill`.
- **Lock-screen notification card**: evidence in 2–3 lines + one action, then Undo 10 s · Toasts/banners, navy.
- **Undo countdown ring**: seconds left round the Undo pill · the FAB's count badge.
- **Row slide**: a slide that sits on a Needs-you row · `.ax-slide`.
- **Decide header with queue strip**: × · "1 of 8 · oldest first" · segment per waiting decision · Order head.
- **NEXT preview card**: dashed row of the next decision under the sheet · Next move card.
- **Stage columns in hero**: Checking · Buying · Packing · On the road · Delivered with counts, need badges, face dots · On the move tiles.
- **Stage track**: where an order is along the five stages · On the move tiles in a row.
- **Age-vs-limit bar**: time in a stage against its limit, the over part in bad · the hero's progress bar.
- **Truck-wait ring**: minutes someone has stood waiting · the FAB's round + count badge.
- **Short-pick cell grid**: one cell per unit, dashed cells for the missing · On the move tiles at cell size.
- **Shelf/carton cell meter**: shelf before → after, or carton split order/shelf · short-pick cell grid.
- **Twin-bill tiles**: two bills side by side, "Stays" / "Void" · Item card.
- **Owes before → after bar**: struck old figure → new, one bar · the hero's progress bar + mono.
- **Bills-itself ring**: hours left of the 24 h before the bill goes · Next move's ring avatar.
- **Photo tile**: the yard's photo with its time · Item card photo.
- **What-happens tiles**: each answer as a small card with its result (Keep it +2 · It goes back) · Category chips.
- **Report switch**: a line on/off before the slide (write-off) · `.ax-seg`.
- **Aging bar by band with hold line**: debtors by age band, the hold day marked · the hero's progress bar, split.
- **Days track with hold tick**: one debtor's bills on a day line, hold day dashed · Suggest row's progress bar.
- **Week strip**: day chips to pick a promise day · Category chips.
- **Pair picker**: two look-alike records, tick the one to keep · dashed "Who's this for?" picker.
- **Per-person goal bar with pace mark**: invoiced vs goal, a tick at today's pace · the hero's goal bar.
- **+/− stepper row**: a figure (goal, hold days) with − and + · Suggest row's navy round +.
- **Hold-line scale with customer dots**: customers by oldest bill, hold line between · aging bar.
- **Push preview strip**: the words the person will get, bell + "Grace sees it" · Toasts/banners.
- **Nudge/Give segmented head**: what to do with a person or order · `.ax-seg`.
- **Before/after dot chart**: taps before (grey) → after (green), red when no drop · Suggest row's progress bar.
- **Struck pill**: a choice that is gone (Keep held) · `.ax-pill` soft, struck.

**Manager choice (Nov 2026):** need badges and the "Needs you" dot are **navy** in the Manager app, so the
only red on a screen is the one move (the + FAB, or the slide knob). The Manager's screens carry many
waiting counts at once; red on each would compete with the one move.

## 9. Parts added by the Sourcing redesign (28 Dec 2026)

Same language, for work the Agent app does not have. Drawn on the "Sourcing — Agent language" canvas (`docs/canvas/sourcing-agent/`).

- **Waiting on others** — a section under Needs you for people outside the app who owe an answer (a supplier asked on WhatsApp). Row: name · "Asked · 09:12" · one line per thing asked · its pills (Price, or All same / Some changed), so the answer can be entered whenever it comes. The app never shows an answer it cannot see. "No reply" only on a row with nothing left to enter.
- **Clean-up** — a second section under Needs you for one-tap tidy jobs (merge, same item, a fix, an aisle), each with a 10 s Undo; Merge keeps a slide.
- **Folded section** — a long section shrinks to one 44px line "Title N ›" (two can sit side by side), so nothing runs under the tab bar.
- **Ask dock** — the navy dock with one line ("1 new ask · 2 prices") and one white button ("Ask on WhatsApp") that opens the message; no second sheet.
- **End screen** — one drawing for every finished flow: a 360px navy hero (check, title, one fact), the pushed rows (avatar, name · role, bell word), one "Back to Today".
- **Eye line vs bell line** — a bell line is a real push and says what the person gets after this action; an eye line ("Grace's app · Looking") is what another app only shows, no push.

## 10. Parts added by the Accounts redesign (28 Dec 2026)

Same language, for a treasurer's work the Agent app does not have: a cash book, a ledger, a count against an expected figure. Drawn on the "Accounts — Agent language" canvas; every part is a function in `docs/canvas/accounts-agent/tools/`. After the dash: the Agent part it grows from.

**One figure, three places**
- **In-hand split**: one total, one bar, three tiles Cash · Mobile · Bank that add up to it · Goal hero.
- **With Denis**: a dashed amber line for shop cash in someone's pocket. It is in the total, not in the drawer, not spent · Goal tile.
- **Account tiles in the dock**: the picked account widens and shows was → now · Pay method tiles.
- **Was → now**: the old figure struck, the new one beside it, before the slide. On bills, accounts and what a customer owes · Client pays (struck list price).

**A count against an expected figure**
- **Count card**: what was counted, large; the book's figure under a bar; the gap as a chip: Agrees (green), Short (red), Over (amber) · Client pays card.
- **Same**: one tap says the phone or the bank shows this figure. Cash is always typed · `.ax-pill`.
- **Trip equation**: gave − each stop = cash back, on one bar with matching keys · Order money bar.
- **The slide names the gap** ("Close · 5,000 short") and books it. No second screen · `.ax-slide`.

**The book**
- **Hour bars**: in above the line, out below · Money's month bars.
- **Book row**: what, time, who took it (face), amount with its sign, account; earlier lines fold with their sums · Order line.
- **Proof table**: opening, in, out, moved, short = counted, a column per account. Only on a closed day · Receipt.
- **Days strip**: a day is a tick, or a dot when it is Not closed · Week strip.
- A move between accounts is its own colour and never "in" or "out".

**Owed and to pay**
- **Age ring**: a customer's initials in a ring that fills to the 21-day hold · Goal ring.
- **Day cells**: one cell per day since the oldest bill, a line at 21 · Days track.
- **Due strip**: what is left in hand each day after what falls due; the shortfall hangs below in amber · Month bars.
- **Pay group**: bills ticked under the account they leave from; ticked = due by today · Basket lines.
- **Paper bill**: the yard's count drawn as the supplier's bill, ready to record · Receipt.
- **Pay tile**: a person and their month; tap when they were off · Client tile.

**The +**
- **Kind tiles**: every kind of money in, out or moved on one sheet, the last one picked · Category tiles.
- **From → to cards**: two accounts with the amount between them; In hand says Same · Basket move.
- **Quiet +**: on a tab that holds a slide, the + is navy and flat, so the knob is the one red thing.

**Reasons are the button**: Entered twice · Returned · Damaged · Wrong price each send the ask in one tap, with Undo · Change sheet.

## 11. Parts added by the Supplier redesign (28 Dec 2026)

Same language, for someone outside the shop who mostly answers. Drawn on the "Supplier — Agent language" canvas; every part is a function in `docs/canvas/supplier-agent/tools/`. After the dash: the Agent part it grows from.

**Being asked**
- **Three tabs, no +**: a supplier starts almost nothing, so the one red thing on a screen is the slide's knob · `.ax-tabs`.
- **Ask card**: the face of who waits and for how long, the lines, and a navy foot that holds what they will hear, the money and the slide. Every line starts at the usual answer · Client pays card + dock.
- **Answer switch**: two words, the line's answer and Out. The lit half says the answer itself: Yes, Same, New price, Short. Touched only when it is different · Pay method tiles.
- **Line edit in place**: the touched line opens where it stands: the switch, how many, price with the old one struck, and quick amounts (+1,000 +2,000 +3,000) above the pad. No second screen · Change sheet.
- **Lock-screen notice**: a push with its own answer on it (Yes · all 2, All same, Ready, Fewer) · Bell line.

**What happens next**
- **Step track**: the agreed words as steps: done solid, the latest one ringed, later ones dashed. Nothing is ringed before it has happened. The money is a line of its own under the track, never a step of the goods · Track.
- **Count cells**: one cell per piece asked; empty cells are what is short · Goal bar.
- **Counts at each hand**: the same goods as they said, as collected, as checked in; drawn as cells to true scale, so ends that are level agree · Order money bar.

**Prices and goods**
- **Shelf counts**: Asked, Have it and Out as three small counts that filter the list · Filter chips.
- **Have it / Out**: the same two-word switch on every row of the list, one tap, no opening; the lit half is the state · Pay method tiles.
- **Unit cells**: one cell per piece left with the shop, green with a tick once sold · Goal bar.

**Money**
- **Calendar leaf**: the day the money comes, as a page off the wall calendar, beside the amount · Date chip.
- **Day cells to pay day**: from the bill to the day it is paid, the money on its day; late days follow it in amber · Days track.
- **Not right**: one outlined card with its reasons already on it and the face of who gets them. A reason is the send, with Undo; nothing opens first · Reasons are the button (section 10).

**Coming in**
- **Invite**: what will happen, as three joined rows (asks, coming, paid), and one red Open · Sign in.
- **PIN pad**: the same pad as a price, dots that say how many are left to type · Number pad.

## 12. Parts added by the Owner redesign (29 Dec 2026)

Same language, for someone who looks and rarely acts. Drawn on the "Owner — Agent language" canvas; every part is a function in `docs/canvas/owner-agent/tools/` (`kit.py`, `today_parts.py`, `log_parts.py`, `team_parts.py`). After the dash: the Agent part it grows from.

**Health at a glance**
- **Three verdicts**: Money, Orders, Decided as three glass tiles in the hero. Each is a mark, one word and one figure; green is a tick, amber is an eye, never red · Today's figure tiles.
- **Pace tick**: today's even pace as one amber tick on the goal ring or bar; ahead and behind need no words · Goal ring.
- **No +, no badge, ever**: nothing waits for the owner, so nothing counts at them · Tab bar.

**The log**
- **Time in the stage**: a thin bar against the shop's limit for that stage, with `1 h 35 of 2 h` · Track.
- **One act, one row**: the face of who decided, the agreed word, was → now with the old figure struck, and one button · Clients row.
- **Reason chip**: why a row stands out, two to four words, amber with a flag. A row with none is routine · Status chip.
- **As usual**: everything routine folded into one line, a face and a count per person · Folded section.
- **Count tiles**: the count over the word, one chosen in navy, where the counts must add up to the whole; not used under ten decisions · Filter chips.
- **Day strip**: a bar a day, with an amber cap where something stood out · Week columns.
- **Was, now, on one track**: cost, the old price and the new one to scale, the difference hatched · Money bar.
- **Thread**: who asked, who decided, who stepped in, joined top to bottom, each with who heard · Track.

**Stepping in**
- **Put back**: an outlined pill on the row, or a white one in the navy dock that says what it goes back to and who hears. A tap with Undo for 10 seconds; never a slide, never red, because it can be undone · Basket dock.
- **Call**: takes the same place when a decision can't be put back, with the honest other way · Call pill.

**Rules**
- **Set by**: a number, its value and the face of who set it last · Profile rows.
- **Only you can now**: switching off a job nobody else holds opens an amber note in its place: who asks for it, an arrow to the owner, and Undo · Needs-you card.
- **Goes / Stays**: what a permanent act removes and what it keeps, side by side, before any slide · Change sheet.
- **Named in full**: the thing's whole name heads the page and is said again in the slide; the red knob appears nowhere else in the app · Slide.
