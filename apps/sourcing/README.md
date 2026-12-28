# Omni-Ware Sourcing — the phone app

The Sourcing desk for Android. It is the new Sourcing app — `sourcing.html` at the repo root,
built from `src/apps/sourcing` by `npm run build:sourcing` (switched 2026-12-28, `docs/rebuild.md`;
the old page is `old/sourcing.html` until 2027-01-27) — inside a native shell built with
Capacitor 8, the same shell the Manager and buyer apps use, with its own app id:
`com.omniware.sourcing`.

## Build

```sh
npm run build:sourcing # at the repo root: sourcing.html and sourcing-demo.js from src/
cd apps/sourcing
npm ci
npm run build          # www/ from ../../sourcing.html (never edit www/ by hand)
npx cap sync android
cd android && ./gradlew assembleDebug
```

`npm run build` refuses a `sourcing.html` that is not the page built from `src/`, or that has no
build id (`owSourcingBuild`) or no native layer (`data-ow-native`).

Every push to `main` that touches `sourcing.html`, `sourcing-demo.js`, `src/` or `apps/sourcing/` is
built by `.github/workflows/build-sourcing-app.yml`, which hands back an installable debug APK under
the run's **Artifacts**. It can also be run by hand from the Actions tab.

## Updates without a store release

The page's native layer is the shared `src/native/` (wired by `src/apps/sourcing/shell/native.ts`):
the installed app checks the live `https://omni-ware.vercel.app/sourcing.html` now and then, keeps a
newer copy on the phone (key `ow-sourcing-bundle`) and switches to it the next time the app goes to
the background. A copy that is not a built page is never taken. A new APK is only needed when
something under `android/` changes.

## Who can sign in

A `sourcing` membership (`0128_sourcing_role.sql`; its tasks with `0126_sourcing.sql`), or an owner
or admin. Each thing the page writes needs its task in `role_tasks`.
