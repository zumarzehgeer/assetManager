# Architecture

How the code is organised, and the rules that keep it that way. The visual design is in
[DESIGN.md](DESIGN.md).

## Repository

```
apps/
  mobile/                 the Android app (Expo, React Native)
  api/                    Fastify API (Phase 5)
    src/app.ts            builds the server from settings and a database
    src/routes/           one file per group of addresses, under /v1 (web.ts: the deletion page, outside it)
    src/web/              the deletion page's HTML, script and style
    src/mailer.ts         emails with codes (Resend, or the log locally)
    src/monitoring.ts     crash reports to Sentry, off without a DSN, stripped of personal details
    src/billing.ts        deletes an account's customer at RevenueCat (nothing locally)
    src/errors.ts         the refusals routes make
    src/log.ts            keeps query values out of the log
    src/auth/             passwords, tokens, emailed codes and limits on tries
    src/sync/             push, pull and the purge of old deletes
    src/db/               Postgres schema (Drizzle), migrations, and the ID that tells phones of a restore
    test/                 against a real Postgres in CI, an embedded one (PGlite) locally
                          test/phones.test.ts syncs the app's own database code with this server,
                          so db/ and lib/api.ts must stay free of Expo and `@/` imports
render.yaml               the server on Render (free); the database is on Neon
.github/workflows/        ci.yml, keepalive.yml (keeps Render awake), backup.yml (daily encrypted dump)
packages/
  core/                   pure money calculations: no React, no database, fully unit-tested
  contracts/              Zod schemas shared by the app and the API
docs/                     design, architecture, wireframes
site/                     the privacy policy, a static page to publish (see site/README.md)
```

`packages/*` export raw TypeScript (`"main": "src/index.ts"`); there is no build step between them
and the app.

## Inside the app (`apps/mobile/src`)

```
app/                      routes only (expo-router). Each file is a thin wrapper around a screen.
  (tabs)/                 Home, Entries, Assets, More
  _layout.tsx             fonts, theme, navigation, toasts, error boundary
features/                 one folder per feature: its screens, components and hooks
  home/                   Home: the coverage stack, the month's totals and the runway line
  runway/                 how long your cash lasts, and entering your balance
  essentials/             the costs you can't cut and their budgets
  onboarding/             first run: essentials and a starting balance
  entries/                Quick add, the entries list, editing one; model.ts holds the logic
  categories/             the categories screen and the icons you can pick
  assets/                 the ranked list, one asset's page and the form
  liabilities/            loans and EMIs: balances, payments and the form
  recurring/              monthly rules, and confirming or skipping what is due
  settings/               theme, app lock, the CSV export, links to the policy and support
  tour/                   the first look around: tips on the real buttons
  account/                signing in, the sync's schedule and state, Settings' account section
  billing/                Pro: the RevenueCat store, what the app knows about Pro, the paywall
  lock/                   the app lock: PIN, fingerprint or face, hidden in recent apps
db/                       the phone's database (SQLite through Drizzle)
  schema.ts               tables; run `npm run db:generate` in apps/mobile after changing it
  migrations/             written by drizzle-kit; never edit by hand
  writes.ts               how your edits change synced rows: checked, stamped, marked dirty
  settings.ts             choices kept on this phone only, never synced
  queries.ts, hooks.ts    reads, and live data for screens
  seed.ts                 the starting categories, with fixed IDs
  generate.ts             creates due repeating entries: pending, added once, never changed
  useLiveRows.ts          reads again when a table changes, at most every 100 ms in a flood of changes
  sync.ts                 push, pull, starting over after a server restore, attaching an account and
                          signing out
  tables.ts               the synced tables by name, shared by writes.ts and sync.ts
  exportRows.ts           every row, for the CSV export
dev/                      development-only screens: Design system, Home preview, Database check
shell/                    app-level wiring used only by the layouts: font files, navigation theme
ui/                       the design system: generic, reusable, knows nothing about features
  primitives/             Text, Card, Screen, SectionHeader
  controls/               Button, IconButton, Fab, Chip, SegmentedControl, Switch, TextField, ...
  money/                  Money, LedgerRow, AmountKeypad (and its pure keypad logic), AmountForm
  display/                ListRow, StatTile, ProgressBar, Badge, Highlight, BarCompare
  overlays/               Sheet, ConfirmDialog, Toast, CoachMark
  feedback/               EmptyState, Loading, ErrorScreen, useAction (one tap, one action)
theme/                    tokens, ThemeProvider, reduce-motion hook
lib/                      small app-only helpers: today's date, the API client, when to sync, version checks
test/                     test helpers (renderWithTheme) and setup.ts, the mocks every test gets
```

