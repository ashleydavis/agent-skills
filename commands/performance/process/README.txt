/performance/process

What these commands are for: recording one process's memory and CPU over time, then drawing a PNG graph.

/performance/process/start: starts a background recording of a process. Give it the pid. It prints the recording directory.
/performance/process/graph: draws the PNG from the samples collected so far, while the recording continues.
/performance/process/end: stops the recording and draws the PNG.

How to use them: type /performance/process/start <pid>, then do the work you want to measure. Samples are taken every 2 seconds by default; add --interval <seconds> to /performance/process/start to change that. Recordings go to process-performance/<name>-<timestamp> in the current directory unless --out names another. If you have more than one recording, give /performance/process/graph or /performance/process/end an --out <directory>.

They run ~/agent-skills/performance/process/track-process-performance.sh, whose options are described in ~/agent-skills/performance/process/track-process-performance.md.
