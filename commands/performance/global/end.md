Stop the system performance recording started by `/performance/global/start` and draw the graph, using `~/agent-skills/scripts/track-system-performance.sh`.

Run:

```bash
bash ~/agent-skills/scripts/track-system-performance.sh --stop
```

Pass `--out "<directory>"` when the recording is not the newest one under `system-performance/` in the current directory.

Report the PNG and CSV paths the script prints.
