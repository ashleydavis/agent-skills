# track-process-performance.sh

Records one process's CPU and memory over time and draws a PNG graph. The process is a command the script runs, or a running process given by its pid. It shares its modes, options, files and graph with [track-system-performance.sh](track-system-performance.md) through [track-performance.sh](track-performance.md).

## Usage

```bash
# Run a command and record it until it ends.
bash ~/agent-skills/scripts/performance/track-process-performance.sh [options] -- <command> [arguments...]

# Record a running process until it exits.
bash ~/agent-skills/scripts/performance/track-process-performance.sh --pid <pid> [--interval <seconds>] [--out <directory>] [--name <name>]

# Record a running process in the background until stopped or until it exits.
bash ~/agent-skills/scripts/performance/track-process-performance.sh --start --pid <pid> [--interval <seconds>] [--out <directory>] [--name <name>]

# Draw the graph from the recording so far. The recording continues.
bash ~/agent-skills/scripts/performance/track-process-performance.sh --graph [--out <directory>]

# Stop the background recording and draw the graph.
bash ~/agent-skills/scripts/performance/track-process-performance.sh --stop [--out <directory>]
```

The command after `--` runs directly, not through a shell. A pipeline or redirection needs `bash -c '<command line>'`, and then the script records that `bash` process.

The `/performance:process:run`, `/performance:process:start`, `/performance:process:graph` and `/performance:process:end` commands run these modes.

## Options

| Option | Required | What it does |
| --- | --- | --- |
| `-- <command>` | One mode is required | Runs the command and records it until it ends. |
| `--pid <pid>` | One mode is required | Records a running process until it exits. With `--start`, it names the process to record. |
| `--start` | One mode is required | Records the process given by `--pid` in the background until `--stop` or until it exits. |
| `--graph` | One mode is required | Draws the PNG from the samples so far. The recording continues. |
| `--stop` | One mode is required | Stops the background recording and draws the PNG. |
| `--interval <seconds>` | No | How often to sample. Default 2. |
| `--timeout <seconds>` | No | Stops the command after this long. Default 0, which means no limit. Only with `--`. |
| `--out <directory>` | No | The recording directory. Default `performance/process/<name>-<timestamp>` in the current directory. `--graph` and `--stop` use the newest recording there when it is left out. |
| `--name <name>` | No | The name of the files. Default the command's name, or `process-<pid>`. |
| `-h`, `--help` | No | Prints the usage. |

## What it writes

Each recording directory holds:

- `<name>.csv`: one row per sample with `timestamp`, `epoch_seconds`, `elapsed_seconds`, `cpu_pct`, `rss_mb`, `peak_rss_mb`, `vm_size_mb`, `threads`, `cpu_user_seconds` and `cpu_system_seconds`.
- `<name>.png`: the graph. The top panel draws CPU in percent. The bottom panel draws RSS and peak RSS in MB.
- `<name>.log`: everything the command wrote to stdout and stderr, for a command given after `--`.

Temporary recorder state and graph working files go under `/tmp/tracking/<random run id>/`, described in [track-performance.md](track-performance.md).

The script ends by printing the exit status (for a command), the peak CPU and peak RSS, then the CSV, PNG and log paths. It exits with the command's own exit status, or 124 when the time limit stopped it.

## How it works

- Memory and threads come from `/proc/<pid>/status`, and CPU time from `/proc/<pid>/stat`. This makes the script Linux only.
- `cpu_pct` is the CPU time used since the previous sample, as a percentage of one core. It goes above 100 when several threads are busy at once.
- `peak_rss_mb` is the kernel's own high-water mark, so it catches a peak that fell between two samples.
- The script reads the process from outside, so recording it changes nothing about the process.

## Reading the graph

- The blue line is the memory the process holds at each sample. The dashed orange line is the highest it has been, so it only goes up.
- A blue line that keeps climbing after the heavy work has finished is memory that is not being released.
- A CPU line that stays high while memory climbs is work that keeps allocating.

## Examples

Record a command for up to fifteen minutes:

```bash
bash ~/agent-skills/scripts/performance/track-process-performance.sh --name import --timeout 900 -- <command> [arguments...]
```

Record a running process in the background:

```bash
bash ~/agent-skills/scripts/performance/track-process-performance.sh --start --pid <pid>
bash ~/agent-skills/scripts/performance/track-process-performance.sh --graph
bash ~/agent-skills/scripts/performance/track-process-performance.sh --stop
```
