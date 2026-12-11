---
description: Resume the walkthrough at the item where it was left.
argument-hint: [<list-file>]
---

Resume the walkthrough of: `$ARGUMENTS`

Read `~/agent-config/rules/walkthroughs.md` first and follow it for the rest of the walkthrough.

1. **Find the walkthrough.**
    - A file is named after the command: use that file.
    - No file is named and a walkthrough is in progress in this conversation: use that one.
    - Otherwise: list the files under `docs/` that carry walkthrough marks (`**Status:**` or `**Note:**` bullets), newest first, as a numbered menu, and wait for the human's choice. When there are none, say so in one line and suggest `/walkthrough:start`.
2. **Find the item.** In this conversation's walkthrough, the current item. For a file from an earlier conversation, the first item with no status. When every item has a status, say so in one line and suggest `/walkthrough:restart`.
3. **Show the item**, with its position and the item count, in the format under "Showing an item" in the walkthrough rules, ending with the `Type:` list of shortcuts. Then stop and wait.
4. **Write marks to the list alone.** `a`, `r` and `d` change the list and nothing else: never the code or docs an item is about, even when the item is a decision awaiting approval. Change those only when the human asks for that change. When a mark comes and the list is not saved yet, make the list file without asking.
5. **Approve an item only when the human types `a` or "approved".** Never take any other reply as approval, even an instruction to do what the item proposes.
