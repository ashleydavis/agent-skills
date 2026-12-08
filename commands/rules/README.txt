Commands for the global coding rules.

notify-violation.md
  Use it when you can see, in the agent's changes, a breach of the global coding rules and want it found and fixed.
  The text after the command is what you saw: a file, a line, a construct or a rule. With none, the agent checks every
  change it made. It then fixes every breach and runs the affected tests.

check.md
  Check code for breaches of the global coding rules and report them, changing nothing. Paths after the command are
  what to check; with none, the branch's changes and every uncommitted file.

fix.md
  Fix every breach of the global coding rules, using subagents.
