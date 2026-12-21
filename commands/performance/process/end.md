Stop the process performance recording started by `/performance/process/start` and draw the graph, using `~/agent-skills/performance/process/track-process-performance.sh`.

Run:

```bash
bash ~/agent-skills/performance/process/track-process-performance.sh --stop
```

Pass `--out "<directory>"` when the recording is not the newest one under `process-performance/` in the current directory.

Report the PNG and CSV paths the script prints.
