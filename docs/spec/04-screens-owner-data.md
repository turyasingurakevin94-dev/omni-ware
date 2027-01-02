# 04 · Screens — Owner: the data contract

What this covers: every read, write and rule the new Owner app (`src/apps/owner`, `src/core/owner`, built to `next/owner.html`) uses, on the same database as the old `owner.html`.
Date: 2026-12-29
Status: §1 and §2 are fixed: migration 0203 and the app are both built to them. Change a name here first, then in both.

Read with: [`02-money.md`](02-money.md), [`04-screens-accounts-data.md`](04-screens-accounts-data.md), [`06-offline-sync-push.md`](06-offline-sync-push.md), `docs/decision-rights.md` (sections 1, 2 and 4), `docs/audit/owner/flow.md` (why), `handover.md` (the words, who hears, §4 the list for 0203, §6 Kevin's answers), `evidence/log.md` (every log line written today, with file and line), `docs/canvas/owner-agent/` (the design).

The owner watches. **No screen, push or count in this app is something the shop waits for.**

## 1. The log, as the owner reads it (0203)

`owner_log_days(p_shop_id uuid, p_from date, p_to date) returns jsonb`: owner and admin only; at most 31 days a call; days are the shop's (`ow_shop_tz()`). Returns `{"days": [Day], "acts": [Act]}`, newest act first.

- **Day** = `{day, decided, standsOut}`, one for every day asked for, 0 where nothing was decided.
- **Act**: one thing somebody did, however many lines it wrote.

| Field | Is |
|---|---|
| `id` | the log line that leads the act (the one stepping in answers) |
| `at`, `day` | when |
| `who` | `{id, name, role}`; `role` 'auto' for the shop's own runs (shown as "By itself") |
| `task` | the task it was decided under |
| `kind` | the number of the decision kind in `handover.md` §1, 1–37 (0 for one the map does not know, such as a bill sent: listed, not counted) |
| `word` | the agreed word (Markup, Voided, On credit …), worked out in the database so the push and the screen say the same |
| `title` | the thing or person, never a code: "Cement 50 kg", "Kato Construction" |
| `ref` | `{table, id, order, orderNo, customer, product, supplier, day}`, those that are known |
| `before`, `after` | as the log holds them |
| `was`, `now` | the same, short, as shown: "25%", "Cash only", "3,000,000"; null when there is none |
| `amount` | the money of it, positive, or null |
| `note` | why, when a reason was given |
| `why` | null when routine; else `{code, words}` (table below) |
| `score` | 0–100, only to put the acts in order; never shown |
| `step` | 'set' when it can be put back now, else 'call' |
| `instead` | for 'call': the honest reason or other way, a few words |
| `heard` | who hears it if stepped in on: `[{id, name}]` |
| `answered` | null, or `{id, at, by, now}`: the owner already stepped in |
| `answers` | null, or the id of the act this one answers |
| `lines` | the other lines of the act: `[{id, what, amount}]` |

Lines the owner or an admin wrote as governance (hiring, tasks, settings) are not acts. A step-in shows inside the act it answers (`answered`), not as a decision of its own. A counter sale (kind 36) and a promise (37) are listed and not counted in `decided`.

**What stands out** is worked out when read, never stored, in one function `ow_act_why(...)` that the evening summary uses too:

| `code` | When | `words` |
|---|---|---|
| `under_cost` | a price under cost, or an item given away | Under cost |
| `policy` | markup, shop's markup, hold days, stage limits, prices a day | New orders use 20% · Every price moves · Hold after 30 days · 8 prices a day |
| `first_credit` | the first limit of a customer who paid cash | First credit |
| `late_limit` | a limit raised while a bill is past the hold | Already late |
| `money_back` | a void or cancel with money paid | 200,000 refunded · 200,000 to refund · 200,000 kept as a deposit |
| `largest` | the largest of its kind in 30 days, and at least two others to compare with | Largest this month |
| `half_markup` | a price approved under half the shop's markup | Under half the markup |
| `count` | a day closed short or over, for any one account | 5,000 short · 3,000 over |
| `reopened` | a closed day opened again | Opened again |
| `after_close` | money corrected on a day already closed, or closed and then opened to correct it | After the close |
| `rare` | a merge, a loan, an asset | Merged · Loan · Asset |
| `cost_up` | a cost up by a fifth or more | Cost up 22% |

An act that was put back no longer stands out.

## 2. The writes (0203)

`security definer`; owner and admin only (`is_shop_admin`), except `delete_for_good`, which is the owner alone (`is_shop_owner`). Last argument `p_key text default null`: the same key again returns the first answer with `"again": true` and does nothing. Returns `jsonb`. A refusal is a plain English sentence.

| App's name | Function | Arguments | Does | Hears (`owner.changed`) |
|---|---|---|---|---|
| `stepIn` | `owner_step_in` | `p_log_id uuid`, `p_value jsonb default null`, `p_key` | puts the act's before back, or sets `p_value`, through the role's own function: `set_product_markup`, `set_shop_preset`, `set_person_goal`, `hold_restock_buy`, `set_prices_per_day`, and for a limit the new `ow_set_limit` below. Refuses if the value has been changed since, by anybody, the owner included (0204; "Ruth has changed it since: now 22%"), or the act was already answered | who decided it; also the salesperson (limit, goal) or the Buyer (restock) |
| (inside) | `ow_set_limit` | shop, customer, `{limit, terms}` | writes the limit and terms, logs it whoever does it, calls `tell_customer_change` | |
| `setTask` | `owner_set_task` | `p_shop_id`, `p_role`, `p_task`, `p_on`, `p_key` | as 0127 | everyone in that role |
| `setNumber` | `owner_set_preset` | as 0127, then `p_key_once` | `priceReview`, `digestHour`, receipt lines, `categories` | prices a day: Sourcing, if it holds `price.confirm` (not the Buyer) |
| `setMarkup`, `setHold` | `set_shop_preset` | as 0122 | when the owner calls it, pushes; the same value again pushes and logs nothing | `markup.set` / `credit.set` holders |
| `setGoal` | `owner_set_goal` | `p_shop_id`, `p_month date`, `p_amount numeric`, `p_key` | the shop's goal for that month (`manager_notes`, as the old app writes it), logged | `goal.set` holders |
| `setPayments` | (the table, by policy 0022) | `on` | `shop_payment_providers.enabled` of the shop's live keys (`environment` `production`); off turns every one off. The app never reads the keys. No keys: "Add the keys on the desk". No live ones: "Test keys only", and it stays off. One `setup.set` line in `decision_log` a provider moved | nobody; the agents see it |
| `savePerson` | `owner_save_person` | `p_shop_id`, `p_person jsonb` {id?, name, phone, role, pay, off}, `p_key` | hires (no id) or changes one person; one log line a change | pay: `payroll.run` holders. Role or day off: that person and the Manager. Hired: Accounts and the Manager see it, no push |
| `savePerson`, for `user:<login>` | `owner_save_login` (0204) | as `owner_save_person` | somebody with a login and no staff record: makes the record (their own name, else their job's word; the job their login has), then the same change. Never an owner or admin | as above |
| `setMyName` | `set_my_name` (0164) | `p_shop`, `p_name` | the owner's own name, from You. A login handle is refused on the phone | nobody |
| `deleteCheck` | `delete_check` | `p_shop_id`, `p_kind` ('customer', 'supplier', 'product'), `p_id` | reads only: `{name, ok, why, owes, goes: [], stays: [], checks: [{words, sub, ok}], sees: [{id, name}]}`. `checks`: each thing looked at (`None on the shelf` / `None on its way`, `Still owes` / the sum, `2 open orders` / their numbers); `sub` may be null. `sees`: who will no longer find it on their list (customer: Sales, Accounts, the Manager; supplier: the Buyer, Sourcing, Accounts; item: Sales, Sourcing). `owes` is the sum either way, `why` says whose | nobody |
| `deleteForGood` | `delete_for_good` | `p_shop_id`, `p_kind`, `p_id`, `p_name text`, `p_key` | the same checks again, `p_name` must equal the full name, one row deleted, logged (`delete.good`, governance) | nobody; it is not on the list any more |

`p_value` is the value as the role's own function takes it (`{wholesaleMarkupType, …}`, `{limit, terms}`, `{aim}`, `{perDay}`, `"held"` / `"planned"`) or a bare number, read as the figure on the screen: percent, limit, days, goal, prices.

Refused by `delete_for_good`:
- money: a customer or supplier who owes or is owed, or a commission in the books;
- goods: an item on the shelf (the count or the lots, any kind of it) or on its way, a supplier's goods with us, a restock or a trip to them;
- an open order that names it;
- open work: an ask not answered (a customer's limit, payment, cancel or invoice; the Buyer's to a supplier; an agent's, the yard's or the website's about an item), an open follow-up, a supplier's answer or price nobody has taken, an agents' bonus that runs, an item Sourcing is finding, a shelf count or a damage report not decided.

Each is an entry in `checks` with `ok: false`, only when there is one (`1 ask waits` / `For the Manager or Accounts`); the first gives `why`. `goes` names everything deleted with it (promises, old follow-ups, prices, the old prices kept for the agents, a supplier's sign-in with the prices and answers they sent, agents' lists and pins, empty shelf lines, other names, prices at other shops, links to other items, ended bonuses, sign-ins). `stays` is history: past orders keep the name they were written with, so do bills, the stock book, statements and answered asks.

An order is never refused or slowed for this: it carries its own names, so one that arrives after the delete (a phone that was offline, a backup put back) is kept, as past orders are. A delete waits under a second for a payment being booked, then answers `55P03`, "Someone is using it this moment. Try again."

A step-in holds what it changes before it judges "changed since", and compares the figure that stands with the act's own: a change nobody logged reads "Somebody has changed it since".

**Signing in:** `invite-worker` (edge function) answers `{link}`, a one-time link, when the owner (not an admin) asks (`link: true`); the phone opens WhatsApp with it.
- On an Android phone the page's button is `Open the <role> app` (2 Jan 2027, LINEUP SL-2): it opens that app signed in (`src/native/link.ts`), or downloads it when the phone has none; then the person taps the link again. Alerts come only in the app. `Sign in here instead` is the way below.
- Anywhere else it opens `staff-link.html` on the site: one button, `Sign in`. A preview, WhatsApp's or any other, spends nothing. The token is behind the `#`, so it is in no server's log; the tap gives it to the auth server by POST, then the page goes on to that role's app.
- One use, and it expires. A used or old one says `This link was used, or is too old. Ask for a new one.`
- Only for a login the shop's link made (its address is one of ours). Someone invited by email gets none, whether they came in or not: `They sign in with their own address and password` (409).
- None for a login that is also in another shop, on its team or its staff list, nor for an owner's or admin's, in any shop: `No link is made for this login` (403).
- Someone hired this way has no address to sign in with, so a new link is their way back in.
- Until both are live (the page first, then the function), "Send link" says it needs the update.

**Choose a password (30 Dec 2026, Kevin; canvas "Choose a password (phone apps)").** Someone invited by email signs in with their address and a password, but the email link opened the app with no password ever chosen, so signing out locked them out (found on the Telagon shop). Every phone app with an email sign-in (Sales, Buyer, Store, Manager, Accounts, Sourcing, Owner) now asks once, over the app, before anything else:
- When: the app was opened by an email link (`type=invite` or `type=recovery` after the `#`), and again on the next open if it was closed before saving. Never for a login the shop's link made (its address is one of ours: no address to sign in with), and never for a different person on the same phone.
- The screen is the sign-in gate's (navy head with the shop and the role, `Welcome, {name}`, one card, one button): one field shown as typed with an eye to hide it, six dots that fill, `6 or more` · `{n} more` · `Good`, `Save password` · `Saving` · `Saved`, `No signal · try when you have signal`, `Not saved · try again`, and under it `You sign in with it next time`. No skip.
- One rule, one place: `src/core/first-password.ts` (when it is due), `src/ui/FirstPassword.tsx` (the screen), mounted by each app's `main.tsx`. `test/first-password.test.js` holds it.

## 3. The push `owner.changed` (0203)

One kind, never to an owner. Title `{Owner} put it back` · `{Owner} changed it` · `{Owner} changed your jobs`; body in the words of `handover.md` §1 and §2: `Markup · Cement 50 kg · 25% again`, `Limit · Nansana Hardware · cash only again`, `Void · off for you`, `Pay · Joy · 650,000 a month`. The phone holds a step-in for 10 seconds (Undo) and only then sends it, so an undone one tells nobody.

Before the tap the app shows the same words and the same people (`tells`, `src/core/owner/words.ts`): only people with a login are named, because nobody else gets a push. A job is called what `ow_task_word` calls it. `test/owner-app-db.test.js` holds the two together.

A person may read a log line that answers one of their own (`steps_in`), so their app can show it.

A login handle ("grace2", an address) is never a name, in a push or in the log (0204 `ow_is_handle`, the rule of `looksHandle`): the owner without a name is "The owner".

**The evening summary** (`ow_owner_digest`, `owner.digest`): one push a day, at the owner's hour. Title `Closed · 5,000 short · Orders moving` (or `Not closed`, `1 order stuck`); body `7 stand out` then the first of them, `Markup · Cement 50 kg · 25% → 20%`. Nothing stands out and all is well: `All as usual` / `24 decided`. Nothing decided and nothing sold: no push. It counts acts.

## 4. The log, complete (0203)

- `decision_log.act_id uuid`: every line one act writes carries the same one. Older lines group by same shop, person, moment and order.
- Logged from 0203 on: N1 to N7, N10 and N11 of `evidence/log.md` §2.
- Filled in: T1, T2, T3, T4, T6, T8, T9, T10, T13, T14, T15. Where the phone writes the line (T3, T4, T6, T8 by Sourcing), the role's app changes in its own session; the database accepts both.
- Nothing already in the log is rewritten.

## 5. What is read

| Read | How | For |
|---|---|---|
| the log | `owner_log_days`, 7 days, then older weeks as asked | Decided, Worth a look, the Log |
| the money | Accounts' own books: `src/core/accounts/supabase/read.ts` | in hand, the close, owed, to pay |
| the orders | the shared `Order` and the stage limits | moving or stuck |
| `staff`, `shop_members`, `role_tasks`, `shop_task_off` | all | Team & rules |
| `app_settings.presets`, `manager_notes` (goals), `shop_payment_providers` | one shop | numbers, goal, set-up |

Read again every 90 s on screen, after every write, and when signal is back. The last books stay on screen with `As of 18:40`. Let in: owner and admin.

## 6. The rules, one place each

The Owner app works nothing out that another app already does:

| Rule | Lives in |
|---|---|
| in hand, a day's money, the close | `src/core/accounts/hand.ts`, `count.ts`, `needs.ts` |
| who owes, what is late · what is to pay | `src/core/accounts/owed.ts` · `pay.ts` |
| a stage, its limit, late or not | the Manager's (`src/core/manager/`); moved to `src/core/` if it must be shared, never copied |
| what was sold this month, the pace | the Manager's team rules, the same way |
| what stands out, the words | the database, §1 |

New, in `src/core/owner/`:
- **Money** says, in this order: `Not closed` (the last working day is not closed by 08:00) · `5,000 short` / `3,000 over` (the last close, any one account) · `All right`.
- **Orders** says `1 stuck` when an order is past its stage limit, else `Moving`; with how many are open.
- **Time in a stage** is hours to a day, then `1 day 16 h`, and from three days whole days. **Call** with no phone saved is `Add number`: that person's page, open at the phone.
- **Decided** says `7 stand out`, else `All as usual`. Under it `of 86`, or `4 from Thu` when some are an earlier day's. It counts today, and what stands out from after the last working day's evening summary: no summary told of it. Its tap opens that day when today has nothing to look at.
- **A number** opens on its usual values, None for the shop's markup, and Another value: 1 to 200 prices, 1 to 200%, 1 to 365 days. The hour is only picked.
- **Pace** = the goal × days gone ÷ days in the month, counting today.
- **Worth a look on Today**: an unclosed day and stuck orders first, then acts by `score`; three at most.
- **Only you can now**: a task no other role in the shop still holds, by `role_tasks`, `shop_task_off` and who is in the team.

## 7. Offline and mistakes

A step-in, a switch and a number: one tap, Undo for 10 seconds, then sent; with no signal kept on this phone ("Not sent yet") and sent once with its key. Hiring, the goal and set-up: kept the same way. **Delete for good is never kept**: with no signal the slide says "Needs signal". A refusal puts the old value back on the screen and shows the sentence with Try again.

## 8. Before 0203 is live

The old functions do what they can (`owner_step_in` for a markup, the shop's markup, hold and stage limits; `owner_set_task`; `owner_set_preset`), and the log is read straight from `decision_log` and grouped as in §4. What needs 0203 is refused with "This comes with the next update (0203)". The old functions push nothing, so the app says nobody is told. Nothing in the app writes a money row.

## 9. Not in this app

Restore and Clear all data run on the desk (Kevin, 29 Dec 2026). Units, places and money words are dropped: no role app reads them. Analytics, reports and the AI manager stay in the console.
