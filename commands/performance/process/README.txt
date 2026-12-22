/performance:process

What these commands are for: recording one process's CPU and memory over time, then drawing a PNG graph.

/performance:process:run <command>: runs the command, records it until it ends, and draws the graph.
/performance:process:start <pid>: starts a background recording of a running process.
/performance:process:graph: draws the graph from the samples so far. The recording continues.
/performance:process:end: stops the background recording and draws the graph.

How to use them: type /performance:process:run followed by the command, or type /performance:process:start <pid>, do the work you want to measure, then type /performance:process:end. Samples are taken every 2 seconds unless --interval says otherwise. Recordings go to performance/process/<name>-<timestamp> in the current directory unless --out names another. With more than one recording there, give graph or end an --out <directory>.

They run ~/agent-skills/scripts/performance/track-process-performance.sh, described in ~/agent-skills/scripts/performance/track-process-performance.md.
