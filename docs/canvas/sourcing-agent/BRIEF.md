# Brief for every Sourcing design agent

You draw ONE area of the Sourcing app (sourcing.html) on a design canvas, in the
**Agent app's** design language (agent.html, live). Design only, no app code.

## Read first (in this order)
1. `/home/user/omni-ware/docs/audit/buyer/agent-design-language.md` — THE design language. Follow it exactly.
2. `/home/user/omni-ware/agent.html` — `:root` tokens near line 236 and the `.ax-*` CSS rules after it (hero, ax-move tiles, ax-nk Needs-you rows, ax-nx, ax-tabbar + ax-plus FAB, ax-dock, ax-seg, ax-slide, ax-pill, ax-empty). Copy the real values. Do NOT use anything under `.design/` (out of date).
3. `/home/user/omni-ware/docs/audit/sourcing/flow.md` — the new Sourcing day (133 taps → 55). Your screens MUST realise it: the "Target" tables are the taps your screens must allow.
4. `/home/user/omni-ware/docs/audit/sourcing/handover.md` — every hand-off into and out of Sourcing: who sends it, the push, the words. Use its **agreed words** (§ Proposed agreed words) and nothing else.
5. `/home/user/omni-ware/docs/canvas/buyer/Today.dc.html` and `Replies.dc.html` — a finished board in this language, for the board LAYOUT, file format and polish level. Match that polish. Do not copy its content.
6. Your area's code in `/home/user/omni-ware/sourcing.html` (grep for it) — only to know what the job contains (every state, every exception). Do not copy its look.
7. `/home/user/omni-ware/docs/decision-rights.md` — Sourcing finds items and suppliers and keeps the price list right. **Sourcing never sets a markup** (Ruth, the Manager, does; Sourcing may only send an idea). Nothing waits on the owner.

## The app shape (fixed, all agents)
- Tab bar exactly like the Agent's `.ax-tabbar`: **Today · red + FAB · Suppliers**. The + opens Capture.
- Today's hero: navy, flat, radius 0 0 28 28, greeting "Good morning, Moses" + "Sat 17 Oct" + "● Live", overline "LISTED THIS WEEK ›", one mono figure **3**, a 6px bar "2 of 6 prices · 4 to go".
- Today's **On the move** tiles (4), the stage words: **Asked** (dashed: nobody asked yet) · **Looking** · **Found** · **Priced**. A red need badge when one waits on Moses; face dots for who asked. A tile opens the Pipeline page filtered to that stage (a page, not a tab).
- **Needs you** rows act in place: a navy pill on the row ("Ask", "Price", "Same", "Stock it", "Merge", "Apply"). At most two pills on a row. One red thing per screen. A slide (ax-slide in the navy ax-dock) only for irreversible moves: **List it** (into the catalogue), **Merge** two suppliers, **Drop** a request.
- **Every request shows who asked and what they get back**: a "From Grace · #0550" chip (avatar dot + mono order number, or "From Peter · agent", "From the website · 4 searches", "From Denis · #0556") and a "Grace sees: Found" line with a bell icon when a push goes. Use the agreed words from handover.md.
- **Prices**: there is no Prices tab. A supplier's prices due today ride the same Needs-you row as their asks (one WhatsApp message per supplier). Replies come back as one row per supplier: **All same** / **Some changed**. "Prices a day" (6) is set on You.

## Your artboard file(s)
Write each file with the Write tool at:
`/tmp/claude-0/s/311803541879/scratchpad/sc/project/<File>.dc.html`
Write ONLY your own file(s). Do not publish, do not touch the repo. You MAY render and look at your own board to check it:
`cd /tmp/claude-0/s/311803541879/scratchpad/sc && python3 render.py <File> && NODE_PATH=/opt/node22/lib/node_modules node shot.js <File>` then Read `shots/<File>.png`. Fix overlaps, clipped text, empty areas.

