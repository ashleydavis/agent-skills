---
description: Add one or more cards to a flash card set.
argument-hint: [<set-directory>] <card title, or what the cards cover>
---

Add flash cards from: `$ARGUMENTS`

Find the set as `set-directory.txt` beside this file lays out. The set format is in `~/agent-skills/scripts/flash-cards/flash-card-set-format.md`.

1. **Work out the cards.** When the human gave a title and a description, that is one card, written as given. When they gave a topic, files or a directory, make one card for each thing worth remembering in it: each component, concept, term or fact a reader would want to recall.
2. **Write each card:**
   - The title is the name of the thing, as its source spells it. It is what the human sees as the question, so it gives nothing of the answer away.
   - The description is the answer: what the thing is and does, in one to four short sentences or bullets, with the facts that tell it apart from similar things. It is short enough to recall from memory.
   - Every fact comes from the human's words or from a source they named. Never add a fact you cannot point to in one of those. Leave out what the sources do not cover.
   - Follow the project's own writing rules where the cards come from a project, such as its `CLAUDE.md`.
3. **Skip duplicates.** List the set's cards first with `bash ~/agent-skills/scripts/flash-cards/list-flash-cards.sh <set-directory> --tsv`, and skip a card whose title is already there.
4. **Add each card:**

   ```bash
   bash ~/agent-skills/scripts/flash-cards/add-flash-card.sh <set-directory> "<title>" <<'CARD'
   <description>
   CARD
   ```

5. **Check the set** with `bash ~/agent-skills/scripts/flash-cards/check-flash-card-set.sh <set-directory>` and fix any problem it prints.
6. **Report** in one line how many cards were added, and list any skipped as duplicates by title.

## Next

Recommend the developer run:
- `/flash:list`: see every card.
- `/flash:random`: start studying.
