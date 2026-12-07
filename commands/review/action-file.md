---
description: Record an action against the current review item's file, then run /review:next.
---

# Record a file action

Every argument is the action. The file is the file of the current item, the last checked entry.

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with no argument. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the entry and its checklist file.
3. Read the checklist above the entry: the entry sits under a `## \`<path>\`` heading. Add `- Action: <action>` at the first column, directly after that section's `Summary:` line, or after the heading when the section has no summary. When the section already has `- Action:` or `- Actioned:` lines, add the new one after them. Keep every other line as it is. Use Edit.
4. Answer in one line: `File action recorded for <repo>/<path>: <action>`.
5. Then run the `/review:next` command, as if the human had typed it.
