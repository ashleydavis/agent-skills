---
description: Fix the failing CI workflow at the link given, or every recently failing workflow when given the repo's Actions link. Works in a worktree, one problem per commit, and proves the fixes by getting each workflow green on the final commit.
---

# Fix failing workflows

What counts as evidence, and what does not, is in `~/agent-config/rules/evidence.md`. Read it before collecting, judging or reporting evidence.

The human gives you a link: `$ARGUMENTS`. Find out why the workflows it covers failed, fix the causes, and prove the fixes by running the workflows again until they pass.

## Which workflows are in scope

The link decides it:

- **A link to one workflow** (a run, a job in a run, or a workflow's own page such as `.../actions/workflows/<file>.yml`): only that workflow is in scope. Fix only its failures.
- **The repo's Actions link** (`.../actions` with no workflow or run after it): every workflow whose most recent run on the current branch failed is in scope. List them with `gh run list --branch <branch> --limit 100 --json databaseId,workflowName,conclusion,headSha,createdAt`, take the newest run of each workflow, and keep the ones that failed. Show the human the list in step 1.

A workflow outside scope is not yours. Do not fix a failure that appears only there, and do not wait for its runs. A push still starts it, and a shared fix may turn it green as well; report that, but do not claim it as proof.

Where the rest of this command says "the workflow", read it as every workflow in scope.

The run may have failed for a reason that is always there, or for one that only shows up now and again. You will not know which until you have read it, so do not assume either.

The commands below are for GitHub Actions through the `gh` CLI. If this project's CI is something else, find the equivalent way to list runs, list the failing jobs in a run, read a job's log, and start a run on a branch, and use those instead. Everything else in this command stays the same.

## When this is finished

The job is not done when you have made a fix. It is done when every workflow in scope has passed **once** on the commit that holds the fixes. Do not run it again to make sure: one green run is the proof, unless the human names a larger number of runs.

So this is a loop, and you stay in it:

- Wait until every run of the current commit has finished. Read each failure, find its cause and prepare its fix in the working tree as failures come in, then commit the fixes (one per problem) and push them together, and wait for the runs.
- Every red run puts you back to the start of the loop with a new failure to read.
- Every new commit needs a green run of its own, because the run has to be of the code that will stay.
- Keep going until a run is green. Do not stop and hand back a fix that has not been proved, and do not stop because the run that failed was "only" an outside service or "not really" your problem. Whatever made it red is in the loop with you.

The one thing that ends the loop early is genuinely needing the human: a decision only they can make, or a change they have to authorise. Say what you need in one short paragraph and wait.

## Rules for this work

- All work happens in a git worktree. Never change the main checkout, and never commit to the branch it is on.
- Every fix is made in a new worktree on a new branch, made in step 4 by this run of the command. Never reuse a worktree that already exists, whatever its name, branch or state, including one the session is already in. If the session is in one, leave it with `ExitWorktree` (`keep`) and make a new one.
- You may commit and push from the worktree while the workflow is failing. Pushing is how you get a workflow run.
- Do not commit or push anything while any workflow run of the current commit is still running. Every push starts every workflow again, so a push while runs are going burns GitHub minutes on runs nobody will read. Prepare fixes in the working tree as failures come in, uncommitted, and commit and push them once every run has finished.
- Fix only what failed. Never add a change to how the workflows run that the human did not ask for, such as a step that cancels the run when a job fails, however useful it looks. That is a workaround, and it needs the human's approval first.
- That authorisation ends the moment every workflow in scope has passed. After the green run you do not commit, push, dispatch another run or touch git state in any other way, whatever else you find. Anything further needs the human to say so in a message of their own.
- One problem, one commit. Do not bundle two fixes together, however small the second one is. When a run later goes red, you need to be able to say which change did what.
- Every fix is the smallest change that addresses the cause you found. Do not tidy up around it, do not rename things, do not "improve" code you happened to read on the way.
- Comment every change with why it was needed and what it fixes. Name the failure: which job, which test, what the log said. A future reader has no access to the run you were looking at, so the comment is the only record of why the code is written that way.
- Fix one problem at a time, all the way through, before starting the next.
- Never guess at a cause. If the evidence does not name it, say so and go and get more evidence.
- A commit that does not turn out to fix the problem it was made for is **removed from the branch**, not reverted. Drop it out of the history so the branch holds only changes that are proved to fix something. A revert leaves two commits saying nothing happened, and the next person reading the branch has to work out that they cancel out.
  - This is the one place you may rewrite the branch's history, and only this branch: the worktree's own, which nobody else has. Never rewrite a shared branch.
  - Interactive rebase is not available here. Drop a commit with `git rebase --onto <commit-before-it> <the-bad-commit> <branch>`, then force-push the work branch.
  - A different bug you found while chasing the failure is not covered by this. If it is proved by its own test, it is its own commit and it stands on its own evidence. Say plainly that it was not the cause, and let the human decide whether to keep it.

## Steps

### 1. Print the goal for the human to set

Before anything else, work out the workflows in scope (see "Which workflows are in scope"). Write and print every goal by the rules in `~/agent-config/rules/goals.md`. Then print this to the human, on its own, ready to copy, with `<workflows>` replaced by the names of the workflows in scope:

```
Get these workflows passing: <workflows>. This is achieved when the transcript shows, after the last edit: each of those workflows has a successful run on the worktree branch's newest pushed commit. Stopping for any reason other than achieving this is unacceptable.
```

Tell them that setting it keeps you working through every failure to the end instead of handing back after the first fix, and that without it you will stop the first time you think you are done. If they named a number of runs that must pass, write `<count> successful runs in a row` in place of `a successful run`.

Then stop and end your turn. Do nothing else until the human has entered the goal. Start step 2 only once the goal is set.

### 2. Read the failed runs

Read the newest failed run of each workflow in scope. Several workflows often fail for one cause, so read them all before fixing any.

```bash
gh run view <run-id> --json status,conclusion,jobs
gh run view <run-id> --json jobs --jq '.jobs[] | select(.conclusion == "failure") | {name, databaseId}'
gh run view --job <job-id> --log-failed
```

- Do nothing to fix a run until it has failed: the run has finished and GitHub shows its conclusion as failure. A job that failed inside a run still going is not a failed workflow, so wait for the run to finish before you make a worktree, edit, commit or push.
- A run's logs are only readable once it has finished. If it is still going, wait for it.
- Get to the actual failing line, not the job that reported it. A job fails on a step, a step fails on a test, and an end-to-end test reports where it gave up waiting rather than where things went wrong.
- Read the surrounding log, not just the error. Where a failing test dumps the tail of the application's own log, the order of events in that dump is usually what tells you the cause.

### 3. Find out whether it has happened before

The given run tells you what broke once. Whether it keeps breaking changes what the fix has to be.

```bash
gh run list --limit 60 --json databaseId,conclusion,createdAt,displayTitle
```

- For each failed run in a decent window, list the jobs that failed, and group what you find by cause rather than by job name. One cause often fails several jobs.
- Discount failures on commits that have since been fixed. Check the git log for a commit that already addresses them.
- A failure that appears in most runs is a plain break. One that appears in a few is a race, an outside service, or a machine under load, and those need different answers.

### 4. Make the worktree

Make the worktree only once a fix is known to be needed: a run of the current commit has finished with the conclusion failure, and you have read that failure. A failure on an older commit, a run still in progress, and a run still in progress with a job that has already failed are none of them that. If the run of the current commit passes, no worktree is made.

Always make a new worktree with a new branch. Never reuse an existing one.

Read the project's instructions for how worktrees are made here, because some projects require a form other than the default, and follow that. Otherwise:

```bash
git branch --show-current
git worktree add -b fix-ci-<something> <worktrees-dir>/fix-ci-<something> <current-branch>
```

Then enter it with `EnterWorktree` using the `path` parameter. If the worktree contains a `mise.toml`, run `mise trust` inside it straight away without asking (it trusts a copy of a file already trusted in the main checkout), and run every command there through the worktree's own mise, never through the main checkout's. Run whatever this project needs before anything will build there: installing dependencies, trusting a pinned toolchain, generating code. Find those steps in the project's setup docs rather than assuming.

### 5. Take one failure and find its cause

For each cause on your list, in order of how often it fails:

- Read the whole failing test and the code it drives.
- Reproduce it locally if you can. Running the suite locally is cheap compared to a workflow run.
- If reading does not tell you, instrument. Add temporary logging to the application or the test, run it, read the log, and take the instrumentation out again. This is faster and more honest than a theory.
- Sort the cause into one of these, because they need different answers:
  - A product bug. The application is wrong and the test is right. Fix the application.
  - A test bug. The test waits for something that is not guaranteed, or drives the application while it is still busy. Fix the test.
  - An outside service. A package feed returned 503, a runner image changed. There is nothing here to fix; make the retry survive it, or remove the dependency.
  - Your own machine. See the note on load below.

Two things to watch for, because both hide the real cause:

- Code that returns an empty value instead of failing. A reader that cannot read what it was asked for and answers "" makes every wait on it time out saying the field was empty when it was not.
- Code that catches an error, logs it, and carries on. The work did not happen, the caller was told it did, and the only trace is a log line nobody reads.

### 6. Fix it, minimally

- Fix the cause, not the symptom. A wait added to dodge a race leaves the race in the product for a user to hit.
- If you cannot fix the cause because it is upstream (a compiler crash, a package feed), say so plainly to the human in that message, and work around it in the smallest way that does not hide anything. A retry that only retries the crash, and still fails an ordinary failure on the first attempt, is a workaround worth having.
- Every function you add or change needs a unit test, following whatever this project's instructions say about what is and is not unit tested.
- Run the project's full test command before committing. If a pre-commit hook runs it anyway, a failure here just saves you the round trip.

### 7. Commit and push

- Only once every workflow run of the current commit has finished.
- One commit per problem, with a message that explains the failure, the cause, and the fix.
- Push every commit in one push. Each push starts every workflow again.

### 8. Get a green run

A full workflow run is usually long, so this is mostly waiting. Do not poll it by hand:

- Run something that waits for the run the push started and says when it finishes and which jobs failed, with the `Monitor` tool, so the outcome arrives as a notification and you can work in between.
- Do not start more runs of a workflow that is already green on the commit. A run that passes ends the work for that workflow.
- Each workflow in scope needs its own green run on the final commit. Workflows outside scope do not, and their results do not hold you in the loop.

### 9. When a run goes red again, go round again

This is the loop, and most of the work happens on the second and third time round it. The first failure you fix is rarely the last one in the workflow.

- Read the failure before touching anything. It is usually a different cause from the last one, and fixing what you fixed last time harder will not help.
- If the evidence is not there (the logs were truncated, the job timed out and the CI kept nothing), your next fix is to make it readable: keep the log the test overwrote, upload the test logs as an artifact on failure. Diagnostics are worth a run.
- Go back to step 4 with the new cause, fix it, push, and wait for the next run.
- Repeat until every workflow in scope has passed. Report only then.

## Things that will waste your time if you do not know them

- Check the machine load before believing a local failure. `uptime` and `free -g`. If the human runs several suites at once, a load average several times the core count makes an application fail to start inside its timeout. That is not an intermittent test and fixing it is not your job.
- Do not build or commit while a local test loop is running. A pre-commit hook that rebuilds the application's bundled assets will pull them out from under a run that is mid-launch.
- Do not edit a shell script while a loop is executing it. Bash reads the file as it goes. Stop the loop, edit, restart.
- A helper that waits for a line in a log usually tracks a cursor, so it only sees lines written after the previous match. A wait for an event that already happened never returns. Put such a wait where the event is guaranteed to be still ahead of the cursor, which usually means right after the thing that causes it.
- A test harness that truncates the application's log on start destroys the previous instance's log, and with it any error that explains the failure. Check for this before concluding a restart left no trace.
- A job that hits its own timeout is hard-killed and the CI often keeps no log for it at all. A step that hits a step timeout fails normally and its log survives. So cap the long steps, not just the job.

## Finish

- Tell the human which run of each workflow in scope passed and on which commit. Your authorisation to commit and push is rescinded from that point, so nothing is committed or pushed after this report.
- List each fix in one line: what failed, and what you changed.
- Say plainly which failures you could not explain, and what you did about them. A bug you found while looking for a cause is not the same as the cause, and must not be reported as one.
