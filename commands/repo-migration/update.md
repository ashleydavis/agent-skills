---
description: Bring the changes made to a source repo since the last recorded source commit into the target repo built from it, then record the new source commit.
argument-hint: "[source commit, tag or branch; default the source's main branch]"
---

Bring the changes made to the source repo into this target repo. The source ref is `$ARGUMENTS`, or the source's main branch when it is empty.

Read `~/agent-config/rules/repo-migration.md` and follow it in every step.

1. Find in the target repo's docs: the recorded last source commit, the source repo URL, the path map, the list of what is left out, the checks to run (such as tests, coverage and `terraform plan`) and whether each source commit gets a target commit of its own. When any of these is missing, report which ones and stop.
2. Check the working tree is clean.
3. Get the source and resolve the source ref to its full commit hash. When no commits are new since the recorded one, report that the target is up to date and stop.
4. List the commits to bring in and read each one.
5. When each source commit gets a target commit of its own, bring the commits in one at a time: make the change, record its hash, run the checks, fix every failure and commit it with `git commit -C <hash>`.
6. Otherwise bring the whole range in as one change, run the checks and fix every failure. Record the new source commit only when every check passes, and leave the change uncommitted.
7. Update the target's docs for every change in behaviour.
8. Report with the table and check results the rules describe.
