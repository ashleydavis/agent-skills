# track-memory.sh

Runs any command line program, records its memory usage over time, and draws a PNG graph of the recording. The command runs exactly as given, its output goes to a log file, and its exit status is passed back.

## Usage

```bash
bash ~/agent-skills/scripts/track-memory.sh [options] -- <command> [arguments...]
```

Everything after `--` is the command and its arguments. It is run directly, not through a shell, so a pipeline or redirection needs an explicit shell:

```bash
bash ~/agent-skills/scripts/track-memory.sh -- bash -c 'sort big.txt | uniq > out.txt'
```

## Options

- `--interval <seconds>`: how often memory is sampled. Default 2. Must be a whole number.
- `--timeout <seconds>`: stop the command after this long. Default 0, which means no limit and the command runs until it ends on its own. When the limit is reached the whole process group is sent SIGTERM, given five seconds, then SIGKILL if it is still running.
- `--out <directory>`: where the files go. Default `memory-tracking/<name>-<timestamp>` in the current directory.
- `--name <name>`: the name used in the file names. Default the command's own name.
- `-h`, `--help`: print the usage.

## What it writes, into the output directory

- `<name>-memory.csv`: one row every interval with `timestamp`, `epoch_seconds`, `elapsed_seconds`, `rss_kb`, `rss_mb`, `peak_rss_kb` (the highest RSS so far), `vm_size_kb` and `threads`.
- `<name>-memory.png`: the graph. Blue is RSS at each sample, orange dashes are peak RSS. 1200 by 620 pixels.
- `<name>.log`: everything the command wrote to stdout and stderr.
- `.chart.html` and `.chrome-profile/`: the SVG page and Chromium profile the graph was made with. Both are disposable.

The script prints the exit status, whether the time limit stopped it, the peak RSS, and the paths it wrote. The exit status is the command's own, or 124 when the time limit stopped it.

## How it works

- The command is started with `setsid`, so it and everything it starts share a process group the script can signal as a whole.
- Every interval the script reads `/proc/<pid>/status` for RSS, peak RSS, virtual size and thread count. This makes it Linux only.
- With a time limit, the whole group is sent SIGTERM at the limit, then SIGKILL after five seconds.
- The graph is drawn as an SVG page and screenshotted headlessly by `google-chrome`. If Chrome is not installed the CSV is still written and the script says the PNG was skipped.

## Reading the graph

A line that rises and falls with the work is normal. A line that keeps climbing after the heavy work has finished is memory that is not being released. The orange line is the high-water mark, so it only ever goes up.

## Example

```bash
bash ~/agent-skills/scripts/track-memory.sh --name psi --timeout 900 -- \
    ~/projects/photosphere/photosphere/zig-out/bin/psi add --dry-run --db ~/photos ~/takeout
```

This records `psi` for up to fifteen minutes and writes `psi-memory.csv`, `psi-memory.png` and `psi.log` into `memory-tracking/psi-<timestamp>/` in the current directory.