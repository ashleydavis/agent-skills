/performance:system

What these commands are for: recording the whole machine's CPU, RAM, swap, GPU utilisation, VRAM and GPU power over time, then drawing a PNG graph.

/performance:system:run <command>: runs the command, records until it ends, and draws the graph. It also records the memory of the command's process group.
/performance:system:start: starts a background recording of the whole machine.
/performance:system:graph: draws the graph from the samples so far. The recording continues.
/performance:system:end: stops the background recording and draws the graph.

How to use them: type /performance:system:run followed by the command, or type /performance:system:start, do the work you want to measure, then type /performance:system:end. Samples are taken every 2 seconds unless --interval says otherwise. Recordings go to performance/system/<name>-<timestamp> in the current directory unless --out names another. With more than one recording there, give graph or end an --out <directory>.

They run ~/agent-skills/scripts/performance/track-system-performance.sh, described in ~/agent-skills/scripts/performance/track-system-performance.md.
