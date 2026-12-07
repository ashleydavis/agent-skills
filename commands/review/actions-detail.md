---
description: Walk through the actions that need more detail, show each item, and interview the human to get the missing detail.
---

# Fill in actions that need more detail

Work only in the checkout you are in. Do not read or change another worktree, branch or repository.

1. Run `bun ~/agent-skills/review/list-actions.ts --needs-detail`. If it reports `No actions need more detail.`, say so and stop.
2. Take one action at a time. For an item, run `bun ~/agent-skills/review/show-review.ts <id>` and show its full block. For a file or package, show its heading, its summary and the actions stored there.
3. Say what detail is missing and ask the human the questions that make the action resolvable: what to change, where to change it and what result is expected. Ask one action's questions at a time and wait for the answer.
4. When the answer gives enough detail, change the stored line from `- Action needs more detail: <text>` back to `- Action: <text with the answer>`, or from `  - Action needs more detail: <text>` to `  - Action: <text with the answer>` for an item. Keep the human's meaning.
5. Continue with the next action until none remain. At the end say how many actions were updated.
