# UX improvements

Ideas to make Asset Manager quicker and clearer to use. They come from reading the screens' code and from published guidance,
not from watching the app on a phone, so check each one on your phone before we build it.

**Size:** S is a small change, M a screen's worth, L several screens.

## Do first: daily logging

Done (items 1 to 5): categories sit right under Quick add's keypad, with date and note
folded into one row; tapping a last entry fills the form; an empty month has an "Add entry"
button; and Entries keeps category filters and search behind one button.

## Then: understanding the numbers

Done (items 6 to 10): Home offers "Add asset" until you have one; "Money in" and "Money out"
open those entries; a bill opens its amount; yield says what it means; and Home links to
Liabilities when you owe something.

## Dead ends

Done (items 18 to 22): search looks through every month; an asset's page lists its entries;
the Home tab counts entries waiting to be confirmed; past months have a "This month" button;
and Quick add's empty lists have a button that takes you to fill them.

## Forms

Done (items 11 to 14): typed amounts show as ₹15,00,000; the day of a repeating entry is one
picker, which says when the first one comes; and the asset page keeps edit, inactive and delete
in a menu.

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
