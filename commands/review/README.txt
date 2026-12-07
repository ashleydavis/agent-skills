Review checklists

The commands keep a checklist under <repo>/docs/review, one markdown file per package, app or library, and one entry per function and global declaration. The scripts are in ~/agent-skills/review.

review:bootstrap

Sets up the review system in this repository: docs/review, its config, and the review rule in CLAUDE.md.

Usage: /review:bootstrap

review:update

Creates or updates the checklists from the repository's source.

Usage: /review:update

review:next

Reviews the next unchecked entry, writes the package and file summaries and a finding for each review point into the checklist, prints the findings as a block and waits for a to approve, q for a question or r for a revision.

Usage: /review:next

review:show

Shows a review item by its ID, or the last checked item when no ID is given.

Usage: /review:show [id]

review:fix

Fixes the failed findings of the current review item, runs the tests that cover it, re-reviews it and records the result as revised.

Usage: /review:fix [id]

review:action-item

Records an action against the current item, then runs /review:next.

Usage: /review:action-item [id] <action>

review:action-file

Records an action against the current item's file, then runs /review:next.

Usage: /review:action-file <action>

review:action-package

Records an action against the current item's package or app, then runs /review:next.

Usage: /review:action-package <action>

review:actions-list

Lists every action that has not been taken, for items, files and packages.

Usage: /review:actions-list

review:actions-resolve

Takes the pending actions in batches of up to 10, each in its own worktree and branch, writes a summary in each worktree and marks the actions actioned. Actions without enough detail are marked Action needs more detail.

Usage: /review:actions-resolve

review:actions-detail

Walks through the actions that need more detail, shows each item and interviews the human to get the missing detail.

Usage: /review:actions-detail

review:skip-item

Marks a review item as skipped, so /review:next and /review:show leave it alone.

Usage: /review:skip-item [id]

review:skip-file

Skips the current item's file, so /review:next and /review:show leave its entries alone.

Usage: /review:skip-file

review:skip-package

Skips the current item's package or app, so /review:next and /review:show leave its entries alone.

Usage: /review:skip-package

review:skip-dir

Skips the directory of the current item's file, so /review:next and /review:show leave every file in it alone.

Usage: /review:skip-dir

review:skip-reset

Clears every skip recorded in the checklists, for items, files, packages and directories.

Usage: /review:skip-reset

review:drop

Removes an unused review item from the code and from the checklist.

Usage: /review:drop [id]

review:ignore

Ignores a file or directory in the review checklists. Use --remove to review it again, and --list to print the ignored paths.

Usage: /review:ignore <file-or-directory>
       /review:ignore --remove <file-or-directory>
       /review:ignore --list
