Commands for the global coding rules.

notify-violation.md
  Use it when you can see, in the agent's changes, a breach of the global coding rules and want it found and fixed.
  The text after the command is what you saw: a file or line, which limits the check to that file or line; or a
  construct or rule, which limits it to breaches of that in the changes waiting for commit. With none, the agent checks
  every change waiting for commit. It then fixes every breach in scope and runs the affected tests.

check.md
  Check code for breaches of the global coding rules and report them, changing nothing. Paths after the command are
  what to check; with none, the branch's changes and every uncommitted file.

fix.md
  Fix every breach of the global coding rules, using subagents.
