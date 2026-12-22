# track-performance.sh

The code that [track-system-performance.sh](track-system-performance.md) and [track-process-performance.sh](track-process-performance.md) share, so both have the same modes, options, files, graph and summary. Those scripts source it. Run on its own, it prints which scripts to run and exits with status 2.

## What a script that sources it provides

| Name | What it is |
| --- | --- |
| `PERFORMANCE_KIND` | `system` or `process`. Recordings go under `performance/<kind>/`. |
| `PERFORMANCE_SCRIPT` | The absolute path of the script, so `--start` can run it again in the background. |
| `ACCEPTS_PID` | 1 when the script takes `--pid`, otherwise 0. |
| `CSV_HEADER` | The CSV header. It starts with `timestamp,epoch_seconds,elapsed_seconds`. |
| `GRAPH_SERIES` | The lines the graph draws, separated by `;`. Each is `column\|panel\|colour\|label\|dash\|summary`. Panel 1 is percent and panel 2 is MB. Dash is `solid` or `dashed`. Summary is `peak` when the summary reports the line's peak, otherwise `none`. |
| `print_usage` | Prints the script's usage. |
| `append_sample_row` | Appends one row to the CSV. Returns 1 when the process it records has gone. |

## Conventions both scripts follow

- The default interval is 2 seconds.
- CSV column names end in their unit: `_pct`, `_mb`, `_w` or `_seconds`. Memory is always in MB.
- A command after `--` runs under `setsid`, in its own process group. At the time limit the group gets SIGTERM, then SIGKILL after five seconds.
- `--start` runs the script again with `--sample-loop` in a new session. Its settings and state go in a temporary directory under `/tmp/tracking/<random run id>/`: `.out-dir` holding the recording directory, `.name`, `.interval`, `.target-pid`, `.pid`, and `.stop` while it is being stopped. Its output goes to `recorder.log` in that directory.
- The graph is drawn as an SVG and converted to PNG by ImageMagick, or by headless `google-chrome` when ImageMagick is not installed. The SVG and Chrome's profile go in a temporary directory under `/tmp/tracking/<random run id>/` and stay there after the PNG is drawn. With neither converter installed, the CSV is still written and the script says why there is no PNG.
- Every summary prints, in order: the recording started or stopped, the exit status and time limit (for a command), the peaks, then `CSV:`, `PNG:` and `Log:`.