## Inside the packages

```
core/src/
  money.ts        paise: formatting, parsing, spoken labels
  dates.ts        calendar dates and months as strings; "today" is always passed in
  model.ts        the fields the calculations need from each record
  cashflow.ts     income, outgo, asset net
  essentials.ts   essential monthly cost, freedom ratio, which months count
  coverage.ts     asset income poured into essentials
  recurring.ts    when a monthly entry falls due
  liabilities.ts  loan balances and monthly outgo
  runway.ts       how long the cash lasts
  assets.ts       yield, payback, ranking
  window.ts       how far back entries must be loaded
contracts/src/
  entities.ts     Zod schemas for every synced record
  sync.ts         push, pull, errors and config messages
  auth.ts         sign-up, sign-in and account messages
  text.ts         rules for text the database must be able to store
```

`contracts` depends on `core`, never the other way round. `core` has 100% test coverage, and CI
fails if it drops.

## Layers

Imports only point down. A layer may use anything below it, never anything above.

```
app (routes)
  ↓
shell, dev, features
  ↓
ui
  ↓
theme
  ↓
packages (core, contracts)
```

`db/` and `lib/` sit beside this stack: routes, `dev` and `features` may use them, and they use only
the packages.

| Layer              | May import                                                  | Must not import                                               |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------- |
| `app/`             | everything below                                            | —                                                             |
| `shell/`           | `theme`, packages, `expo-router`, font files                | `db`, `lib`, `ui`, `features`, `dev`                          |
| `dev/`             | `features`, `db`, `lib`, `ui`, `theme`, packages            | `app`, `shell`                                                |
| `features/<name>/` | `db`, `lib`, `ui`, `theme`, packages, other features' index | `app`, `dev`, `shell`                                         |
| `db/`              | packages                                                    | everything in the app                                         |
| `lib/`             | packages                                                    | everything in the app                                         |
| `ui/`              | `theme`, packages                                           | `db`, `lib`, `app`, `dev`, `features`, `shell`, `expo-router` |
| `theme/`           | packages                                                    | everything above it                                           |
| `packages/*`       | each other                                                  | React, React Native, Expo, anything in the app                |

