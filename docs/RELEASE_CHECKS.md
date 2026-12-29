# Checks before a release build

What the tests can't do: the things that need a phone, an emulator or a live service. Do these
before each build that goes to testers or to Google Play. What CI already does on every change is
listed at the end, so nothing is checked twice by hand.

## 1. The Maestro flows (emulator)

Needs [Maestro](https://maestro.mobile.dev) and an Android emulator with a development or preview
build installed. **These flows wipe the app's data: never run them on a phone you log on.**

```
maestro test -e APP_ID=com.zumarzehgeer.assetmanager apps/mobile/e2e/
```

Flows: `onboarding`, `quick-add`, `edit-delete`, `asset-income`, `runway`, `export`.

- Only `quick-add` has been run. **The other five were written from the screens' labels and have
  not been run yet.** Run each once, fix any selector that doesn't match, and remove the "NOT YET
  RUN" note from its header.
- Not written yet, because they need things that don't exist: **sign-in and sync** (needs the
  deployed staging server) and **paywall** (needs the Play and RevenueCat accounts, and a licence
  tester).

## 2. Speed (a mid-range phone)

Targets from the plan: cold start under 2 seconds, Home drawn in under 100 ms, 5,000+ entries
scrolling smoothly. `apps/mobile/src/db/performance.test.ts` guards the reads and sums in CI, but
cannot time a phone.

1. Fill the app with a lot of data: a debug build with 6,000 entries (the performance test's data
   shows the shape), or import your own after a few months.
2. **Cold start:** force-stop the app, then `adb shell am start -W -n <package>/.MainActivity`.
   Read `TotalTime`; take the median of five runs. It must be under 2000 ms.
3. **Home:** open the React DevTools profiler (or the dev menu's performance monitor) and reload
   Home. The commit must take under 100 ms.
4. **Entries:** scroll the list of the busiest month fast, and type in the search box. No stutter,
   no blank rows.

If a target fails, write down the phone, the numbers and the screen before changing anything.

## 3. Accessibility

Contrast is tested for every colour pair in both themes (`theme/contrast.test.ts`). The rest is by
hand:

1. **TalkBack walkthrough.** Turn TalkBack on and do each of these without looking: add an expense,
   edit and delete an entry, add an asset and income, open Runway, export, sign in. Every control
   must be reached, read out by a sensible name, and do what it says. Amounts read as rupees, not
   digits.
2. **Font size 130%.** Settings → Display → Font size (and Display size) to the next-to-largest.
   Open Home, Entries, an asset, Runway, Settings, the paywall and a form. Nothing may be cut off,
   overlap or become unreachable. Large headings stop growing at a set size on purpose
   (`ui/primitives/Text.tsx`).
3. **Touch targets** are at least 48 dp (`MIN_TOUCH`); check the swipe-to-delete rows and the
   chips by thumb.

## 4. Crash reports (Sentry)

Set up once, with a Sentry project:

- App: `EXPO_PUBLIC_SENTRY_DSN` (public, may ship in the app), and for source maps `SENTRY_ORG`,
  `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` (**secret**) as EAS environment variables. Preview and
  development builds set `SENTRY_DISABLE_AUTO_UPLOAD`, so only `production` uploads source maps.
- Server: `SENTRY_DSN` on the host.

Check, with a build that has them:

1. More → Developer → **Send a test crash report**. It must appear in Sentry within a minute.
2. Open it. There must be **no email, name, IP address, amount, header or body**, and no
   breadcrumbs. If anything personal shows, stop and fix `packages/contracts/src/scrub.ts`.
3. In a production build, make a test crash and check its stack trace shows file names and lines
   of the app's code, not minified ones (the source maps matched).
4. Server: cause a failure on staging (for instance, delete an account with a wrong RevenueCat key)
   and check the report has no request details.
5. Native crashes: the scrubber runs in JavaScript, and a crash in Android's own code may be sent
   by the native SDK without it. Force one from a release build and open the report with the same checks as step 2. If it shows
   breadcrumbs or a device name, say so and add a native filter before release.
6. Error messages written in our own code must never quote a name or an entry: the scrubber finds
   emails, tokens and numbers of four or more digits, not a word like "Dad's flat".

**Play Data safety form** (Play Console → App content): declare _Crash logs_ and _Diagnostics_
under App info and performance, collected, not shared with others for their own use, processed
for app functionality/analytics, and not optional. Keep it in step with `site/privacy.html`.
Also add `SENTRY_AUTH_TOKEN` as an EAS **secret**: without it a production build cannot upload
source maps, and its crash reports will show minified code.

## 5. Backups: one test restore

Do this once the production database exists, and again after any change of host or plan. The point
is to know a backup works before it is needed.

1. Confirm the newest release in the private backup repository is under 24 hours old (`.github/workflows/backup.yml`
   writes one daily; the steps are in `docs/DEPLOYMENT.md`, which also has the full restore).
2. Download or restore the newest backup into a **scratch** database (a new database or a free
   instance, never production). With a plain dump that is:
   ```
   pg_dump --format=custom --no-owner "$PRODUCTION_URL" > backup.dump
   createdb scratch
   pg_restore --no-owner --dbname=scratch backup.dump
   ```
3. Compare counts between the two:
   ```
   select 'users', count(*) from users union all select 'entries', count(*) from entries;
   ```
   They must match what production says (a few rows of difference is only what changed since the
   backup).
4. Start the API against the scratch database (`DATABASE_URL=… npm start -w @asset-manager/api`),
   sign in with a test account and pull. The data must arrive.
5. Delete the scratch database. Write the date and the result at the bottom of this file.

## 6. Security pass

Done by CI on every change: the dependency audit (`scripts/audit-shipped.mjs`), the scan for
secrets in every file git tracks (tests included) and in the built app bundle, including its
Hermes bytecode (`scripts/scan-secrets.mjs`; the bundle step fails if it finds no JavaScript), the cross-user test
(`gives each person only their own` in `apps/api/test/sync.test.ts`), and the rate-limit tests
(`apps/api/test/limits.test.ts`, `auth.test.ts`).

By hand before a release:

- No `.env`, keystore or key file has ever been added in any commit: `git log --all --diff-filter=A
--name-only | grep -iE '\.env$|keystore|\.jks|service-account'`.
- `eas.json` holds no secret; secrets are EAS environment variables only.
- Try a request to the server with someone else's ID in the body or path and see it refused.
- Read the audit script's exception list (`scripts/audit-shipped.mjs`): remove any exception whose
  package has since been updated.

## 7. Over-the-air updates

Once, with the first build that has `expo-updates`, and again after changing `eas.json`,
`app.config.ts` or `release/`:

1. Install a `preview` build. Change a word on a screen, commit it on a branch, and run
   `npm run update -- preview "Test"`.
2. The runtime version it prints must be the one on the build's page on expo.dev.
3. Open the app, wait ten seconds, close it fully and open it again. The new word must show, and
   there must still be no account screen (sync stays off).
4. `npx eas-cli@latest update:rollback` in `apps/mobile`; open the app twice and the old word is back.

## Record

| Date | Check | Result |
| ---- | ----- | ------ |
|      |       |        |
