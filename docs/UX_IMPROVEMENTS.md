# UX improvements

Ideas to make Asset Manager quicker and clearer to use. They come from reading the screens' code and from published guidance,
not from watching the app on a phone, so check each one on your phone before we build it.

**Size:** S is a small change, M a screen's worth, L several screens.

## Do first: daily logging

These affect what you do every day. If logging feels slow, it stops happening.

| #   | What gets in the way                                                                                                                                       | Change                                                                             | Size |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---- |
| 1   | In Quick add, the categories come after the keypad, note and date. Tapping a category is what saves, and you may have to scroll to reach it.               | Put categories right under the keypad. Fold note and date into one small row.      | M    |
| 2   | "Type an amount first" appears near the keypad, which can be off screen when you have scrolled down to a category.                                         | Show the message next to the categories too, or keep the amount pinned at the top. | S    |
| 3   | A purchase you make often still needs the amount, the category and sometimes the same note.                                                                | Tap one of "Last entries" to fill the form with it.                                | S    |
| 4   | A month with nothing in it on Entries says "Tap + to add" but has no button of its own. + also dates the entry today, so it does not show on a past month. | Add an "Add entry" button that opens Quick add, dated in that month.               | S    |
| 5   | On Entries, the month, two rows of filters, the comparison button and search all sit above the list.                                                       | Put search and category filters behind one button.                                 | M    |

## Then: understanding the numbers

| #   | What gets in the way                                                                                                  | Change                                                                                                                    | Size |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---- |
| 6   | Onboarding never asks about assets, so Home answers 0% until you add one and log what it earns.                       | Add an optional "What earns you money?" step, or a clear prompt on Home.                                                  | M    |
| 7   | "Money in" and "Money out" on Home can't be tapped.                                                                   | Tapping one opens Entries for that month, filtered. "Money out" covers three kinds, so Entries needs a new filter for it. | M    |
| 8   | An essential on Home can't be tapped either.                                                                          | Open its amount, or this month's entries for it.                                                                          | S    |
| 9   | "Yield" is never explained where it appears.                                                                          | One line of plain explanation beside it.                                                                                  | S    |
| 10  | Liabilities is reached only through More, and Essentials too once it is set up. (Runway is already linked from Home.) | Link to them from the figures on Home.                                                                                    | S    |

## Dead ends

Places where you are stuck, or have to know where to go next.

| #   | What gets in the way                                                                                      | Change                                             | Size |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---- |
| 18  | "Search notes" only searches the month on screen.                                                         | Search every month while there is text in the box. | M    |
| 19  | An asset's page charts its months but lists none of the entries, so you can't open or fix one from there. | List its entries under the chart.                  | M    |
| 20  | Entries waiting to be confirmed show only on Home and Recurring.                                          | Put a count on the Home tab.                       | S    |
| 21  | Home and Entries each remember their own month, and neither has a way straight back to this one.          | Add "This month" beside the arrows.                | S    |
| 22  | In Quick add, "Add one on the Assets tab first" and "See More → Liabilities" are only text.               | Make each a button that takes you there.           | S    |

## Forms

| #   | What gets in the way                                                                                                              | Change                                                                           | Size |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---- |
| 11  | Quick add uses the app's keypad, but asset and loan amounts use the phone keyboard and show `1500000` with no grouping.           | Show the amount as ₹15,00,000 while you type.                                    | M    |
| 12  | A repeating entry asks you to type the day of the month, and has a separate switch for the last day.                              | One picker: 1 to 28 and "Last day".                                              | S    |
| 13  | A repeating entry added with a day that has passed this month shows nothing until next month, and doesn't say so before you save. | Show "First one: 5 January" under the day.                                       | S    |
| 14  | The asset page ends in a stack of buttons: add income, add cost, edit, mark inactive, delete.                                     | Keep the two "add" buttons. Move edit, inactive and delete to a menu at the top. | M    |

## Safety and trust

| #   | What gets in the way                                                              | Change                                                         | Size |
| --- | --------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---- |
| 15  | To change your PIN you have to turn the lock off and on again.                    | Add "Change PIN" in Settings.                                  | S    |
| 16  | Anyone holding your unlocked phone can switch the lock off without the PIN.       | Ask for the PIN or fingerprint before turning it off.          | S    |
| 17  | Your phone is the only full copy of your data, and nothing reminds you to export. | Show the last export date, and a gentle reminder after a week. | S    |

## Finding your way around

From published guidance (sources at the end), checked against this app.

What already matches: four tabs, within Android's three to five, all visible with labels
rather than hidden in a menu; one floating button for the main action.

Done with this change: a first-run tour of four short, skippable tips on the real buttons,
offered again under More → How to get around. Guidance warns that long chains of tips are
skipped and forgotten, so it should not grow. Teach anything else where it is used.

| #   | Improvement                                                                                                       | Size |
| --- | ----------------------------------------------------------------------------------------------------------------- | ---- |
| 23  | More is a catch-all: group its rows under "Your numbers" and "App", with one line under each saying what it holds | S    |
| 24  | Watch someone use it without the tour. Where they stall, fix the screen before adding another tip                 | S    |

## Your notes from the phone

Write what annoyed you, in any words. No amounts: this file is in a public repo.

- [ ]
- [ ]
- [ ]

## Sources

- NN/g, [Mobile instructional overlays](https://www.nngroup.com/articles/mobile-instructional-overlay/)
- NN/g, [Mobile app onboarding](https://www.nngroup.com/articles/mobile-app-onboarding/)
- NN/g, [Onboarding tutorials](https://www.nngroup.com/articles/onboarding-tutorials/)
- NN/g, [Hidden navigation hurts UX](https://www.nngroup.com/articles/hamburger-menus/)
- NN/g, [Empty states](https://www.nngroup.com/articles/empty-state-interface-design/)
- Android, [Layout and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns)
