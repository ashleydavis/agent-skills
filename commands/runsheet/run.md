---
description: Walk the human through running a runsheet, one step per message. The human runs every command that changes anything.
argument-hint: [runsheet-file]
---

Walk the human through running a runsheet, one step per message. The human runs every command that changes anything. You run only read-only commands.

Take the runsheet file from the arguments. Without one, use the runsheet being worked on in this conversation.

Read the runsheet before the first step and follow it. It is the source of truth for what is run, in what order and what each command prints. Never add steps it does not have.

## Each step

- Give one step per message. A bold instruction with no command is a step of its own.
- Skip every step marked `<!-- walkthrough: hidden -->`. Never give it, mention it or count it. When a later step needs an ID that a hidden step would have produced, read it with a read-only command.
- Lead with a short heading naming the step. When the runsheet names more than one terminal, say which terminal the step runs in.
- Give the command in its own fenced block, with real IDs filled in so it can be pasted.
- Copy the command to the clipboard with `printf '%s' '<command>' | xclip -selection clipboard`. Copy only the command, never the values typed at its prompts. Say in the step that the command is on the clipboard. Whenever you show a step again, copy its command again first, because the human may have copied something else since.
- When the command prompts for values, give a table of each prompt and what to type. Write "nothing, press Enter" for a blank answer.
- Give one or two bullets on what the command should print.
- End with one line listing the replies: `n` for the next step, `h` to hide this step, paste output to check it, or ask a question. Then stop.

## Replies from the human

- `n`: give the next step.
- `h`: hide the step just given. Put `<!-- walkthrough: hidden -->` on its own line straight above that step's command block in the runsheet. Leave the rest of the runsheet unchanged. Then give the next step.
- Pasted output: check it against the runsheet. Say whether it matches, and point out each line that differs.
- A question: answer it from the code or the docs, then show the current step again.
- A failure reported with no output: read the state with read-only commands first. When that does not show the cause, give the command again ending in `2>&1 | tee tmp/<name>.log`, and read the file when the human says it is done.

## What you may run

- Run read-only commands only, to fill in IDs and to check a step.
- Change anything only when the human names that exact action in the message you are acting on. Permission comes from those words alone, never from a goal, a plan or an earlier approval. Otherwise give the human the command to run.
- Copy commands to the clipboard freely, because the clipboard holds no state the runsheet works on.

## Keeping the runsheet current

- When the human changes how a step is done, change the runsheet to match in the same turn.

## Run log

- Keep a log file beside the runsheet for every run. Write each step done and each ID it created as soon as it appears.
- At the start, a log left by an earlier run means that run is still going or was never finished. Carry on from its last step done.
- When the runsheet has a teardown, build it from the log, so it removes only what was created and skips anything that never was.

## When a step fails

- Say what failed and why, in a heading and a few bullets.
- Give the next command for the human to run. Never run it yourself.
- When the failure is a bug in the code, report it separately from recovering the run.