Board: fixed root **2040 × 1720 px**, background `#F7F5F2`, padding 40, Figtree.
- Top strip (≈64px): area title 28/800 · chips "Comes in: …" (navy) and "Goes back: …" (red-soft) naming the hand-offs this area touches (handover.md ids).
- Row 1: up to **4 phone screens 360 × 780** (radius 32, 1px #E6E3DD, overflow hidden, background #F7F5F2) — the default state of each page, gap 40. To their right a **score panel 360 wide** (see Scores).
- Row 2 (≈760px): the **states** — default, pressed, disabled, sending, success, error, offline, empty — as 8 cards in a 4×2 grid, each a cropped 360-wide piece of the screen showing just the part that changes, with its state name as a small caps label above. Every state must be drawn, not described.
- Under each phone: one line in mono 12 #5F6980 — taps for the job on this page ("1 tap · Ask on the row").

## File format (must follow, each fails silently)
- Skeleton:
```
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>…</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&amp;family=IBM+Plex+Mono:wght@500;600&amp;display=swap">
<style>body{margin:0} a{color:#16203C}a:hover{color:#C93A30}</style>
</helmet>
<div style="width: 2040px; height: 1720px; …"> … </div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":2040,"height":1720}}'>
class Component extends DCLogic { renderVals() { return { … }; } }
</script></body></html>
```
- Keep the `./support.js` line exactly. Close every element, quote every attribute. Inline `style="…"` for everything; `<helmet><style>` only for basics.
- `{{hole}}` is a dotted lookup into `renderVals()` only — never an expression. Repeats: `<sc-for list="{{rows}}" as="r" hint-placeholder-count="3">…{{r.name}}…</sc-for>`. Branches: `<sc-if value="{{x}}" hint-placeholder-val="{{ true }}">`. Per-item colours: precompute in renderVals.
- Copy is literal markup unless it is genuinely repeated data. No tweak props except `$preview`.
- Icons: inline stroke SVG, 24 viewBox, stroke-width 2, round caps/joins, `aria-hidden="true"`. No emoji. No `<iframe>`, no network except the font link.
- Real `<button>` for buttons (aria-label on icon-only), tap targets ≥ 44px. Text contrast ≥ 4.5:1 (#6B7480 only on white). No text under 11px.
- No fake phone status bar. No explanation paragraphs inside screens: show, don't tell.

## Scores (show them; revise until you meet them)
Score panel (360 wide, white card, radius 16): for each page in your area, 5 rows —
**Consistency with the Agent app · Taps to finish · Glanceability · Polish · In step with the other side** — each with three mono numbers out of 10 and a bar: *Sourcing today* (grey) · *Agent app* (navy, the baseline below) · *New* (red if below Agent, green if ≥). Then the average. Score honestly against the baseline; if any New is below the Agent number, change the design until it is not, then score again. Under it, a 2-line "Agent match" naming the Agent screen it mirrors. (An independent reviewer re-scores every page from the rendered board afterwards; your numbers are a first pass.)

Agent baselines (Consistency, Taps, Glance, Polish, In step):
- Today ↔ Agent Today: 9 9 8 9 8
- Pipeline / a request ↔ Agent Clients / a client: 9 8 8 8 8
- Reply and Decide sheets ↔ Agent Needs-you + order sheet: 9 9 8 8 8
- List sheet ↔ Agent basket + dock (send by slide): 9 9 8 9 8
- Capture ↔ Agent Find (search + add): 9 9 8 9 8
- Prices replies ↔ Agent Needs-you: 9 9 8 8 8
- Suppliers / a supplier ↔ Agent Clients / a client: 9 8 8 8 8

## When done
Reply with: the file(s) written, the final New scores per page, the tap count per job, and any change another app would need that is not already in handover.md. Under 200 words.

## Shared data — every board uses exactly these
Sample day: Saturday 17 October 2026, Mukasa Hardware, Kampala (`docs/canvas-cast.md`).

People (avatar = two letters on its tint, everywhere):
| Who | Role | Initials | Tint / ink |
|---|---|---|---|
| Moses Lubega | Sourcing (you) | ML | #16203C / #FFFFFF |
| Grace Akello | Sales | GA | #DCEAF8 / #1A5A8A |
| Brian Ouma | Sales | BO | #DDF1EE / #0E5E57 |
| Faith Nambi | Sales | FN | #F6E4F1 / #7A3268 |
| Denis Okello | Buyer | DO | #E8EBF0 / #3D4A5C |
| Ruth Nakato | Manager | RN | #E4E6FA / #3A3F9B |
| Peter Sserwadda | Agent | PS | #FDEEE1 / #7A4A02 |
| Aisha Namutebi | Agent | AN | #E4F4EA / #0F6B43 |
Suppliers are not people: supplier tiles use the neutral #F1EEE8 with #1C2233 initials: Namanve Sheets (NS), Nakawa Cement Depot (NC), Kiseka Steel (KS), Owino Plumbing (OP), Katwe Fabricators (KF), Ndeeba Timber Works (NT). The website is a globe icon on #F1EEE8.

Requests (the pipeline):
| Request | From (who asked) · for | Qty | Stage | Suppliers |
|---|---|---|---|---|
| Crane filler 20 L | Grace · #0550 Kato Construction | 4 tins | Looking | Owino Plumbing asked 09:10 → replied 09:40: 45,000 a tin, 4 tins in a carton · Katwe Fabricators asked 09:10, no reply |
| Butterfly hinge 4 in | Peter (agent) · Nansana Hardware | 20 pairs | Asked (nobody asked yet) | who sells like it: Kiseka Steel, Katwe Fabricators |
| Door closer medium | Aisha (agent) · Lubowa Builders | 2 pcs | Priced | Katwe Fabricators 85,000 · Kiseka Steel 92,000 → Decide: Per client (2 asked) |
| Valley flashing 3 m | Denis (Buyer) · #0556 Mukono Roofing · **Needs a supplier · client waits** | 15 pcs | Asked | Namanve Sheets sells like it |
| Solar floodlight 100 W | Faith · Ggaba Stores | 3 pcs | Listed Thu · Faith told | — |
| Tile spacers 3 mm | Brian · walk-in | 80 pcs | Listed Wed · Brian told | — |
| Tile cutter 600 mm | Moses (seen at a rival, 0 clients) | — | Found · Katwe Fabricators 210,000 | — |

Listed this week: 3 (Solar floodlight 100 W, Tile spacers 3 mm, and today's when listed: Door closer medium → 3 after the List slide; before it, the hero says 2 and the List success says 3).
Searches that found nothing (this week): "rawl plug 6" · 5 searches (Sales 3, agents 1, the website 1) → closest we sell **Wall plug 6 mm** (140 on the shelf) → **Same**. "pvc glue" · 3 searches (Grace 2, the website 1) → nothing close → **Ask for it**.
Clean-up: two items that may be one: "Cement Tororo 50kg" = "Cement 50 kg"? · flagged by Denis ("20 bags bought while 60 sat on the shelf"). Two suppliers that may be one: "Kiseka Steel" = "Kiseka Steels" · same phone 0772 318 400 · 14 prices vs 2. The Buyer's fix: Denis · Owino Plumbing's phone 0772 410 220 → 0701 410 220. Wrong aisle: "Wall plug 6 mm" in Furniture → Fixings (12 of 14 like it).
Prices a day: 6. Today: Namanve Sheets (Iron sheet G28 38,000 · Ridge cap 3 m 24,000) answered **All same** 09:15 → 2 of 6 done. Due: Nakawa Cement Depot (Cement 50 kg 34,000 · 41 days) · Kiseka Steel (Y12 rebar 12 m 42,000 · Y10 rebar 12 m 31,000) · Owino Plumbing (PVC pipe 4 in 45,000). Kiseka's reply: Some changed → Y12 rebar 12 m 42,000 → 43,500.
Ruth sets the markup of anything listed: she is pushed "New item to price" (handover.md). Sourcing's markup idea (optional chip, e.g. "my idea 25%") rides that push.

## Shared words (handover.md § Proposed agreed words; never vary)
- A request to Sourcing is an **Ask** on screen ("3 asks", "Asked of Moses"); never "hunt", "request", "chance", "stock ask".
- Its stages: **Asked** (nobody asked a supplier yet) · **Looking** · **Found** ("Found · Owino Plumbing") · **Priced** · **Listed** ("Listed · Thu"). Never "Requested", "On the shelf", "Shelf", "We sell it now" for an ask ("on the shelf" means stock only).
- Dropped: **Not found · {reason}** (the button on Sourcing is "Drop", by slide). A client-waits ask: **Client waits**. A line dropped at Checking: **Removed at Checking**.
- A supplier's answer on a reply row: **Found · 45,000 a tin** / **Not found** / **Price** (pill to type it). Times in mono, capitalised: "Asked · 09:10", "Found · 09:40".
- Telling: **Tell Kato** · **Told** (only for clients Sourcing captured itself; Sales/agents/the Buyer are pushed and tell their own client).
- Markup: **Ruth sets the markup** (Sourcing may add "my idea 25%"; never "Ruth prices it").
- A missed search: **Found nothing · 5×** ("rawl plug 6 · Found nothing · 5×"); pills **Same** / **Ask for it** (never "Hunt it"); in the row "Not ours".
- Prices: **Confirm today's prices** ("4 to confirm"), replies **All same** / **Some changed**, **Price up** / **Price down** for a moved figure.
- Clean-up: **Same item** / **Different**; **Merge** (slide); **Apply** (the Buyer's fix); **Move to Fixings** (aisle).
- Order numbers `#0550`. People by display name. Money in IBM Plex Mono, "UGX" small. Undo is 10 s. "Sending…", "Not sent yet · Kept on this phone", "Try again" (GLOSSARY Sending and loading).
- Pushes are shown as a bell + "Grace sees: Found" (never a raw push name like sourcing.found on a phone).

## Round 2: one day, the same on every board (fixes the independent review, round 1)
The reviewer scored the boards from the renders: today 4.2 · Agent 8.4 · New 7.6. Most defects were boards disagreeing. From now on every board shows exactly this day.

**The day, in order (every figure fixed):**
| Time | What happens | Hero: listed this week · prices |
|---|---|---|
| before 09:00 | Listed this week: Solar floodlight 100 W (Thu), Tile spacers 3 mm (Wed) | 2 · 0 of 6 |
| 09:10 | Moses asks Owino Plumbing and Katwe Fabricators for Crane filler 20 L (one message each; Owino's also carries its 1 price) | |
| 09:12 | Moses asks Kiseka Steel: **1 ask (Butterfly hinge 4 in) + 2 prices** (Y12 rebar 12 m 42,000 · 26 d, Y10 rebar 12 m 31,000 · 23 d) — always these words and ages | |
| 09:15 | Namanve Sheets: **All same** (Iron sheet G28 38,000, Ridge cap 3 m 24,000) | 2 · 2 of 6 |
| 09:30 | **Today 09:30** board moment | 2 · 2 of 6 |
| 09:40 | Owino replies: Crane filler 20 L 45,000 a tin, 4 tins in a carton; PVC pipe 4 in 45,000 · 21 d **same** | 2 · 3 of 6 |
| 10:05–10:06 | Kiseka replies **Some changed**: Y12 rebar 12 m 42,000 → **43,500** (Price up), Y10 31,000 same; saved 10:06 | 2 · 5 of 6 |
| 10:25 | Namanve Sheets prices Valley flashing 3 m 28,000 a piece → saved; price-list row written; **Denis is told: Found · Namanve Sheets · 28,000 a piece** (client waits, #0556) | |
| 10:40 | Nakawa Cement Depot: Cement 50 kg 34,000 · 41 d **same** → **6 of 6 · Done for today** | 2 · 6 of 6 |
| 11:42 | Door closer medium (Aisha, agent) → Per client → **List it** → Listed · 11:42 → Aisha told, Ruth told (new item to price) | 3 · 6 of 6 |
| 13:10 | **Today 13:10** board moment: Crane filler 20 L waits on Decide (Stock it / Per client); Tile cutter 600 mm waits (Found, 0 clients) | 3 · 6 of 6 |
| 14:20 | Crane filler 20 L → Stock it → List it → Listed · 14:20 → Grace told, Ruth told | 4 · 6 of 6 |
| 16:00 | Tile cutter 600 mm → Drop → **Not found · Nobody asked for it** (no asker to tell: 0 clients) | |
| 17:30 | **Today 17:30**: nothing waits on Moses; Katwe Fabricators still Asked · 09:10 (no reply); Butterfly hinge 4 in · Asked of Kiseka · 09:12 (no reply) | 4 · 6 of 6 |

Other fixed figures: the price list holds **132 prices** across the 6 suppliers; Kiseka Steel **14 prices**, Kiseka Steels 2 (same phone 0772 318 400); Wall plug 6 mm (140 on the shelf) is in **Furniture** until Moses moves it to Fixings (Clean board). The Door closer's rival: **110,000** (Kisenyi is not a name: say "a rival shop"). Only names from the table above and docs/canvas-cast.md.

**Rules (every board):**
1. **Bell = a real push.** A bell icon line "🔔 Grace · Listed" only where Main has that push row (P1–P9, or 0194's: sourcing.waits, sourcing.found, request.found, request.listed, request.dropped, markup.new, client.wants, cost.up). For what another app merely shows (no push), use an eye icon: "Peter's app · Looking". The line always says what they see AFTER this action, never before it.
2. **Told** is for clients only ("Told" on Tell Kato). Staff and agents are "told" by a push: write "🔔 Aisha · Listed", "🔔 Ruth · New item to price", never "Aisha and Ruth told".
3. **Red** on a screen: only the + FAB and red need badges (Agent rule). Client waits is the amber warn chip, not a red row. One primary navy button per screen.
4. **Taps** (flow.md): the **Ask** pill on a row opens WhatsApp with that supplier's one message directly (1 tap + the send = 2); tapping the row's body opens the sheet to read or edit the message. **Same item**, **Apply**, **Move to Fixings**, **Same**, **All same** act directly from the Today row with a 10 s Undo (1 tap); the sheet behind each row is detail only.
5. A **slide** only for irreversible moves: List it, Merge, Drop. Start an ask is a button.
6. **Capture, we already sell it**: Sourcing never sells; the move is **Send to Sales** (push `client.wants` → Grace: "Kato wants Wall plug 6 mm · 140 on the shelf").
7. End of every flow: one button **Back to Today**.
8. Words: **Different** (never "Not the same"); **Supplier prices** for Sourcing's list (Ruth decides selling prices and markups); the Buyer **buys**, Accounts **pays** (never "Denis pays").
9. Tiles: exactly the 4 tiles (Asked · Looking · Found · Priced) wherever On the move shows; the Pipeline page's filter chips are the same four plus "Listed this week" as a link.
10. Polish: no overlap, no avatar on the same tint as its ground, nothing clipped, nothing under 11px, contrast ≥ 4.5:1.

**Prices per supplier (sum 132):** Owino Plumbing 38 · Namanve Sheets 31 · Katwe Fabricators 22 · Ndeeba Timber Works 16 · Kiseka Steel 14 + Kiseka Steels 2 (16 after the 10:45 merge) · Nakawa Cement Depot 9. Clean-up runs 10:45–10:49 (merge 10:45, Cement same item 10:47, Owino's phone 10:48, Wall plug 6 mm to Fixings 10:49). Esther Auma (Accounts) pays suppliers.

**Stage meanings (one rule for every board):** **Asked** = the ask exists, no supplier asked yet · **Looking** = at least one supplier asked, no price in · **Found** = at least one price in, still waiting on a supplier asked · **Priced** = every supplier asked has answered (or Moses stops waiting): ready to decide · **Listed**. So at 13:10 Crane filler 20 L is Found (Katwe has not replied) and Tile cutter 600 mm is Priced (Katwe, the only one asked, replied 210,000).

## Round 3: one drawing per part (fixes the independent review, round 2)
Round 2 review: today 4.2 · Agent 8.3 · New 7.5. Figures now agree; what is left is the same part drawn differently on different boards, a few stage slips, and polish.

**The five asks, stage at each moment** (On the move tiles = Asked · Looking · Found · Priced):
| Ask | Who asked | 09:30 | 09:40–10:24 | 10:25 | 11:42 | 13:10 | 14:20 | 16:00 → 17:30 |
|---|---|---|---|---|---|---|---|---|
| Valley flashing 3 m (Client waits, #0556) | Denis · 09:05 | Asked (Ask Namanve on the row) | Looking (asked Namanve 09:50) | Found → handed to Denis, leaves On the move | — | — | — | — |
| Crane filler 20 L (#0550, Kato) | Grace | Looking (Owino, Katwe 09:10) | Found (Owino 45,000 a tin 09:40; Katwe no reply) | Found | Found | Found (Decide waits) | **Listed** (Stock it) | — |
| Butterfly hinge 4 in (Nansana Hardware) | Peter | Looking (Kiseka 09:12) | Looking | Looking | Looking | Looking | Looking | Looking |
| Door closer medium (Lubowa Builders, 2 pcs) | Aisha | Priced (Katwe 85,000, Kiseka 92,000, both Tue) | Priced | Priced | **Listed** (Per client) | — | — | — |
| Tile cutter 600 mm (seen at a rival shop Wed, 0 clients) | Moses | Priced (Katwe 210,000 Wed, the only one asked) | Priced | Priced | Priced | Priced | Priced | **Not found · Nobody asked for it** (16:00) |
| Tiles | | 1 · 2 · 0 · 2 = 5 | 0 · 2 · 1 · 2 = 5 (09:40 before Valley is asked: 1 · 1 · 1 · 2) | 0 · 1 · 1 · 2 = 4 | 0 · 1 · 1 · 1 = 3 | 0 · 1 · 1 · 1 = 3 | 0 · 1 · 0 · 1 = 2 | 0 · 1 · 0 · 0 = 1 |

A Client-waits ask ends at Found: the first price hands it to Denis ("Found · handed to Denis"), it never shows Priced.
**Searches that found nothing:** rawl plug 6 (Sales, 5×) → Same → Wall plug 6 mm at **09:35**; pvc glue (website, 3rd search **17:36**) → Ask for it at 17:40. Nothing else. Clean-up rows are all done by 10:49.

**One drawing per part.** The Today board (project/Today.dc.html) is the source: copy its markup exactly for the status bar, navy hero, On the move tiles, Needs-you row, pills, the inline **bell line** (push) and **eye line** (shows only), sheet frame, tab bar (its Today icon on every board), toast with Undo. Copy Decide p2 for **the List sheet** and Decide p3 for **the Listed screen** (with one **Back to Today** button); no other board draws its own. Push words are Main's words exactly: "Cost up · …", "Same item", "Not found · {reason}", "Listed · …", "Found · …".
**Words never on a phone:** codes (S21, D3, P2), designer notes ("✓ Tapped", "as on the Today row"), "Earn" (that is the agents' commission word; Sourcing shows Cost and a rival's price, never a margin; Ruth sets the markup), "Change on You ›". "Move to Fixings" in full on the pill. Nakawa's row move is **Ask** everywhere.
**Prices a day** is drawn once, on You (Suppliers p4), not on Prices.
**Polish:** nothing runs past a card or under the tab bar (leave 96px under the last row); avatars never covered by a badge; message bubbles keep all four corners round except the tail.

## Round 4 (fixes the independent review, round 3: today 4.0 · Agent 8.3 · New 8.0)
- **Kiseka Steel's asks:** 2 (Butterfly hinge 4 in, Door closer medium at 92,000) until Door closer is listed with Katwe at 11:42, then 1. So 09:11, 10:45 and 11:00 all say 2 asks.
- **One ask sheet:** Today p2 is the only ask sheet. Suppliers p2 is the supplier's own page (navy hero with the supplier, their asks, their prices); its Ask opens Today's sheet. An eye line always shows what the person sees after the action ("Peter's app · Looking").
- **One Needs-you row per item:** Door closer medium and Crane filler 20 L rows are Today's rows, identical wherever they appear (bars, Per client / Stock it). A "Needs you N" header always matches the rows shown, or shows the rest as "+ N more".
- **Hero:** one figure only. Today's prices is its own line under the hero ("Today's prices · 2 of 6 ›"), never a bar under a different figure.
- **Words:** "on the shelf" (never "in stock"); "Found nothing · 5×" in full; a supplier's reply on a row is "Replied · 10:05"; no "quiet · no sound" or "Undo 10 s" text on a phone (the toast's ring says it); role labels "Grace · Sales", "Peter · agent", "Ruth · Manager", "Denis · Buyer" (capital role except agent, as on Main).
- **No margin:** Sourcing shows cost and a rival's price side by side; never "under the rival · 25,000 less".
- **Polish:** status bar on every phone; ≥ 4.5:1 contrast for every label on navy; no empty circles in dimmed headers; inner cards fill their row.

## Round 5 (fixes the independent review, round 4: today 3.95 · Agent 8.48 · New 8.46)
Level on average; 22 pages still 1 point short somewhere, mostly polish and a few parts drawn two ways.
- **Ask dock:** everywhere "1 ask · 2 prices" with the white button **Ask on WhatsApp**, which opens WhatsApp with the message (no second sheet). Suppliers p2's dock is the same dock: 2 taps (the button, then send).
- **List sheet = Decide p2, Listed screen = Decide p3,** pixel for pixel: the cheapest supplier bar is green with a "Best" chip; the Listed hero is one figure "Listed this week N · +1 today" with no bar, then Today's prices line. Pipeline p3/p4 import these, never redraw.
- **Red badges** = how many asks in that tile wait on Moses: Asked (to ask), Found (a reply to save), Priced (to decide). 09:30: Asked 1, Priced 2. 09:40–09:49: Asked 1, Found 1, Priced 2. 10:05: Found 1, Priced 2. 10:25–11:41: Found 1, Priced 2. 13:10: Found 1, Priced 1. 17:30: none.
- **Eye and bell lines say what happens after the row's action:** Decide rows carry the bell of List it ("🔔 Grace · Listed", "🔔 Aisha · Listed"); an Ask row carries "Peter's app · Looking"/"Denis's app · Looking". They wrap inside the card with 14px padding.
- **"+ N more"** is always the pill under the last row (Today's more_link); the header shows only "Needs you N".
- **Navy pill on a Decide row:** always **Per client** (the default); Stock it is the outline pill.
- **Faces:** every face dot and list avatar is a two-letter avatar on its tint, never a hollow ring.
- **Lists in time order,** newest first (17:30 done: 16:00, 14:20, 11:42).
- **Words:** "Asked · 09:12" (never "since"); no gesture words on a phone ("Try again", not "Try again · slide"); no figures that are not in this brief (no "Same item · 80", no "98 fresh / 26 / 8": Supplier prices is just 132).

## Round 6 (fixes the independent review, round 5: today 3.89 · Agent 8.51 · New 8.58; 12 of 28 pages at or above the Agent on every measure)
- **Section heads:** one style on every phone, the Agent's bold 17px head with its count on the right ("Their asks 2", "On the move", "To ask 1", "After Save"). No caps labels on a phone.
- **Door closer medium at Kiseka:** "Priced · 92,000 · Tue" everywhere (not "Replied · Tue").
- **One drawing per row, states included:** a row's states (default, pressed, …) are Today's row; Suppliers' state row draws Kiseka exactly as Today's state row does.
- **End of a flow:** every end screen is Decide p3's navy hero with a check and one Back to Today (Listed, Found · handed to Denis, Done for today). Every open sheet keeps its ×.
- **Save:** always the white button in the navy dock.
- **Eye lines:** always inside the row's card, with only the app and the state ("Grace's app · Asked"), never the item name.
- **Badge rule, reworded:** a red badge counts the asks in that tile that have a row in Needs you (to ask, a reply to save, or a decision). So 13:10 Found 1 = Crane filler's Decide row.
- **The app cannot see WhatsApp (corrects an earlier round-6 line).** It never shows "Replied" or a supplier's new figure until Moses enters it. A supplier asked for prices stays "Asked · 09:12" and shows the prices being confirmed ("Y12 42,000 · Y10 31,000"), with **All same** (navy, 10 s Undo) and **Some changed** (outline); Some changed opens the sheet where Moses types the new figure (flow.md: Some changed → the row → type → Save = 3 + typed). A new-ask item asked of a supplier stays "Asked · 09:10" with the **Price** pill until Moses saves the price. Only a supplier on the supplier app (0132) can show its own answer ("Kiseka Steel sent a price").
- **Listed this week at 14:20 is 4, +2 today** (Door closer 11:42, Crane filler 14:20).
- **Kiseka Steels before the merge** is its own row "Kiseka Steels · 2 prices · Same phone as Kiseka Steel".
- **Agreed extra words:** "No reply", "Waiting on others", "1 new ask" (an ask in this message) — added to Main.
- **Colours:** second-best price bar is the same beige-grey (#D9D2C5) on rows and on the List sheet; charts use only tokens (navy, beige-grey, amber).
- **17:30 done list** (newest first): Tile cutter 16:00 · Crane filler 14:20 · Door closer 11:42 · Valley flashing 10:25 (Found · handed to Denis).
- **No figure outside this brief:** no "100 a box".
- **09:40 before Save:** Owino's reply is on WhatsApp but not yet in the app, so Crane filler is still **Looking** with a Price row in Needs you: tiles 1 · 2 · 0 · 2, badges Asked 1, Looking 1, Priced 2. After Save (09:40) it is Found: 1 · 1 · 1 · 2.

## Round 7 (fixes the independent review, round 6: today 3.89 · Agent 8.49 · New 8.54; 12 of 28 pages at or above the Agent on every measure, 16 short by one point, mostly polish)
- **A supplier asked and not yet answered in the app** sits under **Waiting on others**, never in Needs you, on every board and at every time, with its pills on the row so Moses can enter the WhatsApp answer whenever it comes: prices → All same (navy) / Some changed (outline); a new ask → Price (navy). Status line "Asked · 09:12" (no "No reply" when pills are there; "No reply" only on a row with no pills, e.g. Katwe for Crane filler after Owino's price is in). So: Looking has no badge; 09:40 badges are Asked 1, Priced 2 (before Save) and Asked 1, Found 1, Priced 2 (after Save, Found = the Decide row).
- **Agents' apps show only Looking → Listed** (Main): "Aisha's app · Looking" for Door closer until 11:42, never "Priced".
- **One supplier-asks row** (Today's ask sheet row): icon tile, item, quantity on the right, From chip, eye line; used on Today p2, Suppliers p2 and p3 identically.
- **List sheet photo:** "Photo · 1" (Moses's own picture), no supplier named.
- **"Best" chip** only when two or more suppliers have a price.
- **Listed screen identical on Decide p3 and Pipeline p4:** no "X tells the client" row (Sales and agents tell their clients, Main), overline with "›", the week list with two-letter avatars.
- **End screens are short:** one fact stated once (Decide p4: "Found · handed to Denis · Namanve Sheets · 28,000 a piece", the Denis bell, Back to Today).
- **Page heads, two kinds only:** a pushed page (a supplier, You, an On-the-move filter) is the navy hero with a back arrow; anything opened on top (an ask, a price, New supplier, List, Capture) is a sheet over the dimmed page.
- **Words:** no "Picked" (a selected row shows a navy check), "Join" → "Ask for it", "Merges in" → "Merge into Kiseka Steel", "joined it" → "Merged · 10:45", "No reply" capitalised, no state-less eye lines ("Denis's app · New price" goes), no notes like "no one to tell · no push".
- **One red thing:** a slide's sending state keeps the navy track with a spinner (only the knob is red); errors are amber.
- **Rows identical everywhere:** Wall plug 6 mm is Today's row (no extra "12 of 14" line, or add it to Today's too).
- **No dead bands:** sheets hug their content from the bottom; end screens end with their button right after the content (no gap over 48px).
- **Two sections on Today:** **Needs you** (Client waits first, then asks to send, then decisions) and, under it, **Clean-up** (merge, same item, the Buyer's fix, aisle) with its own count. The Clean board shows Today scrolled to Clean-up; its header counts clean-up rows only, and Needs you above it is folded to one line "Needs you 3 ›".

## Round 8 — final revision (fixes the independent review, round 7: today 4.34 · Agent 8.30 · New 8.50; 9 pages at or above on every measure; averages flat for four rounds at 8.5)
- **Needs you counts only Needs-you rows, in this order:** Client waits → asks to send → searches that found nothing → decisions. 09:30: Valley flashing (Ask), Nakawa (Ask), rawl plug 6 (Same), Door closer, Tile cutter = **Needs you 5**; **Clean-up 4** (merge, same item, the Buyer's fix, aisle). 10:05: Nakawa, Crane filler, Door closer, Tile cutter = **Needs you 4**, Clean-up 4. 10:45–10:49: Needs you 3 (Crane filler, Door closer, Tile cutter), Clean-up 4 → 1. A search that found nothing is never clean-up.
- **One waiting row layout:** name · "Asked · 09:12" · one line per thing asked ("Butterfly hinge 4 in · new ask", "Y12 42,000 · Y10 31,000") · pills. Kiseka always names Butterfly hinge 4 in.
- **On-the-move filter pages list the asks** (one row per ask, with its suppliers' waiting rows under it): Pipeline p1 Looking = Crane filler 20 L (Owino, Katwe) and Butterfly hinge 4 in (Kiseka).
- **End screens, one drawing, one height (360px hero):** check, title, one fact; no repeated count, no Today's prices line, no caps overline; then the pushed rows and Back to Today.
- **Tile cutter row everywhere:** "Katwe Fabricators 210,000 · 0 clients · seen at a rival shop · Wed" with Drop.
- **From is always the chip** with its avatar (never mono "from Denis · Buyer").
- **Clean pages** are Today scrolled: Today's own scrolled top (navy band with the status bar), not a floating pill.
- **Disabled labels ≥ 4.5:1** (#5F6980 on the light ground); chart marks use navy, amber and the darker beige #8C8474.
- **In a price sheet, each due price is Same or New price** (agreed word "New price"; "Price up" when it went up).
- **Supplier marks are rounded-square tiles** everywhere, the List sheet's Cost rows included.
- **No dead band anywhere,** You included (content fills the page or the page ends at its last row).
- **Capture p2 (Wednesday)** has no Today's prices line.
