---
description: Take up to 10 pending actions at a time, each in its own worktree and branch, write a summary in each worktree and mark the actions actioned.
---

# Take the pending actions

Work only in the checkout you are in, apart from the worktrees this command creates. Do not read or change another worktree, branch or repository.

This command is the human's explicit request to change the code now, in worktrees, for the recorded actions. Change only what those actions ask for.

1. Run `bun ~/agent-skills/review/list-actions.ts`. If it reports `No actions are pending.`, say so and stop.
2. Read the listed actions. An action has enough detail when it says what to change, where to change it and what result is expected. If an action does not, do not resolve it: change its stored line to `- Action needs more detail: <text>`, or `  - Action needs more detail: <text>` for an item, and leave it out of the batch.
3. Group the remaining actions into targets: one per package, per file and per item. Take them in batches of at most 10 targets.
4. For each target in a batch, start one subagent, and start all the subagents of the batch in one message so they run in parallel. Give each subagent this brief:
   - The repository, the target, its checklist file and its action texts.
   - Create a new worktree and branch in that repository, as the repository's `CLAUDE.md` says. When it says nothing, use `git worktree add -b <branch> .claude/worktrees/<name> <current-branch>` from the repository root.
   - Make the changes the actions ask for in that worktree, judging only by the global rules and the project's rules.
   - Run the tests that cover the changes and report the result.
   - Write `REVIEW-ACTIONS.md` in the worktree root: one entry per action, saying what changed, in which files, and why, with the tests that were run.
   - Do not change the checklist, and do not merge or push.
5. Wait for every subagent in the batch. In this checkout's checklist, mark only the targets whose tests passed: an item ticks `  - [ ] Actioned`; a file or package changes each `- Action: <text>` line it took to `- Actioned: <text>`. Leave a target alone when its tests failed.
6. Repeat from step 2 until no actionable targets remain.
7. Report one line per target: what changed, the tests, the worktree path and the summary file. Then say how many actions were marked as needing more detail: `X actions need more detail before they can be resolved.`
