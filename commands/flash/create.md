---
description: Create a flash card set, and add cards to it when the human says what the cards should cover.
argument-hint: <set-directory> [<title>] [<what the cards cover>]
---

Create a flash card set from: `$ARGUMENTS`

The set format is in `~/agent-skills/scripts/flash-cards/flash-card-set-format.md`. Read it first.

1. **Get the set directory and title.** The set directory is the path after the command. When no path was given, use one named in the project's `CLAUDE.md` or `AGENTS.md` for a set that does not exist yet; when there is none, ask for the directory in one sentence and wait. The title is the text given for it; when none was given, make it from the directory name, with capital letters where a title has them.
2. **Create the set:**

   ```bash
   bash ~/agent-skills/scripts/flash-cards/create-flash-card-set.sh <set-directory> "<title>" "<description>"
   ```

   The description is one sentence saying what the set covers, when the human said that. Leave it out otherwise. If the set already exists, say so in one line and stop.
3. **Add cards** when the human said what the cards should cover, such as files, a directory or a topic. Follow `add.md` beside this file for every card. Otherwise add none.
4. **Report** in one line: the path of `cards.md` and how many cards it holds.

## Next

Recommend the developer run:
- `/flash:add <title or topic>`: add cards.
- `/flash:random`: start studying.
