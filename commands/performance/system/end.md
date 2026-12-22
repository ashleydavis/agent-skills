Stop the system performance recording started by `/performance:system:start` and draw the graph, using `~/agent-skills/scripts/performance/track-system-performance.sh`.

Run:

```bash
bash ~/agent-skills/scripts/performance/track-system-performance.sh --stop
```

Pass `--out "<directory>"` when the recording is not the newest one under `performance/system/` in the current directory.

Report the peaks and the CSV and PNG paths the script prints.
