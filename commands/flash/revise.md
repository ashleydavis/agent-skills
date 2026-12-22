---
description: Revise the current flash card, the one shown last, or a card named by its title.
argument-hint: [<card title>] <the change>
---

Revise a flash card: `$ARGUMENTS`

Find the set as `set-directory.txt` beside this file lays out. The set format is in `~/agent-skills/scripts/flash-cards/flash-card-set-format.md`.

1. **Find the card.** It is the set's current card, the one shown last, unless the human named another card by its title. Read it with `bash ~/agent-skills/scripts/flash-cards/show-flash-card.sh <set-directory> [<card-id>]`. When no card is current and none was named, say so in one line and stop.
2. **Make the change** the human asked for, in the card's `##` title and description in `cards.md`, with the Edit tool. When they asked for a change without saying what it is, such as "fix this card", correct what the last evaluation found wrong or missing in the card itself. Every fact added comes from the human's words or a source they named.
3. **Keep the card line as it is.** The id stays the same when the title changes, so `current` still points at the card. Reset the schedule only when the human asks for that, by setting the card line back to `due=- interval=0 ease=250 reps=0 lapses=0 seen=- last=- prev=-` with the same id.
4. **Check the set** with `bash ~/agent-skills/scripts/flash-cards/check-flash-card-set.sh <set-directory>` and fix any problem it prints.
5. **Show the revised card** with `show-flash-card.sh`. When a `/flash:random` session is running, end with its `Keys:` line, so `n` carries on with the session.
