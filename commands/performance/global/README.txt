/performance/global

What these commands are for: recording CPU, system RAM, swap, GPU utilisation, VRAM and GPU power over time, then drawing a PNG graph.

/performance/global/start: starts a background recording of the whole machine. It prints the recording directory.
/performance/global/graph: draws the PNG from the samples collected so far, while the recording continues.
/performance/global/end: stops the recording and draws the PNG.

How to use them: type the command, then do the work you want to measure. Samples are taken every 5 seconds by default; add --interval <seconds> to /performance/global/start to change it. Recordings go to system-performance/<name>-<timestamp> in the current directory unless --out names another. If you have more than one recording, give /performance/global/graph or /performance/global/end an --out <directory>.

They run ~/agent-skills/scripts/track-system-performance.sh, whose options are described in ~/agent-skills/scripts/track-system-performance.md.
