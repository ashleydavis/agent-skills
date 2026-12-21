Start recording a process's performance in the background with `~/agent-skills/performance/process/track-process-performance.sh`.

The argument is the pid of the process to record.

Run:

```bash
bash ~/agent-skills/performance/process/track-process-performance.sh --start --pid <pid>
```

When the human gives a process name instead of a pid, find its pid first and report which process you chose.

Pass `--interval <seconds>` when the human asks for a sampling interval other than the 2-second default. Pass `--out` or `--name` only when they are asked for.

The script prints the recording directory. Report it, and tell the human to end the recording with `/performance/process/end` or draw the graph while it runs with `/performance/process/graph`.
