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
    src/errors.ts         the refusals routes make
    src/log.ts            keeps query values out of the log
    src/auth/             passwords, tokens, emailed codes and limits on tries
    src/sync/             push, pull and the purge of old deletes
    src/db/               Postgres schema (Drizzle) and migrations
    test/                 against a real Postgres in CI, an embedded one (PGlite) locally
                          test/phones.test.ts syncs the app's own database code with this server,
                          so db/ and lib/api.ts must stay free of Expo and `@/` imports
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
  lock/                   the app lock: PIN, fingerprint or face, hidden in recent apps
db/                       the phone's database (SQLite through Drizzle)
  schema.ts               tables; run `npm run db:generate` in apps/mobile after changing it
  migrations/             written by drizzle-kit; never edit by hand
  writes.ts               how your edits change synced rows: checked, stamped, marked dirty
  settings.ts             choices kept on this phone only, never synced
  queries.ts, hooks.ts    reads, and live data for screens
  seed.ts                 the starting categories, with fixed IDs
  generate.ts             creates due repeating entries: pending, added once, never changed
  sync.ts                 push, pull, attaching an account and signing out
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

## Turning sync on

A build only talks to the server when `EXPO_PUBLIC_SYNC` is `on` and `EXPO_PUBLIC_API_URL` is set
(`features/account/config.ts`). `eas.json` sets the first per profile (off for `preview`); set the
second as an EAS environment variable once a server is deployed. Without both, no account screen
shows and the app behaves as before.

## Privacy and deleting an account

- The privacy policy is a static page in `site/` (see `site/README.md`); it has blanks to fill in
  before it is published. Settings links to it, and to a support email, only when the build sets
  `EXPO_PUBLIC_PRIVACY_URL` and `EXPO_PUBLIC_SUPPORT_EMAIL` (read in `features/settings/links.ts`, the
  one other place besides `account/config.ts` that reads build variables). What the app, the web
  page and the policy say about deleting is shared from `packages/contracts/src/deletion.ts`; a test
  checks the policy agrees.
- Deleting an account in the app (`features/account/DeleteAccountScreen.tsx`) calls
  `DELETE /v1/me`. Only if the server agrees is the phone's data wiped; the phone is then signed out
  even if the wipe fails, and the screen says some data is still there. The screen always shows the
  Google Play warning (there is no Pro yet; Phase 8 makes it conditional, and also asks RevenueCat
  to delete the customer).
- Deleting it in a browser uses the page the API serves at `/delete-account`
  (`apps/api/src/routes/web.ts`): same address as the API, so no cross-site permission, and it
  sends a policy that forbids inline scripts and styles. It shows `SUPPORT_EMAIL` and
  `DEVELOPER_NAME` when set (Play asks for both).
