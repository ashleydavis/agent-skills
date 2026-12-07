---
description: Ignore a file or directory in the review checklists, or remove it from the ignore list.
---

# Ignore a review path

Work only in the checkout you are in. The ignore list and the checklists are in this checkout. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/ignore-path.ts` with the argument the human gave. Without a flag it adds the path to the ignore list and rebuilds the checklists. With `--remove` it takes the path off the list. With `--list` it prints the ignored paths.
2. The path is stored in `docs/review/config.json` under `ignore`. A bare name, such as `scripts`, matches that name anywhere. A path, such as `packages/api/src`, matches from the repository root.
3. Copy the script's output into your reply as it is. Add nothing else. If the script reports an error, give its message.
