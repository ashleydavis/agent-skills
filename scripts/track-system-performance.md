# track-system-performance.sh

Records system performance over time and draws a PNG graph of the recording.

It has two ways to record. With a command after `--`, it runs that command and records while it runs. With `--start`, it records the whole machine in the background until `--stop`. Either way it records CPU, system RAM, swap, GPU utilisation, VRAM, GPU power and, for a wrapped command, the memory held by its process group.

## Usage

```bash
# Run and record one command.
bash ~/agent-skills/scripts/track-system-performance.sh [options] -- <command> [arguments...]

# Record the whole machine until stopped.
bash ~/agent-skills/scripts/track-system-performance.sh --start [options]

# Draw the graph from the recording so far, without stopping it.
bash ~/agent-skills/scripts/track-system-performance.sh --graph [--out <directory>]

# Stop the recording and draw the graph.
bash ~/agent-skills/scripts/track-system-performance.sh --stop [--out <directory>]
```

Everything after `--` is the command and its arguments. It is run directly, not through a shell, so a pipeline or redirection needs an explicit shell:

```bash
bash ~/agent-skills/scripts/track-system-performance.sh -- bash -c 'sort big.txt | uniq > out.txt'
```

`--graph` and `--stop` find the newest recording under `system-performance/` in the current directory when `--out` is left out.

The `/performance/global/start`, `/performance/global/graph` and `/performance/global/end` commands run these three modes.

## Options

- `--interval <seconds>`: how often metrics are sampled. Default 5. Must be a whole number.
- `--timeout <seconds>`: stop the wrapped command after this long. Default 0, which means no limit and the command runs until it ends on its own. When the limit is reached the whole process group is sent SIGTERM, given five seconds, then SIGKILL if it is still running. It applies to the wrapped command, not to `--start`.
- `--out <directory>`: where the files go. Default `system-performance/<name>-<timestamp>` in the current directory.
- `--name <name>`: the name used in the file names. Default the command's own name, or `session` for `--start`.
- `--start`: begin a background recording of the whole machine.
- `--graph`: draw the PNG from the CSV collected so far, while a recording continues.
- `--stop`: stop a background recording and draw the PNG.
- `-h`, `--help`: print the usage.

## What it writes, into the output directory

- `<name>-performance.csv`: one row every interval with `time`, `epoch_seconds`, `elapsed_seconds`, `cpu_pct`, `ram_used_mb`, `swap_used_mb`, `gpu_util_pct`, `vram_used_mb`, `gpu_power_w` and `group_rss_mb`. The GPU columns are empty when `nvidia-smi` is absent. The group memory column is empty for a `--start` recording.
- `<name>-performance.png`: the graph. The top panel draws CPU and GPU utilisation. The bottom panel draws system RAM, VRAM and, for a wrapped command, its process group memory. 1600 by 1000 pixels.
- `<name>.log`: everything a wrapped command wrote to stdout and stderr.
- `.chart.svg`: the drawing the PNG was made from. It is disposable.
- `.pid`, `.name`, `.interval`, `.stop`: the state of a `--start` recording.

The wrapped mode prints the exit status, whether the time limit stopped it, the peak CPU, GPU, RAM, VRAM and process group memory, and the paths it wrote. The exit status is the command's own, or 124 when the time limit stopped it.

## How it works

- A wrapped command is started with `setsid`, so it and everything it starts share a process group the script can measure and signal as a whole.
- `--start` launches the same script with `--sample-loop` in a new session. It writes samples until `--stop` creates the stop file and sends SIGTERM.
- Every interval the script reads CPU counters from `/proc/stat` and memory from `/proc/meminfo`, so this is Linux only.
- GPU figures come from `nvidia-smi -i 0` for the first NVIDIA GPU. With no NVIDIA GPU the CPU and memory figures are still recorded.
- The process group memory is the sum of RSS for every process whose process group ID matches the command, so child processes count too.
- The graph is drawn as an SVG file and converted to PNG by ImageMagick (`convert` or `magick`). Without ImageMagick the CSV is still written and the script says the PNG was skipped.

## Reading the graph

- System RAM used is `MemTotal` minus `MemAvailable`. Page cache and memory-mapped files count as available, so a program that streams a large file from disk uses much less of this figure than the file's size.
- The process group line shows memory that belongs to the command itself, including its children.
- A line that keeps climbing after the heavy work has finished is memory that is not being released.

## Examples

Record a wrapped command:

```bash
bash ~/agent-skills/scripts/track-system-performance.sh --name qwen4 --timeout 120 -- \
    magnitude models load "hf:ggml-org/Qwen4-35B-A3B-GGUF/Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf"
```

Record the whole machine while you work in another terminal:

```bash
bash ~/agent-skills/scripts/track-system-performance.sh --start --name load-test
# Do the work.
bash ~/agent-skills/scripts/track-system-performance.sh --graph --out <directory>
bash ~/agent-skills/scripts/track-system-performance.sh --stop --out <directory>
```
