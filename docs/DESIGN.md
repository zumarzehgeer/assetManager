# Design system

How Asset Manager looks, reads and behaves. Code lives in `apps/mobile/src/theme` (tokens) and
`apps/mobile/src/ui` (components; see [ARCHITECTURE.md](ARCHITECTURE.md)). Open **More → Design system** in a development build to see
every piece in both themes.

## 1. The brief

|                         |                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Subject**             | A personal ledger of what you earn, what you spend and what your assets bring in, in rupees                                            |
| **Question it answers** | "Are my assets paying for my life yet?"                                                                                                |
| **Audience**            | One person in India, often freelance or between jobs, with a few income-producing assets (a rented room, a client retainer, a deposit) |
| **Primary jobs**        | Log an entry in under 5 seconds. Once a month, see how much of the essential costs the assets now cover                                |
| **Platform**            | Android phones, one-handed, often in bright daylight and on mid-range screens                                                          |

## 2. Concept: a ledger written in pen

Indian households and small shops have kept accounts the same way for generations: **blue pen
for money in, red pen for money out, a pencil for estimates, and a highlighter for what needs
attention**. Accountants still describe a loss as being "in the red" because losses were written
in red ink.

The app borrows that vocabulary instead of a generic fintech look. Every colour is a writing tool
with one job, so the colour tells you what kind of number you are looking at:

| Tool             | Means                             | Used for                                                      |
| ---------------- | --------------------------------- | ------------------------------------------------------------- |
| **Blue pen**     | Money in, and the app's own voice | Income, asset income, coverage fill, primary buttons, links   |
| **Red pen**      | Money out                         | Spending, EMIs, asset costs                                   |
| **Pencil**       | An estimate, not a fact           | Approximate loan balances, projected runway, "so far" figures |
| **Highlighter**  | Needs you                         | Entries to confirm, a stale cash balance                      |
| **Ink on paper** | Everything else                   | Text, rules, surfaces                                         |

Blue against red-orange is also the pair that stays distinct for the most common colour-vision
deficiencies (red-green), which green-for-income, red-for-spending does not. Colour is still never
the only signal: amounts of money moving carry `+` or `−` (an entry still to be confirmed, or
skipped, has neither and says so), and estimates carry a `≈` sign (Android cannot draw dotted text underlines).

### The one bold element: the coverage stack

The home screen does not open with four identical stat tiles. It opens with the answer to the
app's question, in words and in one picture:

```
 December 2026                              ‹  ›

 Your assets paid for
 42%                                  (hero, 56)
 of ₹28,500 in essentials

 Rent  ✓ Paid for                        ₹12,000
 ██████████████████████████████████████████████
 Groceries  37%                           ₹7,000
 █████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
 Phone and internet                         ₹600
 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
 ──────────────────────────────────────────────
 Money in                              +₹21,000
 Money out                             −₹16,500
 Left over                              +₹4,500
 ──────────────────────────────────────────────
 Your cash lasts until about August 2027        ← "about": it is a projection
 ▌2 entries to confirm ▐                          ← highlighter
```

