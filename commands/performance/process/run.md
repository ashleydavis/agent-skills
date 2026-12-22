Run a command line program and record its process performance until it ends, then draw a PNG graph, using `~/agent-skills/scripts/performance/track-process-performance.sh`.

1. Take everything after the command name as the command to run, keeping every argument exactly as given.

2. Run it with:

   ```bash
   bash ~/agent-skills/scripts/performance/track-process-performance.sh -- <the command and its arguments>
   ```

   Pass `--timeout <seconds>` only when a time limit was asked for. Pass `--interval`, `--out` or `--name` only when they were asked for. They go before `--`.

   If the command is a shell pipeline or uses redirection, run it as `-- bash -c '<the whole command line>'` instead.

3. Report what the script prints at the end: the exit status, whether the time limit stopped it, the peaks and the CSV, PNG and log paths. If the PNG was not drawn, say why.

4. Never change the command the human gave, and never run it a second time.
