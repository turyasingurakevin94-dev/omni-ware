# Omni-Ware Owner — the phone app

The Owner app for Android: the day at a glance, the log of every decision, the team and the rules. It is the new Owner app — `owner.html` at the repo root,
built from `src/apps/owner` by `npm run build:owner` (switched 2026-12-29, `docs/rebuild.md`;
the old page is `old/owner.html` until 2027-01-28) — inside a native shell built with
Capacitor 8, the same shell the Manager and buyer apps use, with its own app id:
`com.omniware.owner`.

## Build

```sh
npm run build:owner # at the repo root: owner.html and owner-demo.js from src/
cd apps/owner
npm ci
npm run build          # www/ from ../../owner.html (never edit www/ by hand)
npx cap sync android
cd android && ./gradlew assembleDebug
```

`npm run build` refuses an `owner.html` that is not the page built from `src/`, or that has no
build id (`owOwnerBuild`) or no native layer (`data-ow-native`).

Every push to `main` that touches `owner.html`, `owner-demo.js`, `src/` or `apps/owner/` is
built by `.github/workflows/build-owner-app.yml`, which hands back an installable debug APK under
the run's **Artifacts**. It can also be run by hand from the Actions tab.

## Updates without a store release

The page's native layer is the shared `src/native/` (wired by `src/apps/owner/shell/native.ts`):
the installed app checks the live `https://omni-ware.vercel.app/owner.html` now and then, keeps a
newer copy on the phone (key `ow-owner-bundle`) and switches to it the next time the app goes to
the background. A copy that is not a built page is never taken. A new APK is only needed when
something under `android/` changes.

## Pushes

The daily digest is a push (0120 / 0127). The app is in the shop's Firebase
project (`telagon-b20bd`) as `com.omniware.owner`, and its
`android/app/google-services.json` is here, so the page asks for pushes as it
starts. It asks only on an install
from build 2 on (`pushInstalled`): an older install of this app has no
Firebase, and asking it for a token would close the app.

## Who can sign in

An `owner` membership, or an admin's. The team works in their own apps.
