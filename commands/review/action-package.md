---
description: Record an action against the current review item's package or app, then run /review:next.
---

# Record a package action

Every argument is the action. The package is the package, app or library of the current item, the last checked entry.

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with no argument. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the checklist file.
3. Read the top of the checklist: the `# <repo>/<package>` heading and its `Summary:` line. Add `- Action: <action>` at the first column, directly after the summary line, or after the heading when there is no summary. When the file already has package `- Action:` or `- Actioned:` lines, add the new one after them. Keep every other line as it is. Use Edit.
4. Answer in one line: `Package action recorded for <repo>/<package>: <action>`.
5. Then run the `/review:next` command, as if the human had typed it.
