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
