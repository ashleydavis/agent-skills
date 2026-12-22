Start recording a running process's performance in the background with `~/agent-skills/scripts/performance/track-process-performance.sh`.

The argument is the pid of the process to record. When the human gives a process name instead, find its pid first and report which process you chose.

Run:

```bash
bash ~/agent-skills/scripts/performance/track-process-performance.sh --start --pid <pid>
```

Pass `--interval <seconds>` when the human asks for a sampling interval other than the 2-second default. Pass `--out` or `--name` only when they are asked for.

Report the recording directory the script prints, and tell the human to draw the graph while it runs with `/performance:process:graph` or end the recording with `/performance:process:end`.
