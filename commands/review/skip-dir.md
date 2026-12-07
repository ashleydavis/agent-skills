---
description: Skip the directory of the current review item's file, so /review:next and /review:show leave every file in it alone.
---

# Skip a directory

Work only in the checkout you are in. The item and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/show-review.ts` with no argument. If it reports no item, say so and stop.
2. Take the ID from the block's second line, after the ` · `. Grep it in `docs/review/` to find the checklist file.
3. Take the file path from the block's second line, before the `:` that starts the line range. The directory is everything before the last `/`, for example `packages/api/src`. A file at the repository root has no directory, so say so and stop.
4. If the checklist already has a `- Skipped directory:` line for that directory, say it is already skipped and stop. Otherwise add `- Skipped directory: <directory>` at the first column under the package heading, after the summary and any package `- Action:`, `- Actioned:`, `- Action needs more detail:` or `- Skipped` lines. Keep every other line as it is. Use Edit.
5. Answer in one line: `Directory skipped: <repo>/<directory>`.
