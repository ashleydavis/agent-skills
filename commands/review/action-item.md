---
description: Record an action against the current review item, then run /review:next.
---

# Record an item action

The arguments are `[id] <action>`. An ID looks like `ZIG-4A1C9F02` or `PHO-4A1C9F02`. When the first argument is not an ID, the item is the current one, the last checked entry, and every argument is the action.

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with the ID when one was given, or with no argument otherwise. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the entry and its checklist file.
3. Read the entry's lines. Add `  - Action: <action>` on its own line, directly after the entry's last stored line: after the last finding, or after `Actioned` when the entry has no findings. When the entry already has an `Action` line, add the new one after it. If `Actioned` is ticked, change it back to `  - [ ] Actioned`, because this action has not been taken. Keep every other line as it is. Use Edit.
4. Answer in one line: `Item action recorded for <id>: <action>`.
5. Then run the `/review:next` command, as if the human had typed it.
