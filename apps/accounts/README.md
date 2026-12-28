# Omni-Ware Accounts — the phone app

The Accounts desk for Android. It is the new Accounts app — `accounts.html` at the repo root,
built from `src/apps/accounts` by `npm run build:accounts` (switched 2026-12-28, `docs/rebuild.md`;
the old page is `old/accounts.html` until 2027-01-27) — inside a native shell built with
Capacitor 8, the same shell the Manager and buyer apps use, with its own app id:
`com.omniware.accounts`.

## Build

```sh
npm run build:accounts # at the repo root: accounts.html and accounts-demo.js from src/
cd apps/accounts
npm ci
npm run build          # www/ from ../../accounts.html (never edit www/ by hand)
npx cap sync android
cd android && ./gradlew assembleDebug
```

`npm run build` refuses a `accounts.html` that is not the page built from `src/`, or that has no
build id (`owAccountsBuild`) or no native layer (`data-ow-native`).

Every push to `main` that touches `accounts.html`, `accounts-demo.js`, `src/` or `apps/accounts/` is
built by `.github/workflows/build-accounts-app.yml`, which hands back an installable debug APK under
the run's **Artifacts**. It can also be run by hand from the Actions tab.

## Updates without a store release

The page's native layer is the shared `src/native/` (wired by `src/apps/accounts/shell/native.ts`):
the installed app checks the live `https://omni-ware.vercel.app/accounts.html` now and then, keeps a
newer copy on the phone (key `ow-accounts-bundle`) and switches to it the next time the app goes to
the background. A copy that is not a built page is never taken. A new APK is only needed when
something under `android/` changes.

## Who can sign in

An `accounts` membership (migration `0117_accounts_role.sql`), or an owner,
admin or manager. Each thing the page writes needs its task in `role_tasks`;
the owner switches them on.