Asset income is poured into the essentials **largest bill first**, so a ratio becomes concrete:
"my rented room now pays my rent". This is the only place the app allows itself drama: the fill
animates once when Home opens (skipped when the phone's "remove animations" setting is on).
Everything around it stays quiet.

## 3. Colour

### Light ("paper")

| Token                          | Hex                      | Role                                                              |
| ------------------------------ | ------------------------ | ----------------------------------------------------------------- |
| `bg`                           | `#F3F4F8`                | Paper: screen background, a cool white so it never reads as cream |
| `surface`                      | `#FFFFFF`                | Slips of paper: grouped lists, sheets, the keypad                 |
| `surfaceRaised`                | `#FFFFFF`                | Dialogs                                                           |
| `border`                       | `#DCDFE8`                | Ruled lines between rows (decorative)                             |
| `borderStrong`                 | `#7C829C`                | Boundaries of controls: inputs, switch track, sheet handle        |
| `text`                         | `#1B2240`                | Blue-black ink                                                    |
| `textMuted`                    | `#565E7C`                | Secondary text                                                    |
| `accent` / `positive` / `info` | `#2443B8`                | Blue pen                                                          |
| `onAccent`                     | `#FFFFFF`                | Text on blue pen                                                  |
| `accentSoft`                   | `#E6EBFB`                | Selected chips, unfilled coverage track                           |
| `negative`                     | `#B23F17`                | Red pen                                                           |
| `pencil`                       | `#5F6372`                | Estimates                                                         |
| `highlight`                    | `#FBE28A`                | Highlighter (backgrounds only)                                    |
| `onHighlight`                  | `#1B2240`                | Ink on the highlighter (same in both themes)                      |
| `warning`                      | `#7D5300`                | Text that needs care, when a highlight would be too loud          |
| `overlay`                      | `rgba(27, 34, 64, 0.45)` | Behind sheets and dialogs                                         |

### Dark ("carbon copy")

| Token                          | Hex                  |
| ------------------------------ | -------------------- |
| `bg`                           | `#0F1222`            |
| `surface`                      | `#181C30`            |
| `surfaceRaised`                | `#20253B`            |
| `border`                       | `#2D3352`            |
| `borderStrong`                 | `#737B9E`            |
| `text`                         | `#E9ECF7`            |
| `textMuted`                    | `#A2A9C4`            |
| `accent` / `positive` / `info` | `#93A6FF`            |
| `onAccent`                     | `#0F1222`            |
| `accentSoft`                   | `#222C58`            |
| `negative`                     | `#FF9068`            |
| `pencil`                       | `#A5A9B8`            |
| `highlight`                    | `#E9C25A`            |
| `onHighlight`                  | `#1B2240`            |
| `warning`                      | `#F2CD5C`            |
| `overlay`                      | `rgba(0, 0, 0, 0.6)` |

**Rules**

- Every text colour is at least 4.5:1 on `bg` and `surface` in both themes. Control boundaries and selected states are at least 3:1 (WCAG 1.4.11), which is why inputs use `borderStrong`, not `border`. `apps/mobile/src/theme/contrast.test.ts` checks both; a failing pair fails CI.
- On `highlight`, use only `onHighlight` (dark ink in both themes). A real highlighter stays bright on dark paper, so the dark theme keeps it bright too.
- Blue pen and red pen are for meaning only. Never use red for decoration or for an "alert" that isn't money going out; use the highlighter instead.
- No gradients and no tinted shadows. Elevation is shown by a ruled border or a darker overlay.

## 4. Type

**Anek Latin** (Ek Type, Mumbai; open source, Google Fonts), one family for everything.

Why this face:

- Its digits are slightly narrow, so Indian-grouped amounts such as `₹99,99,99,999` fit on one line at display size.
- It has a properly drawn `₹`, a real minus sign `−` and tabular figures (`tnum`). All three were checked in the font files; several popular alternatives lack the `₹` (Onest, Sora, Instrument Sans, Hanken Grotesk).
- It was designed in India for Indian text, which suits a rupee-first app better than a Swiss grotesk.

Scale (a roughly 1.25 ratio; line heights on a 4-point grid):

| Variant   | Size / line | Weight | Tracking | Use                                                 |
| --------- | ----------- | ------ | -------- | --------------------------------------------------- |
| `hero`    | 56 / 60     | 600    | −1.5     | The one number a screen exists for (the coverage %) |
| `display` | 40 / 44     | 600    | −0.8     | Amount being typed; big totals                      |
| `title`   | 26 / 32     | 600    | −0.3     | Screen titles, tile values                          |
| `heading` | 20 / 26     | 600    | 0        | Section headings, sheet titles                      |
| `body`    | 16 / 24     | 400    | 0        | Everything else                                     |
| `label`   | 14 / 20     | 500    | 0        | Buttons, field labels, row amounts                  |
| `caption` | 13 / 18     | 400    | 0        | Supporting lines; never smaller than 13             |

**Rules**

- Every amount uses tabular figures so columns of numbers line up.
- In `display` and `hero` amounts, paise are set at 60% size in `textMuted`: `₹1,24,500.50`. The rupees are what you read; paise are detail.
- Sentence case everywhere. No all-caps labels, no letter-spaced eyebrows above headings.
- Keep lines under about 60 characters; on a phone that happens naturally with 16 px side margins.
- Text stays left-aligned. Amounts in rows are right-aligned so they line up.
- Large type grows with the phone's font size, but capped: `hero` at 125%, `display` 130%, `title` 150%. Body text is never capped.
- On Android, font padding is turned off (`includeFontPadding: false`): Anek Latin's tall vertical metrics otherwise push text low in buttons and rows.

## 5. Space, shape and layout

**Spacing (4-point):** `xs` 4 · `sm` 8 · `md` 12 · `lg` 16 · `xl` 24 · `xxl` 32 · `xxxl` 48.
Screen side margin is `lg` (16). Space between sections is `xxl` (32).

**Radius follows hierarchy,** not one value for everything:

| Token     | Value | Used on                                |
| --------- | ----- | -------------------------------------- |
| `control` | 10    | Buttons, inputs, keypad keys, segments |
| `card`    | 16    | Grouped lists and slips                |
| `sheet`   | 28    | Bottom sheets, dialogs                 |
| `full`    | 999   | Chips, the FAB, progress tracks        |

**Layout principles**

1. **Lists, not tiles.** Related numbers sit as rows on one slip of paper with ruled lines, the way a ledger does. Tiles (`StatTile`) are only for two side-by-side numbers that are compared.
2. **Numbers first.** The number a screen exists for is the largest thing on it, near the top. Supporting amounts are `body` size, right-aligned; never smaller than the label beside them.
3. **One thumb.** Primary actions sit in the bottom half. The **+** button sits bottom-right on every tab.
4. **Slips on paper.** Screens are `bg`; grouped content sits on `surface` slips with `card` radius and a 1 px `border`. No shadows except on the FAB.

## 6. Components

| Component                               | Notes                                                                                                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Text`                                  | Variants from the scale above                                                                                                                                                                   |
| `Money`                                 | `kind`: `income` (blue, `+`), `expense` (red, `−`), `net` (sign from value), `plain`. `estimate` renders in pencil with a `≈` prefix and is read as "about". Paise are smaller at display sizes |
| `CoverageStack`                         | The home hero: essentials filled by asset income, largest first, with "Paid for" on covered rows                                                                                                |
| `LedgerRow`                             | Label left, amount right, ruled line under; the building block of every total                                                                                                                   |
| `Highlight`                             | Highlighter background for "needs you" items; tappable                                                                                                                                          |
| `Button`                                | `primary` (blue pen), `secondary` (outlined), `ghost`, `destructive` (red pen outline)                                                                                                          |
| `AmountForm`                            | The keypad with one save button, for balances and budgets                                                                                                                                       |
| `BarCompare`                            | Paired horizontal bars with the amount at the end of each, built from plain views                                                                                                               |
| `MonthField`                            | A month of any year: a year stepper and twelve chips, for a loan's last payment                                                                                                                 |
| `AmountKeypad`                          | Keys on a slip, display at `display` size, paise muted                                                                                                                                          |
| `CategoryGrid`, `Chip`, `MonthSwitcher` | Selection uses blue pen on `accentSoft` with a blue outline                                                                                                                                     |
| `SegmentedControl`                      | The selected segment is filled with blue pen (`onAccent` text): a choice like Expense or Income must be unmistakable                                                                            |
| `DateField`                             | "Today" and "Yesterday" in one tap, any earlier day from a calendar. Future days can't be picked                                                                                                |
| `SwipeRow`                              | Swipe left on a row to delete it, always followed by Undo. The row offers the same as a screen reader action                                                                                    |
| `ProgressBar`                           | Thin, `full` radius, blue pen on `accentSoft`                                                                                                                                                   |
| `Sheet`                                 | Drag the handle down, tap outside or press Back to close. At most 92% of the screen high                                                                                                        |
| `ConfirmDialog`, `Toast`                | Toast is ink-on-paper inverted, with an Undo action in the soft accent. It sits above the + button, never on it                                                                                 |
| `Badge`                                 | Outlined; never filled with red                                                                                                                                                                 |
| `AmountField`                           | A typed rupee amount, with ₹ and Indian grouping as you type                                                                                                                                    |
| `CoachMark`                             | One tip pointing at one real control, with the rest of the screen dimmed. Short tours only, always skippable                                                                                    |
| `Loading`                               | A spinner, only if a read takes long enough to notice                                                                                                                                           |
| `EmptyState`, `ErrorScreen`             | An instruction, not a mood                                                                                                                                                                      |

Icons: Lucide, 1.75 stroke, 20 px in rows, 22 px in the tab bar.

**Tab bar.** The selected tab is blue **and** sits on a soft pill (`accentSoft`) with a slightly heavier stroke, so colour is never the only sign of where you are.

### States

| State                                              | How it looks                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| Pressed (rows, keys, icon buttons, category tiles) | Background turns `accentSoft`                                        |
| Pressed (filled buttons, chips, FAB, highlighter)  | Opacity 85%                                                          |
| Disabled                                           | Opacity 50%, and `accessibilityState.disabled` set                   |
| Loading                                            | The button keeps its size and shows a spinner in place of the label  |
| Focused input                                      | 2 px `accent` border                                                 |
| Error                                              | `negative` border and a caption under the field saying how to fix it |

### Empty states

Every screen's empty state is an instruction with one action, written for that screen. Home with
no essentials asks you to choose them; with essentials but no asset income it shows 0% and says
what fills the bills. It never shows a blank chart.

## 7. Charts

Charts follow the same pens, so they need no legend for meaning:

- **This month** in blue pen (income) or red pen (spending); **last month** in `pencil` beside it.
- Bars only: categories compared, months compared. No pies, no 3D, no gradients.
- Every bar has its amount written at its end; the chart is never the only place a number appears.
- Axes in `caption` size and `textMuted`. Large axis values may be shortened to lakh and crore (`₹1.2 L`, `₹3 Cr`); amounts in lists and rows are never shortened.

## 8. Numbers and dates

- Amounts: Indian grouping (`₹1,00,000`), paise only when not zero, the real minus sign `−`.
- Percentages: whole numbers, rounded **down** for coverage so 99.6% never claims 100%. An asset's yield keeps one decimal, where 6.5% and 7% differ.
- Dates: `6 Dec 2026` in rows, `December 2026` for months, "Today" and "Yesterday" for the last two days.

## 9. Haptics

Light and rare, so they still mean something:

- A selection tick on each keypad press that changes the amount. A refused key (a tenth digit, a third decimal) gives no tick, so you can feel that it did nothing.
- A firmer tap when a long-press clears the amount.
- Nothing on ordinary navigation.

## 10. Motion

- Responses to touch: 150–250 ms, ease-out. Sheets slide, dialogs fade, toasts fade.
- One ambient moment: the coverage stack fills when Home opens. It waits until the phone's animation setting has been read, so it never plays for someone who turned animations off.
- All of it is skipped when the phone's "remove animations" setting is on (`useReduceMotion`).

## 11. Writing

- Say what the number means: "Your assets paid for 42% of your essentials", not "Freedom ratio: 0.42". The term "freedom ratio" appears only in explanations.
- Buttons name the action and the result keeps the name: **Save entry** → "Entry saved". **Delete** → "Entry deleted · Undo".
- Estimates say so: "about ₹1,84,000 left", "cash lasts until about August 2027".
- Errors say what happened and what to do; they don't apologise. Empty screens tell you the first step.
- No guilt words ("overspent", "bad month"). Describe; don't judge. The app never recommends investments.

## 12. Accessibility

- Touch targets at least 48 dp.
- WCAG AA contrast, tested in CI.
- Every icon-only button has a label; amounts are read as words ("minus 450 rupees 50 paise"), including the amount being typed on the keypad.
- When a block is read as one item (the coverage summary), its label says everything the block shows, including notes like "with ₹1,000 to spare".
- Disabled controls say so to screen readers (`accessibilityState.disabled`), not only by looking faded.
- Control boundaries and selected states at least 3:1 (WCAG 1.4.11), tested in CI.
- Layouts survive 130% font scaling; the keypad and segments grow rather than clip.
- "Remove animations" is respected everywhere.

## 13. App icon and splash

The mark is the coverage stack itself: three bills of different sizes, largest first. The first is
paid for and ticked, the second partly filled, the third still empty. White on blue pen for the
launcher icon (with a monochrome version for Android's themed icons); blue pen on paper for the
light splash screen and soft blue on carbon for the dark one. The source is drawn in code, so it
can be regenerated at any size.

## 14. What was rejected, and why

The first pass was reviewed against the look a generic finance app would get. Changes made:

| First idea                              | Why it was dropped                                                                                       | Replaced with                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Green for income, red for spending      | The default for every fintech app, and the worst pair for red-green colour blindness (about 1 in 12 men) | Blue pen and red pen, from ledger practice          |
| Inter                                   | The default UI face; nothing about it says rupees                                                        | Anek Latin, designed in India, narrow digits        |
| Home as four equal stat tiles           | The "SaaS card kit"; every number shouts equally                                                         | One hero answer plus a ledger of supporting rows    |
| One radius on everything                | Flattens hierarchy                                                                                       | Radius by role: control 10, card 16, sheet 28       |
| Soft grey shadows under cards           | Decoration, and muddy in dark mode                                                                       | Ruled borders on paper; shadow only on the FAB      |
| Near-black dark mode with a neon accent | A known template look                                                                                    | "Carbon copy": deep blue-black with a soft blue pen |
| Three plain bars as the app icon        | Read as a "menu" icon                                                                                    | Bills of different lengths with a tick: "paid for"  |

## 15. Research notes

- **Contrast and colour blindness.** WCAG AA needs 4.5:1 for body text. Finance apps that relied on red/green have added colour-blind modes after complaints: Futubull introduced a pink-green alternative, FxPro an orange-green mode, and Copilot Money deuteranopia-friendly chart colours. Designing blue/red-orange from the start avoids needing a setting.
- **Trust and calm.** Indian fintech is moving from flashy visuals to calmer layouts, and users equate ease of use with trust (Groww's plain green-and-black is often praised for this). This system keeps one expressive element and keeps everything else quiet.
- **Legibility over style.** Fintech type guides agree that amounts must be legible first: tabular, lining figures and no decorative faces for numbers.
- **Material 3 on Android.** Touch targets of 48 dp, a display / headline / title / body / label type scale, and a custom colour scheme as the fallback when dynamic colour is not used. This app keeps its own colours (they carry meaning) rather than taking dynamic colour from the wallpaper.

Sources: [Android developer story: Futubull](https://developer.android.com/stories/apps/futu) ·
[FxPro colour accessibility](https://fxpro.com/amp/en/press-releases/fxpro-launches-new-colour-accessibility-feature.amp.html) ·
[Copilot Money: accessible charting](https://www.copilot.money/dispatch/accessible-charting) ·
[The rise of quiet finance](https://www.billcut.com/blogs/the-rise-of-quiet-finance-minimalist-app-design) ·
[Groww app review](https://www.yellowslice.in/blog/groww-app-review) ·
[Font strategies for fintech](https://www.telerik.com/blogs/font-strategies-fintech-websites-apps) ·
[Best free fonts for numbers](https://invisionapp.com/inside-design/best-free-fonts-for-numbers) ·
[Material 3 in Compose](https://developer.android.com/develop/ui/compose/designsystems/material3)

## 16. Known gaps

- **Keyboard.** Sheets and screens move above it (`KeyboardAvoidingView`). Not yet checked on a real phone, where Android edge-to-edge could change the result.
- **Android ripple.** Pressed states use colour and opacity, not the native ripple, because the ripple ignores rounded corners without extra wrapping. Revisit if presses feel flat on the phone.
- **Font scaling at 200%.** Checked by reasoning, not on a device. Test with the phone's largest font size before launch.
- **Toast position off the tabs.** Toasts always leave room for the tab bar and the + button, so on screens without them (Settings, forms) they sit a little high. Make the offset follow the screen if it looks odd.
