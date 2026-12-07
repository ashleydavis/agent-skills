# Review system user guide

The review system keeps a list of the code in a repository and helps you review it one item at a time. An item is one function or global declaration. The checklists live in the repository, so a review stays with the code.

## Set it up

Run `/review:bootstrap` in the repository.

It does three things:

- creates `docs/review/` and its config file;
- adds a rule to the repository's `CLAUDE.md`: when a reviewed item changes in the code, reset its checklist item to its starting state;
- builds the checklists.

## Review

- `/review:update`: rebuilds the checklists. New code gets an item, removed code loses one, and existing ticks, summaries and review results stay.
- `/review:next`: reviews the next unchecked item.
- `/review:show [id]`: shows an item. Without an ID it shows the last item you checked.
- `/review:fix [id]`: fixes the failed checks, runs the tests and marks the item revised.
- `/review:drop [id]`: removes an item that is used 0 times.
- `/review:skip-item [id]`, `/review:skip-file`, `/review:skip-package`, `/review:skip-dir`: skip an item, a file, a package or a directory.
- `/review:skip-reset`: clears every skip.
- `/review:ignore <path>`: removes a path from the checklists. `--remove` brings it back, and `--list` prints the ignored paths.

When `/review:next` reviews an item, it prints output like this:

```
❌ readState (function)
src/state.zig:12-30 · REP-4A1C9F02
2 issues
Used 6 times.

❌ Single responsibility: Reads the state file and merges it into the cache.
ⓘ  Purpose       Lets the app start with the state it saved.

❌ Comments      No comment says what happens when the file is missing.
✅ Naming        The name reads state, in snake_case.
✅ Assertions    Two assertions cover the path and the result.
❌ Tests         No test covers a missing file.
✅ Coding rules  The function is deterministic.
✅ Memory        The caller owns the returned state.
✅ Size          Nineteen lines, one job.

12 of 200 items completed
a approve · q question · r revise
```

- `✅` means the line passed. `❌` means it failed.
- `2 issues` counts the failed lines.
- `Used 6 times.` counts the item's name in the repository, tests included.
- Reply `a` to approve, `q` to ask a question, or `r` to ask for a change. `Approved` is ticked only after `a`.

The seven checks:

- Comments: they say what the item is and why.
- Naming: the name follows the rules and says what the item is or does.
- Assertions: a function has at least two on average; a type checks its invariants.
- Tests: every branch, error path and early return has a unit test.
- Coding rules: the item follows the global rules and the project's rules.
- Memory: every allocation is freed.
- Size: the item does one job.

A review changes no code. Code changes only when you ask for them now.

## The checklist

One file per package under `<repo>/docs/review/`.

Each file starts with the package summary. Each source file is a section with its own summary. Each item looks like this:

```
- `readState` [REP-4A1C9F02]
  - [x] Reviewed
  - [ ] Revised
  - [ ] Approved
  - [ ] Actioned
  - [ ] Skipped
  - ✓ Comments: Clear.
  - ✗ Tests: Missing file not covered.
  - ✓ Size: One job.
```

The ID names the item. Use it with `/review:show`.

The boxes:

- Reviewed: a review was done.
- Revised: a requested change was made.
- Approved: you accepted the item.
- Actioned: every action on it was taken.
- Skipped: it is left out of the review.

## Actions

- `/review:action-item [id] <action>`, `/review:action-file <action>` and `/review:action-package <action>`: record work to do on an item, a file or a package.
- While an item has an action and is not actioned, `/review:next` leaves it alone.
- `/review:actions-list`: lists the actions not yet taken.
- `/review:actions-resolve`: takes them, one worktree per item, file or package, with up to 10 subagents at a time. Each worktree gets a `REVIEW-ACTIONS.md` saying what changed and why.
- An action that does not say what to change, where and what result to expect is marked `Action needs more detail`.
- `/review:actions-detail`: asks you for that detail.

## Requirements

- Bun.
- Zig, when the repository has Zig files. A repository with a `mise.toml` uses its Zig version. Otherwise `zig` must be on the PATH.
- TypeScript in the repository's `node_modules`, when the repository has TypeScript files.

## Tests for the system

From the agent-skills repository:

```bash
bun test
bun test --coverage
bash ~/agent-skills/review/smoke-tests/run.sh
```

The unit tests use a fake environment for files, processes, the compiler and output. The smoke tests run the real system on a scratch repository.

## Common problems

- The system is not set up: run `/review:bootstrap`.
- TypeScript was not found: run `bun install` in the repository.
- The Zig parser failed: install `mise`, or put `zig` on the PATH.
- An item is missing: its code is gone, and `/review:update` removed it.
