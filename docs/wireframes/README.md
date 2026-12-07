# Wireframes (version 1)

Low-fidelity layouts for every version 1 screen. They fix **what goes where and in what order**,
not colours or exact sizes (those live in `apps/mobile/src/theme/tokens.ts`). All amounts are made up.

Rules every screen follows:

- The amount is always the biggest thing on the screen.
- Primary actions sit in the bottom half, within thumb reach.
- The **+** button opens Quick add from every tab.
- Spending shows as `−₹`, income as `+₹`. Colour is never the only signal.

---

## Navigation

```
┌──────────────────────────────┐
│ Screen title                 │
│                              │
│          (screen)            │
│                              │
│                         (+)  │  ← Quick add, on every tab
├──────────────────────────────┤
│  Home   Entries  Assets  More│
└──────────────────────────────┘
More → Essentials · Liabilities · Runway · Recurring · Categories · Settings
```

## Onboarding (3 steps)

```
 Step 1 of 3                     Step 2 of 3                     Step 3 of 3
┌──────────────────────────┐   ┌──────────────────────────┐   ┌──────────────────────────┐
│ Which costs can't you    │   │ How much cash and bank   │   │ Lock the app?            │
│ cut?                     │   │ balance do you have?     │   │                          │
│                          │   │                          │   │ Ask for your fingerprint │
│ [✓ Rent] [✓ Groceries]   │   │       ₹2,40,000          │   │ when the app opens.      │
│ [✓ Electricity] [Health] │   │  ┌───┬───┬───┐           │   │                          │
│ [✓ Phone] [Transport]    │   │  │ 1 │ 2 │ 3 │ ...       │   │ [ Turn on lock ]         │
│                          │   │  └───┴───┴───┘           │   │                          │
│ [ Next ]                 │   │ [ Next ]   Skip          │   │ [ Start ]   Not now      │
└──────────────────────────┘   └──────────────────────────┘   └──────────────────────────┘
```

## Quick add (sheet)

```
┌──────────────────────────────┐
│            ───               │
│ [Expense][Income][Cost][EMI] │  ← kind, Expense by default
│                              │
│ ₹450.50                  ⌫   │  ← display size; long-press ⌫ clears
│ ┌──────┬──────┬──────┐       │
│ │  1   │  2   │  3   │       │
│ │  4   │  5   │  6   │       │
│ │  7   │  8   │  9   │       │
│ │  00  │  0   │  .   │       │
│ └──────┴──────┴──────┘       │
│ Note (optional)    Today ▾   │
│ ┌────┐┌────┐┌────┐┌────┐     │
│ │Groc││Rent││Elec││Food│ ... │  ← tap one to SAVE (recent first)
│ └────┘└────┘└────┘└────┘     │
│ Last 5: −₹450 Groceries …    │
└──────────────────────────────┘
After saving: toast "Expense saved · Undo"
```

## Home

```
┌──────────────────────────────┐
│ ‹  December 2026  ›          │
│ ┌─────────────┐┌───────────┐ │
│ │ Income      ││ Spending  │ │
│ │ +₹21,000    ││ −₹16,500  │ │
│ └─────────────┘└───────────┘ │
│ ┌─────────────┐┌───────────┐ │
│ │ Net         ││ Runway    │ │
│ │ +₹4,500     ││ Aug 2027  │ │
│ └─────────────┘└───────────┘ │
│ Freedom ratio (so far)  42%  │
│ ████████░░░░░░░░░░░          │
│ Last month: 38%              │
│                              │
│ To confirm (2)               │
│ Rent  −₹12,000   [✓] [Skip]  │
│ Salary +₹50,000  [✓] [Skip]  │
│                              │
│ ⚠ Update your balance (35d)  │
└──────────────────────────────┘
```

## Entries

