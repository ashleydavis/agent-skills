---
description: Mark a review item as skipped, so /review:next and /review:show leave it alone.
---

# Skip a review item

Work only in the checkout you are in. The item and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with the ID when one was given, or with no argument for the current item. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the entry.
3. Read the entry's lines. If `  - [x] Skipped` is already there, say it is already skipped and stop. Otherwise change `  - [ ] Skipped` to `  - [x] Skipped`. Keep every other line as it is. Use Edit.
4. Answer in one line: `Skipped <id>: <name>`.
