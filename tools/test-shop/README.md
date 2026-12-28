# The test shop

A Supabase stand-in on this machine, so a new app is driven on real books
that are not the shop's (Supabase branching needs the Pro plan). Same
migrations, same functions, same row-level security as the live database.

| Piece | Where |
|---|---|
| Postgres 16, database `shop` | `host=/var/tmp/owshop port=5498 user=postgres` |
| PostgREST 12.2.3 | `:3000` (binary in `/var/tmp/owshop/bin`, log `/var/tmp/owshop/postgrest.log`) |
| Front door (`serve.cjs`) | `:54321`: `/rest/v1` → PostgREST, `/auth/v1/token` signs in any seeded email with password `test` |

## Start

```sh
bash tools/test-shop/setup.sh          # the database from nothing + seed; starts PostgREST and serve.cjs if not running
node tools/test-shop/open.cjs /tmp/today.png      # the Manager app, signed in as Ruth, a screenshot
node tools/test-shop/open.cjs --email grace@mukasa.test --app sales --show --keep
```

`setup.sh` drops and remakes the database every run (about 10 s):
`test/fixtures/supabase-shim.sql`, `prep.sql` (auth.uid() reads PostgREST's
`request.jwt.claims`), every file in `supabase/migrations`, then
`docs/audit/manager/0184b-credit-ask.sql`, `prep.sql` again for the grants
and the `authenticator` login, then `seed.sql`. `NO_SEED=1` leaves the shop empty.
PostgREST is downloaded once from GitHub if it is not running.

The Manager app's twenty-one decisions, the Undo, the race, no signal, the
askers' apps and the five kept jobs, each checked by SQL with every table
diffed: `node test/manager-testshop.test.js` (about 8 minutes; it runs
`setup.sh` first, and skips when the shop is not up).

`open.cjs` serves the repo root on localhost (so `src/core/env.ts` picks
staging), routes every staging request to the front door, serves supabase-js
from a local copy, and signs in on the app's own screen. As a module it
returns `{ page, errors, close }`; `errors` holds every read or write that
came back 400 or more. `context.setOffline(true)` also aborts its routed
requests (as no signal would), and `{ browser }` opens a second phone on the
same browser; `--app store` and `--app buyer` open the switched pages at the root.

## Who to sign in as (password `test`)

| Role | Email |
|---|---|
| Manager | `ruth@mukasa.test` |
| Owner | `joseph@mukasa.test` |
| Accounts | `esther@mukasa.test` |
| Sourcing | `moses@mukasa.test` |
| Buyer | `denis@mukasa.test` |
| Store | `musa@mukasa.test`, `joy@mukasa.test` |
| Sales | `grace@mukasa.test`, `brian@mukasa.test`, `faith@mukasa.test` |

## What the seed holds

Mukasa Hardware with the cast of `docs/canvas-cast.md`: 10 logins, 11 staff
rows (drivers Ssali and Hassan), agents Peter and Aisha, the six customers
and six suppliers, 11 items with prices, the shelf with its lots, 25% markup,
2% credit charge, the 21-day hold.

- **History** (`seed-history.sql`): six orders taken, packed, delivered and
  billed through the apps' functions, then moved back 2–33 days. Kato owes
  1,269,500 (12 d), Kyaligonza 1,738,000 (9 d), Nansana 1,670,250 (33 d,
  held); payments today 1.2M; Kato's promise; December goals for Grace,
  Brian and Faith.
- **This morning** (`seed-asks.sql`): 20 decisions waiting for Ruth: counter
  price, price under / coming / up, credit (limit, age, no limit), on credit?
  from the yard, a 0 with no reason, a short pack, a bill under 1,000, an
  agent asking for fewer, a cancel, a carton, a trip count that differs (with
  Denis's note), extra goods, a loss report, a stock count, a return, a void.
  Also twins for Kato (Orders), the Buyer's restock list, a payment fix ask,
  a credit-limit ask (0184b) and a fresh start's old balance for Mukono.

Direct writes (no function makes them) are named where they are made:
first-day rows in `seed.sql`, the dates moved back, Peter's agent ask, the
fresh start.
