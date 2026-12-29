# Deployment

How the server runs, what each step needs from you, and how to move later. Decision (27 Dec 2026):
**run production on free tiers (Render for the server, Neon for the database) until about 100 paying
customers, then move to paid hosting.** The app keeps a full copy of the data on each phone, so a
lost database is not the end of it: see "Restoring for real" for what phones do then.

## What runs where

| Part               | Where                                                       | Why                                                                                                         |
| ------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| API server         | Render, free web service, Singapore                         | Runs our Fastify server unchanged. Free, HTTPS address included (`*.onrender.com`).                         |
| Database           | Neon, free, Singapore (or Mumbai if offered)                | A permanent free Postgres. (Render's own free Postgres expires after 30 days.)                              |
| Keeping it awake   | GitHub Actions `keepalive.yml`, every 10 minutes            | Render's free server sleeps after 15 minutes idle. Pings `/v1/config`, which never queries Neon.            |
| Backups            | GitHub Actions `backup.yml`, daily, to a private repository | Neon's free plan keeps only a short history. Dumps are encrypted and kept as release files; no card needed. |
| Privacy and delete | GitHub Pages (`site/`)                                      | Free, public address Play accepts.                                                                          |
| Crash reports      | Sentry free                                                 | Already built (Phase 9).                                                                                    |
| Billing            | RevenueCat free                                             | Already built (Phase 8).                                                                                    |

Files: `render.yaml` (the server), `.github/workflows/keepalive.yml`, `.github/workflows/backup.yml`,
`apps/api/package.json` (`db:migrate`).

How a deploy works: a merge to `main` makes Render install only the API and what it needs (the free
builder has 512 MB), then at start run `db:migrate` (brings the database up to date) and the
server. A migration that fails stops the new version from starting, so the old one keeps running.
The migration runs on every start, including each wake after sleep, so a wake also wakes Neon.
CI runs the build, start and health commands **read from `render.yaml`**, on Node 24 (the version
Render is set to), against a fresh database, so the file cannot drift from what is tested.

## Settings on Render

`render.yaml` sets these itself: `NODE_VERSION`, `JWT_SECRET` (made once, kept), `TRUST_PROXY_HOPS`,
`MIN_APP_VERSION`. It asks you for `NODE_ENV` and `DATABASE_URL`. These others are added by hand in
Render's dashboard (service > Environment) when their step comes, then the service redeploys:

| Variable                | When                                | Notes                                            |
| ----------------------- | ----------------------------------- | ------------------------------------------------ |
| `SENTRY_DSN`            | When the Sentry project exists      | Crash reports; none without it                   |
| `RESEND_API_KEY`        | Domain verified in Resend           | Required in live mode                            |
| `EMAIL_FROM`            | With the key                        | Such as `Asset Manager <no-reply@your-domain>`   |
| `REVENUECAT_SECRET_KEY` | RevenueCat project exists           | Required in live mode; the `sk_` key, **secret** |
| `SUPPORT_EMAIL`         | Support address exists              | Shown on the delete-account page                 |
| `DEVELOPER_NAME`        | With the privacy page               | Shown on the delete-account page                 |
| `MIN_APP_VERSION`       | When an old app version must update | Already `0.0.0` (no one is forced)               |

## The two modes

The server refuses to start in `NODE_ENV=production` without `RESEND_API_KEY`, `EMAIL_FROM` and
`REVENUECAT_SECRET_KEY`. Those need a domain (email) and the Play account (billing), which come
later. So:

| Mode          | `NODE_ENV`    | Emails                  | `/docs` | Use for                             |
| ------------- | ------------- | ----------------------- | ------- | ----------------------------------- |
| **Test mode** | `development` | Printed in Render's log | On      | Your own sync tests with fake data  |
| **Live mode** | `production`  | Sent through Resend     | Off     | Real customers, after the checklist |

Emails are printed to the log whenever the Resend key and sender are not set (that, not
`NODE_ENV`, decides it); `NODE_ENV` switches `/docs` on or off and names the Sentry environment.
In test mode the verification and reset codes are read from Render's Logs tab, and **the log then
contains the email addresses used**, so use made-up ones. Do not put real customers on test mode:
anyone with the address can read `/docs`, and codes are not emailed.

**Gate B testers keep the `preview` APK with sync off** (plan F24): their entries stay on their
phones, and nothing of theirs reaches this server before Gate B passes. Only your own
`development` build syncs to it.

**The `closed` profile is the same app as `preview`, packed as the bundle (AAB) that Play's closed
test needs**: sync off, no billing, nothing locked. Build it from `apps/mobile` with
`npx eas-cli@latest build --profile closed --platform android`. It reads the `preview` EAS
environment on purpose, so the live server address and the RevenueCat key, once they are set for
`production`, never reach it. **Before its first upload**, set up Play App Signing with the EAS
keystore (plan F17): with any other key, the Play version cannot install over the `preview` APK,
and people would lose the entries on their phone.

## Free-tier limits to know

From the providers' pages on 27 Dec 2026. They change; check again before launch.

- **Render free:** sleeps after 15 minutes without traffic (the pinger usually prevents it, but GitHub's schedule can run 15 minutes or more late, so an
  occasional slow first request is normal); restarts any
  time; about 750 free hours a month for the account (one always-on service uses about 720); no
  persistent disk (we need none); no pre-deploy command (so migrations run in the start command).
- **Neon free:** about 1 GB storage and 100 compute hours a month per project; the database sleeps
  when idle and wakes on the next query (about a second). When storage is full, writes fail until
  space is freed or the plan is upgraded: **watch the size.** Short restore history: hence our own
  backups.
- **Terms:** neither page was checked for use in a paid product. Read both terms before charging.
- **Pinger:** the keep-alive is a normal public request every 10 minutes. Check Render's terms are
  fine with it. GitHub's schedule is best-effort: it can run late, and it is switched off after 60
  days with no activity in the repository (turn it back on in the Actions tab).

## Set up: what you do, in order

Each step says what comes back to me. Never paste a password or key into a chat or the repo.

1. **Neon** (neon.com, sign in with GitHub or email): create a project named `asset-manager`, region
   Singapore, **Postgres 17** (the backup job uses version 17 tools, which cannot dump a newer server). From Connection details choose the **direct** connection (not
   "pooled"), and copy the string (it ends `?sslmode=require`). Keep it private. Tell me: done.
2. **Render** (render.com, sign in with GitHub): New > Blueprint > pick the `assetManager` repo.
   It reads `render.yaml`. It asks for two values only: `NODE_ENV` = `development` and
   `DATABASE_URL` = the Neon string. Deploy. Tell me the service address
   (`https://asset-manager-api….onrender.com`).
3. **Check it** once the first deploy shows as live (a few minutes): open `<address>/v1/health`: it must show `{"status":"ok"}`. Open `<address>/docs`.
4. **Pinger:** on GitHub, Settings > Secrets and variables > Actions > **Variables** > New: name
   `API_URL`, value the address (no trailing slash). Then Actions > Keep the server awake > Run
   workflow, and check it passes. (After a later change of address, update `API_URL`.)
5. **Backups** (the backup workflow shows red until all four secrets are set: that is on purpose,
   a green run must mean a backup exists):
   1. On GitHub create a **new private repository**, named `asset-manager-backups`, **tick "Add a
      README file"** (a release needs at least one commit) and keep it **Private**.
   2. Make a fine-grained token: GitHub > your profile picture > Settings > Developer settings >
      Personal access tokens > Fine-grained tokens > Generate new token. Name it
      `asset-manager-backups`; expiry 1 year (put a reminder in your calendar to renew it);
      Repository access: **Only select repositories** > `asset-manager-backups`; Repository
      permissions: **Contents: Read and write** (Metadata read is added by itself). Copy the token
      (shown once) into your password manager.
   3. Make a long random passphrase in a password manager and **store a copy outside GitHub**.
      Without it a backup cannot be opened.
   4. In the `assetManager` repo > Settings > Secrets and variables > Actions > **Secrets**, add
      four: `BACKUP_DATABASE_URL` (the Neon direct string), `BACKUP_PASSPHRASE`, `BACKUP_REPO`
      (`zumarzehgeer/asset-manager-backups`, owner and name) and `BACKUP_REPO_TOKEN` (the token).
   5. Actions > Back up the database > Run workflow. Check a release with a `.dump.gpg` file
      appears in the backup repository (Releases).
   6. Do the **test restore** below once.
6. **Point your development build at it.** The value is the server address **ending in `/v1`**
   (the app adds `/auth/signup` and the rest to it), for example
   `https://asset-manager-api-xxxx.onrender.com/v1`. A development build gets its JavaScript from
   your PC (Metro), which reads `apps/mobile/.env.local` (git-ignored), not EAS variables:
   put `EXPO_PUBLIC_API_URL=<address>/v1` and `EXPO_PUBLIC_SYNC=on` there. Do **not** set the
   address in EAS for `preview` (Gate B testers' builds, `closed` too, sync off, plan F24). Run a new
   `development` build once: it also needs the native pieces added since the last build (netinfo,
   RevenueCat, Sentry). The step-by-step phone test is in the section "Testing sync on a phone".
7. **Test sync against it** with a test account (not real data): sign up, read the code in Render's
   log, add entries on the phone, sign in on a second phone or after a reinstall, and check they
   arrive.
8. **Check that the server sees each person's own address.** Sign-in limits count tries per
   address, so if Render has more proxies in front than `TRUST_PROXY_HOPS` says, strangers share
   one limit. Open `<address>/v1/config` in your phone's browser on mobile data, then find that
   request in Render's Logs and look at its `remoteAddress`. It should be the address a "what is
   my IP" page shows on the same phone. If it is not, raise `TRUST_PROXY_HOPS` in `render.yaml` by
   one, deploy and look again. Stop at the first value that matches: a higher one would let anyone
   make up an address and get round the limits.
9. **Optional now, needed before launch:** Sentry project (`SENTRY_DSN` on Render, then redeploy;
   `EXPO_PUBLIC_SENTRY_DSN` in EAS), the privacy page on GitHub Pages with the yellow blanks filled
   in (`site/privacy.html`).

## Switching to live mode

Do this only when every box is true; it comes after Gate B and the Play account (plan Phase 8).

- [ ] A domain is bought and verified in Resend; `RESEND_API_KEY` and `EMAIL_FROM` set on Render.
- [ ] **The API is reachable on your own domain** (for example `api.your-domain`, with Render's custom
      domain setting), so a later move of host never needs a new app build.
- [ ] The `production` EAS environment has `EXPO_PUBLIC_API_URL` = that address ending in `/v1`,
      `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_SUPPORT_EMAIL`, `EXPO_PUBLIC_REVENUECAT_KEY` and
      `EXPO_PUBLIC_SENTRY_DSN` (plan Phase 8 step 2). `preview` still has none of them.
- [ ] `SENTRY_DSN` is set on Render, and the test crash report check in `docs/RELEASE_CHECKS.md`
      passed.
- [ ] `MIN_APP_VERSION` is decided (leave `0.0.0` at launch).
- [ ] RevenueCat project exists; `REVENUECAT_SECRET_KEY` set.
- [ ] `SUPPORT_EMAIL`, `DEVELOPER_NAME` set; the privacy page has no yellow blanks and is
      published; its address is entered in the Play listing.
- [ ] The test restore passed within the last month.
- [ ] Render's and Neon's terms checked for paid products.
- [ ] Set `NODE_ENV` = `production` on Render. If it does not start, the log names the missing
      variable (never its value).
- [ ] Test accounts and test entries removed from the database (or use a fresh Neon branch).

A free domain is not an option for email: Resend only sends to other people from a domain you own.

## Testing sync on a phone

The development build is a separate app ("Asset Manager DEV", its own application ID), so it never
touches the real-data app. Use a made-up account and fake entries.

1. In `apps/mobile`, create `.env.local` with `EXPO_PUBLIC_API_URL=<address>/v1` and
   `EXPO_PUBLIC_SYNC=on`.
2. Build once: `npx eas-cli@latest build --profile development --platform android`, then install the
   APK on the phone from the link EAS gives.
3. On the PC: `cd apps/mobile`, `npx expo start --dev-client` (add `--tunnel` if the phone cannot
   reach the PC over the same Wi-Fi). Open the DEV app and pick the server it lists.
4. More > Settings > Account > **Create account**: made-up email and a password. The code is not
   emailed in test mode: read it in Render's Logs tab and enter it under **Confirm email**.
5. Add a few fake entries, then Settings > Account > **Sync now**.
6. Check them arrive: sign in on a second phone (or uninstall and reinstall the DEV app), or
   look at the rows in Neon's SQL editor.
7. Also try: airplane mode, add an entry, switch back on and sync; **Sign out** with and without
   keeping local data.

## Test restore (do once, then after any host change)

Tools on your Windows PC first, once:

- **gpg:** Git for Windows already has it. Open **Git Bash** and run `gpg --version`. If it is
  missing, install Gpg4win.
- **pg_restore 17:** install PostgreSQL 17 from the EDB installer (postgresql.org/download/windows),
  choose **only** "Command Line Tools", and skip the server and Stack Builder. Then run
  `"/c/Program Files/PostgreSQL/17/bin/pg_restore" --version` in Git Bash, which must say 17.

1. Download the newest file from the backup repository's **Releases** page (it is encrypted, so
   it is safe to download).
2. `gpg --output backup.dump --decrypt asset-manager-<date>.dump.gpg` (asks for the passphrase).
3. In Neon create a throwaway branch or project; take its direct connection string as `SCRATCH`.
4. `"/c/Program Files/PostgreSQL/17/bin/pg_restore" --no-owner --no-privileges --dbname "$SCRATCH" backup.dump`
   (version 17 tools; put the Neon string in `SCRATCH` with `SCRATCH='...'` in Git Bash, and close
   the window afterwards so it is not kept).
5. Connect (Neon SQL editor) and check `select count(*) from users;` and the entries table look right.
6. Delete the scratch branch or project. Write the date in the record table of
   `docs/RELEASE_CHECKS.md`.

## Restoring for real

Each database has an ID (table `database_identity`), which phones remember. Backups leave it out, so
a restored database gives itself a new one. When a phone sees a new ID, it sends all its entries
again and then downloads everything, so what was added after the backup comes back from the phones.

1. Restore the newest backup into a **new, empty** database, as in the test restore above.
2. **Only if you used Neon's own restore or a Neon branch instead of our backup file:** those copy the
   ID too, so phones would not notice. Run `delete from database_identity;` in the SQL editor of the
   restored database **before the server uses it**. (Running it when it wasn't needed does no harm:
   phones just send everything once more.)
3. Change `DATABASE_URL` on Render, and the `BACKUP_DATABASE_URL` secret on GitHub. Render restarts
   the server.
4. Sync a phone and check that an entry made after the backup is on the server.

What a restore can't bring back by itself:

- **Accounts created after the backup.** Those people are told the account is no longer on the
  server. If they choose "Keep data and sign out" and create the account again, their data uploads.
  The same goes for everyone if there is no backup at all.
- **Entries that were only on a phone that is lost** or was wiped since the backup.
- **Accounts deleted after the backup are back.** Delete them again: people were promised it.
- An entry deleted more than 180 days ago can reappear from a phone that hadn't synced since.

## When to move to paid hosting

Move when any of these happens, whichever is first:

- about 100 paying customers;
- Neon storage passes about 70% of its limit;
- customers complain about slow first requests, or Render's pinger is blocked;
- either provider's terms or free limits change in a way that affects us.

How: pick the new host; create the database; restore a backup made just before into it (the
same steps as the test restore; phones then send everything once more, which is expected); copy the variables from `render.yaml`; change `DATABASE_URL`; point the
`EXPO_PUBLIC_API_URL` build variable at the new address. Phones keep working meanwhile: they sync
again when the address answers. Because the address is baked into the app, put the API behind
**your own domain** before launch, so a move never needs a new app build.

## Costs

| Item                       | Cost                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| Render, Neon, GitHub       | ₹0 (backups use a free private repository)                        |
| Domain (needed for launch) | about ₹800–1,200 a year                                           |
| After about 100 customers  | paid server about US$7 a month; Neon paid from about US$5 a month |
