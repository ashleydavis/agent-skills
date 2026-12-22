Start recording system performance in the background with `~/agent-skills/scripts/performance/track-system-performance.sh`.

Run:

```bash
bash ~/agent-skills/scripts/performance/track-system-performance.sh --start
```

Pass `--interval <seconds>` when the human asks for a sampling interval other than the 2-second default. Pass `--out` or `--name` only when they are asked for.

Report the recording directory the script prints, and tell the human to draw the graph while it runs with `/performance:system:graph` or end the recording with `/performance:system:end`.
