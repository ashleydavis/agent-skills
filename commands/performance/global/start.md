Start recording system performance in the background with `~/agent-skills/scripts/track-system-performance.sh`.

Run:

```bash
bash ~/agent-skills/scripts/track-system-performance.sh --start
```

Pass `--interval <seconds>` when the human asks for a sampling interval other than the 5-second default. Pass `--out` or `--name` only when they are asked for.

The script prints the recording directory. Report it, and tell the human to end the recording with `/performance/global/end` or draw the graph while it runs with `/performance/global/graph`.
