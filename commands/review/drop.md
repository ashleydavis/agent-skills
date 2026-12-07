---
description: Remove an unused review item from the code and from the checklist.
---

# Drop an unused review item

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with the ID when one was given, or with no argument for the current item. If it reports no item, say so and stop.
2. If the block's usage line is not `Used 0 times.`, do not delete anything. Say how many times it is used and where, and stop. This command is only for an item that is unused.
3. Read the source at the printed line range and the comment block directly above it. Remove the declaration and its comment block from the file with Edit. Keep the lines around them intact.
4. Run the tests that cover the file, using the commands the repository's `CLAUDE.md` names, through `mise` when the repository has a `mise.toml`. If a test fails, report it and leave the checklist alone.
5. Run `bun ~/agent-skills/review/update-checklist.ts`. The entry leaves the checklist because its declaration no longer exists.
6. Confirm in one line: `Dropped <id>: <name>.`
