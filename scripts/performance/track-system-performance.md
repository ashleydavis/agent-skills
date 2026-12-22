# track-system-performance.sh

Records the whole machine's CPU, RAM, swap, GPU utilisation, VRAM and GPU power over time and draws a PNG graph. When it runs a command, it also records the memory of that command's process group. It shares its modes, options, files and graph with [track-process-performance.sh](track-process-performance.md) through [track-performance.sh](track-performance.md).

## Usage

```bash
# Run a command and record until it ends.
bash ~/agent-skills/scripts/performance/track-system-performance.sh [options] -- <command> [arguments...]

# Record the whole machine in the background until stopped.
bash ~/agent-skills/scripts/performance/track-system-performance.sh --start [--interval <seconds>] [--out <directory>] [--name <name>]

# Draw the graph from the recording so far. The recording continues.
bash ~/agent-skills/scripts/performance/track-system-performance.sh --graph [--out <directory>]

# Stop the background recording and draw the graph.
bash ~/agent-skills/scripts/performance/track-system-performance.sh --stop [--out <directory>]
```

The command after `--` runs directly, not through a shell. A pipeline or redirection needs `bash -c '<command line>'`.

The `/performance:system:run`, `/performance:system:start`, `/performance:system:graph` and `/performance:system:end` commands run these modes.

## Options

| Option | Required | What it does |
| --- | --- | --- |
| `-- <command>` | One mode is required | Runs the command and records until it ends. |
| `--start` | One mode is required | Records the whole machine in the background until `--stop`. |
| `--graph` | One mode is required | Draws the PNG from the samples so far. The recording continues. |
| `--stop` | One mode is required | Stops the background recording and draws the PNG. |
| `--interval <seconds>` | No | How often to sample. Default 2. |
| `--timeout <seconds>` | No | Stops the command after this long. Default 0, which means no limit. Only with `--`. |
| `--out <directory>` | No | The recording directory. Default `performance/system/<name>-<timestamp>` in the current directory. `--graph` and `--stop` use the newest recording there when it is left out. |
| `--name <name>` | No | The name of the files. Default the command's name, or `system` for `--start`. |
| `-h`, `--help` | No | Prints the usage. |

## What it writes

Each recording directory holds:

- `<name>.csv`: one row per sample with `timestamp`, `epoch_seconds`, `elapsed_seconds`, `cpu_pct`, `ram_used_mb`, `swap_used_mb`, `gpu_util_pct`, `vram_used_mb`, `gpu_power_w` and `group_rss_mb`. The GPU columns are empty without `nvidia-smi`. `group_rss_mb` is empty for `--start`.
- `<name>.png`: the graph. The top panel draws CPU and GPU utilisation in percent. The bottom panel draws RAM used, VRAM used and the command's process group memory in MB.
- `<name>.log`: everything the command wrote to stdout and stderr.

Temporary recorder state and graph working files go under `/tmp/tracking/<random run id>/`, described in [track-performance.md](track-performance.md).

The script ends by printing the exit status (for a command), the peak of each graphed figure, then the CSV, PNG and log paths. It exits with the command's own exit status, or 124 when the time limit stopped it.

## How it works

- CPU use is the change in the `/proc/stat` counters between two samples. RAM used is `MemTotal` minus `MemAvailable` from `/proc/meminfo`. This makes the script Linux only.
- The GPU figures come from `nvidia-smi -i 0`, the first NVIDIA GPU.
- The command's process group memory is the sum of RSS over every process in its group, so its child processes count too.

## Reading the graph

- Page cache and memory-mapped files count as available memory, so a program that streams a large file uses much less RAM than the file's size.
- A memory line that keeps climbing after the heavy work has finished is memory that is not being released.

## Examples

Record a command for up to two minutes:

```bash
bash ~/agent-skills/scripts/performance/track-system-performance.sh --name model-load --timeout 120 -- <command> [arguments...]
```

Record the machine while you work in another terminal:

```bash
bash ~/agent-skills/scripts/performance/track-system-performance.sh --start --name load-test
bash ~/agent-skills/scripts/performance/track-system-performance.sh --graph
bash ~/agent-skills/scripts/performance/track-system-performance.sh --stop
```
