# UX improvements

Ideas to make Asset Manager quicker and clearer to use. They come from reading the screens' code,
not from watching the app on a phone, so check each one on your phone before we build it.

**Size:** S is a small change, M a screen's worth, L several screens.

## Do first: daily logging

These affect what you do every day. If logging feels slow, it stops happening.

| #   | What gets in the way                                                                                                                         | Change                                                                             | Size |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---- |
| 1   | In Quick add, the categories come after the keypad, note and date. Tapping a category is what saves, and you may have to scroll to reach it. | Put categories right under the keypad. Fold note and date into one small row.      | M    |
| 2   | "Type an amount first" appears near the keypad, which can be off screen when you have scrolled down to a category.                           | Show the message next to the categories too, or keep the amount pinned at the top. | S    |
| 3   | A purchase you make often still needs the amount, the category and sometimes the same note.                                                  | Tap one of "Last entries" to fill the form with it.                                | S    |
| 4   | A month with nothing in it says "Tap + to add" but has no button of its own.                                                                 | Add an "Add entry" button that opens Quick add.                                    | S    |
| 5   | On Entries, the month, two rows of filters, the comparison button and search all sit above the list.                                         | Put search and category filters behind one button.                                 | M    |

## Then: understanding the numbers

| #   | What gets in the way                                                                                        | Change                                                                   | Size |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---- |
| 6   | Onboarding never asks about assets, so Home's main answer starts at 0% and the app's point is easy to miss. | Add an optional "What earns you money?" step, or a clear prompt on Home. | M    |
| 7   | "Money in" and "Money out" on Home can't be tapped.                                                         | Tapping one opens Entries for that month, already filtered.              | S    |
| 8   | An essential on Home can't be tapped either.                                                                | Open its amount, or this month's entries for it.                         | S    |
| 9   | "Essentials", "reliable income", "runway" and "yield" are never explained where they appear.                | One line of plain explanation on first sight of each.                    | S    |
| 10  | Runway, Essentials and Liabilities are under More, though they drive the Home figures.                      | Link to them from the figures on Home.                                   | M    |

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

## Your notes from the phone

Write what annoyed you, in any words. No amounts: this file is in a public repo.

- [ ]
- [ ]
- [ ]
