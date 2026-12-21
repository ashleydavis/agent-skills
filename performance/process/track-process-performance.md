# track-process-performance.sh

Records one process's memory and CPU over time and draws a PNG graph of the recording.

## Usage

```bash
# Record a running process until it exits, then draw the graph.
bash ~/agent-skills/performance/process/track-process-performance.sh [options] --pid <pid>

# Record in the background until stopped.
bash ~/agent-skills/performance/process/track-process-performance.sh --start --pid <pid> [options]

# Draw the graph from the recording so far, without stopping it.
bash ~/agent-skills/performance/process/track-process-performance.sh --graph [--out <directory>]

# Stop the recording and draw the graph.
bash ~/agent-skills/performance/process/track-process-performance.sh --stop [--out <directory>]
```

`--graph` and `--stop` find the newest recording under `process-performance/` in the current directory when `--out` is left out.

The `/performance/process/start`, `/performance/process/graph` and `/performance/process/end` commands run these modes.

## Options

- `--pid <pid>`: the process to record. Required unless `--graph` or `--stop` is given.
- `--interval <seconds>`: how often metrics are sampled. Default 2. Must be a whole number.
- `--out <directory>`: where the files go. Default `process-performance/<name>-<timestamp>` in the current directory.
- `--name <name>`: the name used in the file names. Default `process-<pid>`.
- `--start`: begin a background recording.
- `--graph`: draw the PNG from the CSV collected so far, while a recording continues.
- `--stop`: stop a background recording and draw the PNG.
- `-h`, `--help`: print the usage.

## What it writes, into the output directory

- `<name>-process.csv`: one row every interval with `timestamp`, `epoch_seconds`, `elapsed_seconds`, `rss_kb`, `rss_mb`, `peak_rss_kb`, `vm_size_kb`, `threads`, `cpu_user_seconds`, `cpu_system_seconds`, `cpu_total_seconds` and `cpu_percent`.
- `<name>-process.png`: the graph, 1200 by 620 pixels: RSS in blue, peak RSS in orange, CPU percent in green with its own right-hand axis.
- `recorder.log`: what the background sampler wrote to stdout and stderr.
- `.pid`, `.name`, `.interval`, `.target-pid`, `.stop`: the state of a `--start` recording.
- `.chart.svg`: the drawing the PNG was made from. It is disposable.

The foreground mode prints the peak RSS, peak CPU, total CPU time, sample count and the CSV and PNG paths, then exits 0.

## How it works

- Every interval the script reads memory from `/proc/<pid>/status` and CPU ticks from `/proc/<pid>/stat`, so this is Linux only.
- `cpu_percent` is the CPU time used during the interval as a percentage of one core. A value above 100 means several threads were working at once.
- The process is sampled from outside, so recording it changes nothing about it. It can stop at any time and its work is unaffected.
- The graph is drawn as an SVG file and converted to PNG by ImageMagick (`convert` or `magick`). Without ImageMagick the CSV is still written and the script reports that the PNG was skipped.
- When the recorded process exits during a background recording, the sampler stops and the samples collected so far stay on disk for `--graph` and `--stop`.

## Reading the graph

- The blue line is the process's resident memory at each sample. The orange line is the peak it reached so far.
- The green line is the process's CPU use during each interval. A line that stays high while memory climbs is work that keeps allocating.
- A blue line that keeps climbing after the heavy work has finished is memory that is not being released.
- The sawtooth in an archive import is each archive being loaded whole.
