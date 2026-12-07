---
description: Fix the failed findings of the current review item, run its tests and record the new review as revised.
---

# Fix the current review item

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

This command is the human's explicit request to change the code now. Change only what the failed findings name.

Fix the item in its own language only. A Zig item uses the Zig rules and its Zig tests, and a TypeScript item uses the TypeScript rules and its TypeScript tests. Do not mention or change another language.

Each entry has findings marked `✅` or `❌`. This command fixes the `❌` points in the code, runs the tests that cover it, re-reviews it and stores the new findings, ticking `Revised`. It never ticks `Approved`.

1. Run `bun ~/agent-skills/review/show-review.ts` with no argument, or with the ID the human gave. If it reports no item, say so and stop. If it prints `Findings: none yet.`, say the item has no review to fix and stop.
2. Note the ID on the block's second line, after the ` · `. Grep it in `docs/review/` to find the entry and its checklist file.
3. Read the source file at the printed line range and the file's header comment. List the findings marked `❌`. If there are none, say the item has nothing to fix and stop.
4. Fix every `❌` point in the code:
   - Comments: add or correct the comment so it says what the declaration is and why.
   - Naming: rename it at every use, following the naming rules.
   - Assertions: add assertions for arguments, results, preconditions and postconditions, one per condition.
   - Tests: add or extend the unit tests so they cover every branch and error path the finding names.
   - Coding rules: correct each breach the finding names.
   - Memory: free every allocation on every path, from the allocator it came from.
   - Size: split the declaration into smaller functions or types when it does more than one job.
   Judge only by the global rule files and the project's own rules. Never cite what other code does as a reason.
5. Run the tests that cover the declaration. Use the commands the repository's `CLAUDE.md` names, through `mise` when the repository has a `mise.toml`. Do not continue until they pass. If you cannot run them, say what you tried and stop.
6. Re-review the declaration against the same seven points and write the nine findings again, with `✓` or `✗` before the responsibility and each point.
7. Update the checklist entry:
   - If the declaration was renamed, run `bun ~/agent-skills/review/update-checklist.ts`, then Grep the new name in the same file section. Use the new entry line and its new ID.
   - Replace the nine stored findings with the new ones, and keep any `  - Action: <text>` lines that are stored under the entry. Change `  - [ ] Revised` to `  - [x] Revised`. Keep `Reviewed` ticked, and tick it if the update created the entry again. Never tick `Approved`.
8. Run `bun ~/agent-skills/review/show-review.ts <id>` and copy its output into your reply as plain text, not inside a code block, exactly as printed, keeping every space and line break. Do not re-wrap or summarise it.
