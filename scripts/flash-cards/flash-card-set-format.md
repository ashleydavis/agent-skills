# Flash card set format

A flash card set is a directory holding one markdown file, `cards.md`. The file is readable as a normal markdown page: each card is a heading and a description. Each card's schedule sits in an HTML comment under its heading, so it stays hidden when the page is rendered.

The `/flash:*` commands and the scripts in this directory read and write this file. It can also be edited in a text editor. Run `check-flash-card-set.sh <set-directory>` after editing to find mistakes.

## Example

```markdown
# Arkose architecture

<!-- flash-card-set: version=1 new-per-day=10 current=card-beta mode=review -->

Components and concepts of the Arkose system.

## Card Alpha

<!-- card: id=card-alpha due=2026-12-31 interval=5 ease=235 reps=2 lapses=0 seen=2026-12-22 last=2026-12-26 prev=2026-12-26,4,250,1,0,2026-12-22,2026-12-22 -->

The recorded description. Any markdown, over as many lines as needed.

## Card Beta

<!-- card: id=card-beta due=- interval=0 ease=250 reps=0 lapses=0 seen=- last=- prev=- -->

A card that has never been shown.
```

## Layout of cards.md

1. `# <title>`: the set's title, on the first line.
2. The set line, a comment starting `<!-- flash-card-set: `. There is exactly one.
3. Optionally, a description of the set.
4. One section per card:
   - `## <card title>`: the card's title, shown as the question. A title cannot contain a tab.
   - The card line, a comment starting `<!-- card: `. Only blank lines may come between the heading and the card line.
   - The card's description: the answer. It runs to the next `## ` heading or the end of the file. It can hold any markdown except a line starting with `## `, which would start another card.

Each comment holds `name=value` fields separated by single spaces and ends with ` -->`. Values contain no spaces. Dates are `YYYY-MM-DD` in the local time zone.

## Set line fields

| Field | Value | What it is for |
|---|---|---|
| `version` | `1` | The version of this format. |
| `new-per-day` | Whole number | How many cards never seen before can be shown each day. More new cards a day means more reviews on the days after. |
| `current` | Card id, or `-` | The card shown last. `/flash:revise` and grading act on it. |
| `mode` | `relearn`, `review`, `new`, `practice` or `-` | Why the current card was picked. A `practice` card is graded without changing its schedule. |

## Card line fields

| Field | Value | What it is for |
|---|---|---|
| `id` | Lower case letters, digits and hyphens | Identifies the card. Made from the title when the card is added and kept when the title is revised. Unique in the set. |
| `due` | Date, or `-` | The day the card is next shown. `-` for a card never seen. |
| `interval` | Whole number of days | Days between the last showing and `due`. `0` means the card is new or was forgotten and is shown again the same day. |
| `ease` | Whole number, a percentage | How much the interval grows after a `good` grade: 250 means it is multiplied by 2.5. Starts at 250, never below 130. |
| `reps` | Whole number | How many times the card has been graded. |
| `lapses` | Whole number | How many times the card was forgotten after it had an interval. At 8 the card is a leech: it keeps being forgotten, and it is worth rewriting. |
| `seen` | Date, or `-` | The day the card was first shown. `-` marks a card never seen. Used to count new cards shown today. |
| `last` | Date, or `-` | The day the card was last graded. |
| `prev` | Seven values joined by commas, or `-` | `due,interval,ease,reps,lapses,seen,last` from before the last grade, so that grade can be replaced. |

## How cards are scheduled

The schedule is a simplified form of the SM-2 schedule that Anki uses by default. Each showing ends with one of four grades.

| Grade | Meaning | New or forgotten card (interval 0) | Card with an interval |
|---|---|---|---|
| `again` | Not recalled. | Shown again today. | Counts a lapse. Interval goes to 0, so it is shown again today. Ease falls by 20. |
| `hard` | Recalled with serious difficulty. | Due in 1 day. | Interval times 1.2. Ease falls by 15. |
| `good` | Recalled with some effort. | Due in 1 day. | Interval times ease. |
| `easy` | Recalled without effort. | Due in 4 days. | Interval times ease times 1.3. Ease rises by 15. |

Every grade except `again` makes the interval at least one day longer than it was. Intervals stop growing at 36500 days, Anki's maximum.

## How a card is picked

`pick-flash-card.sh` takes the first group below that has a card in it and picks from that group at random. It avoids the card shown last when the group holds another.

1. Relearn: cards forgotten earlier and due again today.
2. Review: cards with an interval whose due date is today or earlier.
3. New: cards never seen, while fewer than `new-per-day` cards were first seen today.
4. Practice: any card, when no card is due. Practice leaves the schedule unchanged.

## Differences from Anki

Anki's learning steps repeat a card within minutes. Here a card graded `again` goes back into the day's pile and comes up again in the same session. Anki also suspends leeches and adds random spread to due dates. This format only flags leeches in `list-flash-cards.sh` and after grading.
