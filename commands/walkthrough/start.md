---
description: Start a walkthrough of a list, one item at a time. The topic names a list in a file or a list to generate.
argument-hint: [<the-topic>]
---

Start a walkthrough of: `$ARGUMENTS`

Read `~/agent-config/rules/walkthroughs.md` first and follow it for the rest of the walkthrough.

1. **Get the topic.** If nothing is given after the command, ask "What would you like to walk through?" and nothing else. Wait for the answer.
2. **Find or build the list.** When the topic names a markdown file that holds the list, read that file. Otherwise generate the list from the topic. Save nothing yet.
3. **Replace any walkthrough in progress** in this conversation with this one.
4. **Show the first item**, with the item count, in the format under "Showing an item" in the walkthrough rules, ending with the `Type:` list of shortcuts. Then stop and wait.
5. **Write marks to the list alone.** `a`, `r` and `d` change the list and nothing else: never the code or docs an item is about, even when the item is a decision awaiting approval. Change those only when the human asks for that change. When a mark comes and the list is not saved yet, make the list file without asking.
6. **Approve an item only when the human types `a` or "approved".** Never take any other reply as approval, even an instruction to do what the item proposes.
