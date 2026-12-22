Stop the process performance recording started by `/performance:process:start` and draw the graph, using `~/agent-skills/scripts/performance/track-process-performance.sh`.

Run:

```bash
bash ~/agent-skills/scripts/performance/track-process-performance.sh --stop
```

Pass `--out "<directory>"` when the recording is not the newest one under `performance/process/` in the current directory.

Report the peaks and the CSV and PNG paths the script prints.
