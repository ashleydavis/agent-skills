Run any command line program, record its memory usage over time, then draw a PNG graph, using `~/agent-skills/scripts/track-memory.sh`.

1. Take everything after the command name as the command to run, keeping every argument exactly as given.

2. Run it with:

   ```bash
   bash ~/agent-skills/scripts/track-memory.sh -- <the command and its arguments>
   ```

   Pass `--timeout <seconds>` only when a time limit was asked for. The default is no limit, so do not add one. Pass `--interval`, `--out` or `--name` only when they were asked for.

   If the command is a shell pipeline or uses redirection, run it as `-- bash -c '<the whole command line>'` instead.

3. When it finishes, report the command's exit status, whether the time limit stopped it, the peak memory it reached, and the paths of the CSV, the PNG and the log. If the PNG was skipped, say why.

4. Never change the command the human gave, and never run it a second time.