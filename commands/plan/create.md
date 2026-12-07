Create a new plan and save it to `docs/plans/`.

Follow `~/agent-config/rules/planning.md`.

**Important:** You are drafting this plan for an AI agent (Claude) to execute later, not for a human. Do not write steps a human would follow. Write steps as precise AI actions: file edits, function changes, tool calls, and code modifications with exact file paths and names.

1. **Gather intent** — if the user has described the feature or change in this conversation, use that. Otherwise ask: "What do you want to plan?" Wait for their answer before continuing.

2. **Ask whether the plan starts with documentation.** Ask the human this question and wait for the answer before drafting anything: "Should step 1 of this plan write the documentation and stop for your review?"

    - **Yes:** the plan starts with a documentation step that stops for review, and ends with a documentation-update step.
    - **No:** no documentation step at the front and no review stop anywhere. Implementation begins at step 1 and the documentation is written as the last step.

    Ask it once and do not answer it yourself. A review stop makes the plan unexecutable until the human comes back to it, so whether to pay that cost is theirs to decide, not something to infer from the change touching a document.

3. **Research** — explore the relevant parts of the codebase to understand the current structure, affected files, and any existing patterns that the plan should follow. Use file reads, grep, and directory listings as needed. Check every mechanism the plan relies on (how a package is installed, how a port is chosen and the like) against the code or by running it. For everything the plan removes or changes, find the existing tests and scripts that depend on it.

    **Resolve everything now.** The plan must be executable from start to finish with no human intervention, apart from the documentation review stop when the human chose it in step 2. Every question, decision and permission is settled while the plan is written, never left for implementation. Check every step against the rules in force (the project's and the global `CLAUDE.md`/`AGENTS.md` and the rule documents they name) for anything the executing agent may not do without the human's word in the message it acts on: deleting files, changing git configuration, touching credentials and the like. A step must not wait on anything outside the agent's reach either, such as a release, a tag or another person's change. For each one, ask the human now and write their answer into the plan, or restructure the step so it needs nothing it cannot have. Outside actions (committing, pushing, merging, tagging, releasing, running or approving a workflow, any other call that changes an outside system) are never plan steps and are never asked about: they go in "Steps for the human". Ask only what cannot be settled from the request, the code or the rules.

4. **Draft the plan** — produce a complete plan using the structure below. Be specific: name actual files, functions, types, and interfaces. Steps should be small enough to implement one at a time. **Write all steps as instructions for an AI agent to execute, not a human** — steps should describe precise code changes, file edits, and tool actions, not manual UI interactions or things a person would do. Plans may include interface, class, and function signatures where helpful. Do not include actual implementation code unless describing a particularly difficult algorithm. Requirements should be described as text or bullet points, not code.

    **Documentation steps.** The answer given in step 2 decides these, not your own reading of whether the change touches a document.

    - **The human said yes.** The plan's first step drafts the documentation for the change as it is intended to work, naming the actual doc files to create or update, so the human can read it and understand what they are getting before any code is written. That step must tell the executing agent to STOP when the draft is written: do not continue to later steps. Wait for the human to review and approve it. They may revise it, and those revisions must be reflected as revisions to the remaining plan steps before implementation continues. The plan's last step then updates that documentation to match what was actually built.
    - **The human said no.** The plan has no documentation step at the front and no stop anywhere in it. Step 1 is the first implementation step, and the last step writes the documentation, naming the actual doc files to create or update and what each has to say.
    - **Either way the plan ends with a documentation step**, unless the change has no documented surface at all (an internal-only refactor, for example), in which case leave it out and say why in Notes.

```
# <Plan Title>

## Decisions not approved by a human
<Simple bullet points, one short sentence each, most important first. A decision goes here only if it changes what users see, the design or the public API, and the human has not approved it. Settle everything else yourself by research and put it in Notes. Never list an option the rules ban: drop it. Before listing a choice of library or approach, compare the alternatives against what the plan needs and pick the one that fits. "None" when there are none.>

## Acceptance criteria
<Short, simple, achievable and actionable. A few bullets. What must be true for the work to be accepted.>

## Overview
<One paragraph describing the intent and why the change is needed>

## Issues
<Leave empty — populated later by plan:check>

## Steps
<Numbered list of concrete implementation steps, each naming the file and function to change.>

<Where the human asked for a documentation review, step 1 is write documentation (then STOP and wait for their approval; revise later steps if they revise the docs) and the last implementation step updates it to match the final code. Where they did not, step 1 is the first implementation step, nothing in the plan stops, and the last implementation step writes the documentation. Either way that documentation step comes before Verify and Self Review.>

<After the implementation steps come "Verify", then "Self Review", then "Clean up" (every deletion), each only when it has something in it.>

<"Verify" and "Self Review" are separate steps, in that order. The "Verify" step runs the plan's "Verify" section: the tests and checks, and it saves the evidence in the project's `tmp/evidence/` directory. The "Self Review" step is the review step, before "Clean up". It checks the evidence the earlier steps collected and checks that every "Review" checklist item was met. It does not collect evidence. It has the power to uncheck previously checked steps that are incomplete, including "Verify", and to add new steps for things missed, before Verify. When Self Review fails, the implementer restarts from the first unchecked step.>

<Each step that produces code must require that the code compiles (or type-checks / builds cleanly for the language) and that tests pass before it is complete: every new or changed function gets a unit test, and behaviour gets an e2e/smoke test where possible. Exception: React components, contexts, and hooks are not unit tested but must be covered by an e2e test. Each such step saves its evidence as the work is done: the compile output to `tmp/evidence/compile`, the test output to `tmp/evidence/tests` and the acceptance evidence, screenshots included for GUI apps, to `tmp/evidence/acceptance`.>

## Unit Tests
<List of unit tests to write or update — one per new or changed function. Every function must have a unit test. Exception: React components, contexts, and hooks are not unit tested (cover them with end-to-end tests instead).>

## Smoke Tests
<List of end-to-end checks, preferably captured as automated tests in a shell script. Where possible every behaviour should be covered by an end-to-end or smoke test. React components, contexts, and hooks must be covered here since they are not unit tested.>

## Verify
<Concrete, observable checks the AI agent can run after implementation. Must always include: the code compiles (or type-checks / builds cleanly for the language), all unit tests pass, and all smoke/e2e tests pass. Only checks that run on this machine; any that cannot are named as CI-only. The plan's "Verify" step runs these checks and saves the evidence in the project's `tmp/evidence/` directory.>

## Review
<Write the checklist's items here, copied from `~/agent-config/rules/review-checklist.md`. The implementer fills this checklist in the plan's Self Review step. That step checks the evidence the earlier steps collected and does not collect evidence itself. It can uncheck incomplete steps and add missed steps before Verify. Tick a box only when the check is confirmed.>

## Reviewed
<Write the checklist's items here, copied from `~/agent-config/rules/review-checklist.md`. The reviewer fills this checklist when they review the plan. Tick a box only when the check is confirmed from scratch. Put `- [-]` in place of a box for an item that is not met, and write the finding in "Review issues".>

## Review issues
<The reviewer writes each finding here, nested under the Review checklist item it belongs to. Leave empty when the review passes.>

## Notes
<Decisions, trade-offs and constraints discovered during research, including the human's answers given while the plan was written. No open questions: every one is resolved before the plan is saved.>

## Steps for the human
<The outside actions the change needs after the plan is implemented (commits, pushes, pull requests, merges, releases, workflow runs and the like), in order, for the human to carry out. The executing agent never performs them. Leave it out when there are none.>
```

5. **Choose a filename** — derive a short kebab-case name from the plan subject (e.g. `plan-add-user-auth.md`). If a file with that name already exists in `docs/plans/new/`, choose a different name.

6. **Save** — write the plan to `docs/plans/new/<filename>`.

7. **Report** — print the path of the saved file and a one-line summary of what the plan covers.

## Hard stops

- Never use em dashes in the plan. Use a period, comma, colon, or parentheses instead.
- Never mention the Android emulator pool in a plan: not its state, not a check of it, and no step or note that depends on it.
- Never save a plan with a step the executing agent cannot finish alone (see "Resolve everything now"), or with an open question.
- Never write anything in the plan that tells the agent what it cannot do, or to report, wait or stop. Rewrite the step instead.
- A dependency across repositories is taken locally (a path or workspace link), and the plan says exactly how. Never a release or tag made part way through.
- **PLANS NEVER DO OUTSIDE ACTIONS.** No step commits, pushes, merges, tags, releases, publishes, runs or approves a workflow, or makes any other call that changes an outside system. Do not ask the human whether to include one. List them in "Steps for the human" at the end.
- **NEVER PUT A DELETION (`rm`, deleting a file, a directory, a branch, temporary or real) IN THE BODY OF THE PLAN.** Every deletion goes in a "Clean up" step, after every edit, step, test and check, as the last step.
- Before saving, walk the steps in order and confirm the agent has everything each one needs at that point.

## Next

Recommend the developer run:
- `/plan:check`: analyse the new plan for problems.
- `/plan:simp`: if the plan looks over-engineered, propose simplifications.