**Public indexes.** Each folder exposes one `index.ts`. Code outside a folder imports from it
(`@/ui`, `@/theme`, `@/features/home`), never from a file inside it. This lets files move inside a
folder without touching callers, and keeps internals (such as the keypad's `applyKey`) private.

**Why `shell/` is separate from `theme/`.** Every component imports the theme. If the theme also
exported the navigation theme and font files, every component would load the router and the fonts
with it, including in tests. Keeping that wiring in `shell/` keeps the theme light.

These rules are enforced by ESLint (`no-restricted-imports` in `eslint.config.js`), so a wrong
import fails `npm run lint` and CI.

## Where does new code go?

| You're writing                               | Put it in                                                     |
| -------------------------------------------- | ------------------------------------------------------------- |
| A calculation on money, dates or ratios      | `packages/core`, with Vitest tests first                      |
| A schema the app and API both read           | `packages/contracts`                                          |
| A component any screen could use             | `ui/<group>/`, exported from `ui/index.ts`                    |
| A component, hook or screen for one feature  | `features/<feature>/`, exported from its `index.ts`           |
| A new route                                  | `app/`, as a thin file that renders a screen from `features/` |
| A colour, size or font                       | `theme/tokens.ts`, documented in DESIGN.md                    |
| Fonts, navigation styling, other root wiring | `shell/`                                                      |
| A screen only developers see                 | `dev/`, with a route that redirects home in release builds    |

## Conventions

- **Files:** components in `PascalCase.tsx`; logic in `camelCase.ts`. One component per file.
- **Tests:** next to the code they test (`Money.tsx` and `Money.test.tsx`). The app uses Jest with React Native Testing Library; packages use Vitest. End-to-end Maestro flows are in `apps/mobile/e2e/`, and Expo config plugins in `apps/mobile/plugins/`.
- **Exports:** named exports everywhere, except route files, which expo-router requires to export a default.
- **Money:** always integer paise (`Paise`). Convert at the edges with `parseRupeesToPaise` and `formatINR`.
- **Path alias:** `@/` is `apps/mobile/src/`.

## Deployment

The server runs on Render's free web service and the database on Neon's free plan, until about 100
paying customers (decision of 27 Dec 2026). Steps, limits, the test-mode and live-mode switch,
backups and the plan for moving are in `docs/DEPLOYMENT.md`.

## Turning sync on

A build only talks to the server when `EXPO_PUBLIC_SYNC` is `on` and `EXPO_PUBLIC_API_URL` is set
(`features/account/config.ts`). The address must end in `/v1`. `eas.json` sets the first per profile
(off for `preview` and `closed`); set the second as an EAS environment variable for builds that bundle their own
JavaScript, or in `apps/mobile/.env.local` for a development build, whose JavaScript comes from
your PC. Without both, no account screen
shows and the app behaves as before.

## Crash reports, and the release checks

- Crashes are reported to Sentry only in a build that has a DSN (`EXPO_PUBLIC_SENTRY_DSN` in the app,
  read in `shell/monitoring.ts`; `SENTRY_DSN` on the server, `apps/api/src/monitoring.ts`). Both run
  every report through `scrubReport` (`packages/contracts/src/scrub.ts`): no user, request, extra
  data, breadcrumbs or machine name, and emails, tokens and numbers in messages are replaced. The
  server's SDK collects headers, cookies, queries and bodies unless told not to, so
  its `dataCollection` is switched off explicitly (a test checks it).
- Source maps are uploaded by the Sentry plugin in `production` EAS builds only; the other profiles
  set `SENTRY_DISABLE_AUTO_UPLOAD`. `metro.config.js` uses Sentry's wrapper so a crash is matched to
  its maps.
- CI also runs `scripts/scan-secrets.mjs` on the repo, and bundles the Android app and scans that.
- `db/performance.test.ts` runs the reads Home, Entries and Assets do over 6,000 entries.
- What needs a phone or a live service is in `docs/RELEASE_CHECKS.md`.

## Over-the-air updates

`expo-updates` lets a fix to the JavaScript reach phones without a new build. The app looks for one
each time it opens, downloads it in the background and uses it the **next** time it is opened; it
never waits for it.

```bash
npm run update -- preview "What it fixes"      # testers: the preview APK and Play's closed test
npm run update -- production "What it fixes"   # everyone on the Play build
```

- **Never run `eas update` itself.** It ignores the settings in `eas.json`, so the update reaches no
  phone. The script (`scripts/publish-update.mjs`) adds them, and refuses uncommitted changes. For
  `production`, `metro.config.js` also refuses one without the RevenueCat key or the server's
  address, which would unlock Pro or remove accounts (`apps/mobile/release/settings.js`).
- **Only builds with the same native code get it** (`runtimeVersion` is a fingerprint of it, F37). A
  new or updated native package, plugin, icon, `app.json` change or script in
  `apps/mobile/package.json` needs a new build. Compare the runtime version the command prints with
  the build's page on expo.dev: if they differ, no phone gets the update. To fix an older build,
  publish from a branch made at the commit it was built from.
- Try it on `preview` first: open the app twice.
- An update can carry a new database migration, but going back to older JavaScript doesn't undo it.
  Keep to migrations the older app can live with.
- **To undo one:** `npx eas-cli@latest update:rollback` in `apps/mobile`. Phones follow the next time
  they check.
- Crash reports from an update show readable code only if its source maps are sent: right after
  publishing, in `apps/mobile`, run `npx sentry-expo-upload-sourcemaps dist` with `SENTRY_ORG`,
  `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` set.
- A development build takes its JavaScript from your PC and has no channel, so it gets no updates.
- Downloaded updates are kept out of Android's backup (`plugins/withBackupRules.js`), which has a size
  limit. The check sends Expo a random ID for the install, which the privacy policy says.

## Pro

- `features/billing` is the only place that knows about RevenueCat (`revenueCat.ts`, behind the
  `Store` interface in `store.ts`). A build sells Pro only when `EXPO_PUBLIC_REVENUECAT_KEY` (the
  public Google Play key) is set, read in `features/billing/config.ts`; **a build without it has no
  billing and nothing in it is locked**, so a production profile must set it. `eas.json` doesn't:
  set it as an EAS environment variable.
- `BillingProvider` keeps the last answer in the `pro_cache` setting, with whose it is and when it
  ends, so Pro works offline until it runs out. `app/_layout.tsx` tells it who is signed in (the
  RevenueCat user ID is the account's ID); billing never imports the account feature.
- `usePro()` says whether the Pro views are open; `useBilling().subscribed` whether there is a
  subscription. What is locked (plan section 11): a third asset (every asset counts, inactive
  ones too), and the ranking, yield and payback. Nothing is ever hidden from the totals.
- The store answers only count once it has confirmed it is showing this account's purchases (`logIn`
  finished); until then, and after a failed `logIn` while offline, the saved answer stands and the
  next foreground tries again. Buying and restoring wait for that, and fail if the account isn't known.
- Until the account is known (cold start), the last saved answer is used whoever it was for; once
  known, an answer saved for anyone else is ignored. Signing out saves "nobody, no Pro", which also
  replaces a deleted account's row.
- A saved answer stops counting at its end date. There is no grace period: a renewal that happened
  while the phone was offline shows up when it next reaches the store (plan section 11).
- The asset limit lives only in the app (`canAddAsset`): assets that arrive by sync still count and
  are never hidden. A free account that saves its last free asset is not interrupted by the offer.
- The server needs `REVENUECAT_SECRET_KEY` in production, only to delete a customer. The app
  config refuses an EAS `production` build without `EXPO_PUBLIC_REVENUECAT_KEY`.

## Privacy and deleting an account

- The privacy policy is a static page in `site/` (see `site/README.md`); it has blanks to fill in
  before it is published. Settings links to it, and to a support email, only when the build sets
  `EXPO_PUBLIC_PRIVACY_URL` and `EXPO_PUBLIC_SUPPORT_EMAIL` (read in `features/settings/links.ts`;
  the other places that read build variables are `account/config.ts`, `billing/config.ts` and
  `shell/monitoring.ts`). What the app, the web
  page and the policy say about deleting is shared from `packages/contracts/src/deletion.ts`; a test
  checks the policy agrees.
- Deleting an account in the app (`features/account/DeleteAccountScreen.tsx`) calls
  `DELETE /v1/me`. Only if the server agrees is the phone's data wiped; the phone is then signed out
  even if the wipe fails, and the screen says some data is still there. The screen shows the
  Google Play warning only while there is a subscription (`useBilling().subscribed`). The server
  asks RevenueCat to delete the customer before it deletes any row, so a RevenueCat failure leaves
  the account whole and the person can try again.
- Deleting it in a browser uses the page the API serves at `/delete-account`
  (`apps/api/src/routes/web.ts`; it always shows the Play warning, since nobody is signed in to know): same address as the API, so no cross-site permission, and it
  sends a policy that forbids inline scripts and styles. It shows `SUPPORT_EMAIL` and
  `DEVELOPER_NAME` when set (Play asks for both).
