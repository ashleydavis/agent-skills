---
description: Skip the current review item's package or app, so /review:next and /review:show leave its entries alone.
---

# Skip a package

Work only in the checkout you are in. The item and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with no argument. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the checklist file.
3. Read the top of the checklist: the `# <repo>/<package>` heading and its `Summary:` line. If the file already has a `- Skipped` line, say it is already skipped and stop. Otherwise add `- Skipped` at the first column, directly after the summary line, or after the heading when there is no summary, and after any existing package `- Action:`, `- Actioned:` or `- Action needs more detail:` lines. Keep every other line as it is. Use Edit.
4. Answer in one line: `Package skipped: <repo>/<package>`.
