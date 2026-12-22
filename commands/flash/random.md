---
description: Study a flash card set. Show a random card's title, take the human's description of it, then show the recorded description, evaluate the answer and schedule the card.
argument-hint: [<set-directory>]
---

Study a flash card set: `$ARGUMENTS`

Find the set as `set-directory.txt` beside this file lays out. The grades and how cards are picked are in `~/agent-skills/scripts/flash-cards/flash-card-set-format.md`.

This starts a study session that runs until the human types `d` or moves on to other work. During the session, `n`, `d`, `dr`, `a`, `h`, `g` and `e` are session commands.

## Showing a card

1. Run `bash ~/agent-skills/scripts/flash-cards/pick-flash-card.sh <set-directory>`.
2. Show the card in this format, and nothing else:

   ```
   ## <title>

   <mode> · <left today> left today

   Describe it.

   Keys: n = next · a = again · h = hard · g = good · e = easy · dr = delete this card · d = done
   ```

   When the mode is `practice`, add the line "No cards are due. This is practice, and the schedule stays as it is."
3. Stop and wait. Do not read the card's description before the human answers, so it cannot leak into the prompt.

## Evaluating an answer

When the human answers, or types `?` or "don't know":

1. Run `bash ~/agent-skills/scripts/flash-cards/show-flash-card.sh <set-directory>` and show the recorded description exactly as written, under the heading "Recorded".
2. Evaluate the answer against the recorded description alone, in up to three bullets: what they got right, what they missed and what they got wrong. Leave out any bullet with nothing in it. Never mark a point wrong because it is missing from the card; when the human adds something the card does not hold, say the card does not cover it.
3. Choose the grade:
   - `again`: the main point is missing or wrong, or they did not know.
   - `hard`: the main point is there, with large gaps or errors.
   - `good`: the main points are right, with small gaps.
   - `easy`: complete and correct.
4. Record it with `bash ~/agent-skills/scripts/flash-cards/grade-flash-card.sh <set-directory> <grade>` and show the line it prints.
5. End with:

   ```
   Keys: n = next · a = again · h = hard · g = good · e = easy · dr = delete this card · d = done · /flash:revise <change> revises this card
   ```

   `a`, `h`, `g` and `e` change the grade. Then stop and wait.

## Session commands

Every card shown, before and after the answer, ends with the `Keys:` line, so the letters are spelled out each time.

- `n`: show the next card, from "Showing a card".
- `a` (again), `h` (hard), `g` (good) or `e` (easy): change the grade with `grade-flash-card.sh <set-directory> <grade> --replace`, show the line it prints, then wait for `n`.
- `dr`: delete the current card with `bash ~/agent-skills/scripts/flash-cards/remove-flash-card.sh <set-directory>`, show the line it prints, then show the next card. Delete without asking: typing `dr` is the request.
- `d`: end the session. Run `bash ~/agent-skills/scripts/flash-cards/list-flash-cards.sh <set-directory>` and show its summary lines only.

## Next

Recommend the developer run:
- `/flash:revise <change>`: change the card just shown.
- `/flash:list`: see the schedule.
