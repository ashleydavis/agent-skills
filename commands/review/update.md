---
description: Create or update this repository's review checklists under docs/review from its source.
---

# Update the review checklists

The checklists live under `docs/review/`, one markdown file per package, app or library. Each function and global declaration gets `Reviewed`, `Revised`, `Approved`, `Actioned` and `Skipped` tick boxes.

1. If the repository is not set up, run `bun ~/agent-skills/review/bootstrap.ts` first. It creates `docs/review/` and adds the review rule to `CLAUDE.md`.
2. Run `bun ~/agent-skills/review/update-checklist.ts` from the repository root.
3. Report the change in one line, from the command's own output.