```
┌──────────────────────────────┐
│ ‹ Dec 2026 ›  [All kinds ▾]  │
│ [Groceries ×]  🔍 Search     │
│ Spending by category         │
│ Groceries  ████████ / ███    │  ← this month vs last
│ Rent       ██████   / ██████ │
│ ─ Today ─────────── −₹1,650  │
│ (o) Groceries      −₹450.50  │
│ (o) Eating out     −₹1,200   │
│ ─ Yesterday ─────── +₹15,000 │
│ (o) Client A      +₹15,000   │  ← swipe left to delete (Undo)
└──────────────────────────────┘
```

## Entry edit

```
┌──────────────────────────────┐
│ ← Edit entry          🗑      │
│ [Expense][Income][Cost][EMI] │
│ ₹450.50                      │
│ Category      Groceries ›    │
│ Date          6 Dec 2026 ›   │
│ Note          ____________   │
│ [ Repeat monthly ]           │
│ [ Save ]                     │
└──────────────────────────────┘
```

## Essentials

```
┌──────────────────────────────┐
│ Monthly essential cost       │
│ ₹28,500                      │
│ ──────────────────────────── │
│ Rent         [on]            │
│   Budget ₹12,000 · Avg ₹12,000│
│ Groceries    [on]            │
│   Budget ₹6,000 · Avg ₹7,100 │  ← larger one counts
│ Eating out   [off]           │
└──────────────────────────────┘
```

## Assets (list) and Asset detail

```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ Ranked by 12-month net       │   │ ← Rented room          ✎     │
│ 1 Rented room   +₹72,000     │   │ This month   +₹6,000         │
│   This month +₹6,000 · 7.2%  │   │ Yield        7.2% a year     │
│ 2 Client A      +₹60,000     │   │ Payback      ████░░ 64%      │
│   This month +₹15,000 · n/a  │   │   ~18 months left            │
│ 3 Laptop        −₹2,000      │   │ Income vs cost (12 months)   │
│   Not enough data            │   │ ▇ ▇ ▆ ▇ ▅ ▇ ▇ ▆ ▇ ▇ ▇ ▇      │
│                              │   │ [ Add income ] [ Add cost ]  │
│ [ Add asset ]                │   │ Entries …                    │
└──────────────────────────────┘   └──────────────────────────────┘
Add asset: name, type, value?, purchase cost?, acquired on?
→ "Also record the ₹X purchase as spending on <date>?"
```

## Liabilities

```
┌──────────────────────────────┐
│ Monthly outgo    ₹8,400      │
│ Car loan                     │
│   ₹6,200/month · ~₹1,84,000 left (approx.) │
│   [ Log payment ] [ Correct balance ]      │
│ Phone EMI                    │
│   ₹2,200/month · ends Mar 2027             │
│ [ Add loan or EMI ]          │
└──────────────────────────────┘
```

## Runway

```
┌──────────────────────────────┐
│ Your money lasts until       │
│ August 2027                  │  ← essentials only (main figure)
│ 8.4 months                   │
│ At full spending: May 2027   │
│ ─ How this is worked out ─── │
│ Cash and bank     ₹2,40,000  │
│ Essentials       −₹28,500/mo │
│ Loans and EMIs   −₹8,400/mo  │
│ Reliable income  +₹8,000/mo  │
│ [ Update balance ]           │
└──────────────────────────────┘
```

## Recurring

```
┌──────────────────────────────┐
│ Rent          −₹12,000       │
│   Monthly on the 1st · next 1 Jan │
│ Salary        +₹50,000  [Reliable] │
│   Monthly on the last day    │
│ Netflix       −₹649  [Paused]│
│ (Create from any entry: "Repeat monthly") │
└──────────────────────────────┘
```

## Settings

```
┌──────────────────────────────┐
│ Appearance   System ▾        │
│ App lock     [off]           │
│ Categories   ›               │
│ Export data (CSV)  ›         │
│ ─ Account ─────────────────  │
│ Sign in to sync and back up ›│
│ Last synced: never           │
│ ─ About ───────────────────  │
│ Privacy policy ›             │
│ Support email ›              │
│ Delete account ›             │
└──────────────────────────────┘
```
