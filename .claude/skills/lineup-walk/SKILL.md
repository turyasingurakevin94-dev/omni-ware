---
name: lineup-walk
description: Walk one scenario of the line-up ledger (docs/audit/cross-app/LINEUP.md) through the role apps at 360px, record findings, fix, and re-walk. Use when Kevin says "line up", "walk the next scenario", "go on with the ledger", or after his sign-ins or a merge unblock a walk.
---

# Walk one scenario of the line-up

The ledger is the memory: read `docs/audit/cross-app/LINEUP.md` first (Session log, last lines), then take the
worst row that is not "clean".

## 1. Set the roles side by side (real Chrome, live site)

A side-panel window cannot be 360px wide. Open any page of the live site, then replace its body with four
frames, each 360 × 800, one role app each (`/sales.html`, `/buyer.html`, `/store.html`, `/manager.html`, …).
Every app keeps its own sign-in, as on four phones. Swap a frame's `src` to bring in another role.

- Check each app's You page first: **all roles must be in the same shop**.
- The frames share one browser history: after working in another frame, load a frame again before using
  its Back, or it pops the other app's screen.
- An app picks up another role's change by itself in about a minute; wait before calling a hand-off lost.

## 2. Walk like a junior

Tap and type only. At every screen the four questions (where am I, what next, did it work, did I need to
know something not on screen). Count taps per role. After each hand-off check three things: the other
app shows it, `push_outbox` has the push (kind and who to), and the figures agree with `saved_quotes`.

## 3. Never

- Use, change or copy a real client's name, phone or place. Walk customers are made-up names **without**
  "TEST" (a TEST customer is hidden from every Sales list and figure, 0167).
- Tap a step that sends a message to a real client **or a real supplier**. Stop one screen before.
- Repair a record. A wrong figure is a bug to fix in code.
- Commit a picture that shows a client's details.

## 4. Fix, then prove it

Order of preference: delete the step, merge it into a screen that exists, make it automatic, reword, and
only then redesign (a reshaped screen is drawn with /design first). One rule, one place (`src/core`, `src/ui`).
After a change in `src/`: `npm run build:<app>` for every app whose `--check` now differs, then that app's
tests and its end-to-end flows.

Add the finding's re-walk to `test/e2e/lineup-rewalk.cjs` (one flow a finding, by taps, on `<app>.html?demo`
at 360 × 800). `LINEUP_SHOTS=docs/audit/cross-app/lineup/rewalk node test/e2e/lineup-rewalk.cjs` keeps the
pictures. This proves the branch build; the live re-walk in Chrome still follows the deploy.

## 5. Write it down, small commit

In the ledger: the scenario's row (taps, status, edge runs), one row per finding (what the junior hit, the
fix, re-walked or not), "Decided without Kevin" for every open choice, "For Kevin to decide" only for a job
with no role, a money rule with two answers, or real client details. Then the Session log line. Commit.

## After a close or a back, look before the next tap

Four apps in one tab share one browser history: ✕ or back in one frame can go to a neighbour and leave the page open. Take a screenshot after it; never batch a tap behind it. On 1 Jan 2027 a tap meant for the bar answered a decision on another session's order (#0728) this way.
