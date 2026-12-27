# Asset Manager

**Are my assets paying for my life yet?**

A personal finance app for Android. You log what you spend and what each asset earns: a rented room, a fixed deposit, a freelance client. It shows which assets pay for your essentials and how long your savings last. Entries are manual and fast, everything works offline, and the app never gives investment advice.

> Status: early development. "Asset Manager" is a working name.

## What it calculates

- **Net cash flow**: income minus all spending for the month
- **Freedom ratio**: what your assets earn (after their costs) divided by your essential spending
- **Runway**: how many months your cash lasts on your essentials alone, or at your usual spending
- **Per asset**: net income, yearly yield and payback progress

## Tech

| Part              | Stack                                                          |
| ----------------- | -------------------------------------------------------------- |
| Phone app         | Expo (React Native), TypeScript, SQLite on the phone (offline) |
| API               | Node, Fastify, TypeScript, PostgreSQL                          |
| Shared code       | Pure calculation package and Zod schemas used by both          |
| Tests and quality | Vitest, ESLint, Prettier, GitHub Actions                       |

Money is stored as whole paise (integers), never as decimals.

## Repository layout

```
apps/
  mobile/        Expo (React Native) app: routes in src/app, features, design system in src/ui
  api/           Fastify API: accounts, sign-in and sync
packages/
  core/          pure money calculations, fully unit-tested
  contracts/     Zod schemas shared by the app and the API
docs/
  ARCHITECTURE.md  folders, layers and where new code goes
  DESIGN.md        the design system
  wireframes/      low-fidelity layouts for every screen
```

## Getting started

You need Node 24 or later (see `.nvmrc`) and, for the API, Docker.

```bash
npm install
npm run check      # lint, formatting, type-check and tests
npm run db:up      # local Postgres in Docker (test data only)
```

### Running the app on your phone

1. Install **Expo Go** from the Play Store.
2. Start the dev server:

   ```bash
   cd apps/mobile
   npm start          # opens in Expo Go; plain `npx expo start` expects a development build
   ```

3. Scan the QR code with Expo Go (your phone and computer must be on the same Wi-Fi).

In development builds, **More → Design system** shows every UI component in light and dark themes.

## Scripts

| Script                      | What it does                       |
| --------------------------- | ---------------------------------- |
| `npm test`                  | Runs every package's tests         |
| `npm run typecheck`         | Type-checks every package          |
| `npm run lint`              | ESLint across the repo             |
| `npm run format`            | Formats files with Prettier        |
| `npm run check`             | Everything CI runs                 |
| `npm run db:up` / `db:down` | Starts or stops the local Postgres |

## Privacy

Your data is yours: you can export it as CSV at any time. It stays on your phone unless you choose to sign in, which keeps a copy on our server and syncs your phones. No ads, and no selling or sharing of data.
