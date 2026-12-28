# Omni-Ware Manager — the phone app

The manager's desk for Android. It is the new Manager app — `manager.html` at the repo root,
built from `src/apps/manager` by `npm run build:manager` (switched 2026-12-28, `docs/rebuild.md`;
the old page is `old/manager.html` until 2027-01-27) — inside a native shell built with
Capacitor 8, the same shell the buyer app uses (`apps/buyer`), with its own app id:
`com.omniware.manager`.

## Build

```sh
npm run build:manager  # at the repo root: manager.html and manager-demo.js from src/
cd apps/manager
npm ci
npm run build          # www/ from ../../manager.html (never edit www/ by hand)
npx cap sync android
cd android && ./gradlew assembleDebug
```

`npm run build` refuses a `manager.html` that is not the page built from `src/` (first line
`GENERATED from src/`), or that has no build id (`owManagerBuild`) or no native layer
(`data-ow-native`). It also ships `manager-demo.js`, so `www/index.html?demo` can be checked
without a login.

Every push to `main` that touches `manager.html`, `manager-demo.js`, `src/` or `apps/manager/`
is built by `.github/workflows/build-manager-app.yml`, which hands back an installable debug
APK under the run's **Artifacts**. It can also be run by hand from the
Actions tab ("Build manager app (Android)" → Run workflow).

## Updates without a store release

The page's native layer is the shared `src/native/` (wired by `src/apps/manager/shell/native.ts`):
the installed app checks the live `https://omni-ware.vercel.app/manager.html` now and then, keeps
a newer copy on the phone (key `ow-manager-bundle`) and switches to it the next time the app goes
to the background — never in the middle of a decision. A copy that is not a built page is never
taken, so an installed new app never turns back into the old one. A new APK is only needed when
something under `android/` changes (the push answer buttons, `DecideMessagingService`, are there).

## Pushes

Signed in, the phone is signed up for the Manager's pushes. A tapped push opens the decision it
is about (`src/apps/manager/shell/pushes.ts`); one already answered says "Someone else just did
this". A push that carries a safe answer shows it as a button (0184, `test/manager-native-actions.test.js`).

## Who can sign in

A login whose shop membership has the role `manager` (see
`supabase/migrations/0116_manager_role.sql` for how to give somebody that role). Only the
Manager: the owner keeps the Owner app and the decision log, never a queue (Kevin, 24 Dec 2026).
