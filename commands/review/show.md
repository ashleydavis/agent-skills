---
description: Show a review item by its ID, or the last checked item when no ID is given.
---

# Show a review item

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read another worktree, branch or repository. The item is one declaration in one language, so do not bring in another language.

This command changes no code. Change code only when the human explicitly asks for that change now, in the message you are answering.

1. If the human gave an ID, run `bun ~/agent-skills/review/show-review.ts <id>`.
2. Otherwise run `bun ~/agent-skills/review/show-review.ts`, which shows the last item whose `Reviewed` box is ticked.
3. Copy the script's output into your reply as plain text, not inside a code block, exactly as printed, keeping every space and line break. Its first line starts at the first column, and no line gets any indentation added. Do not re-wrap, re-indent or summarise it. If the script reports an error, give its message.
