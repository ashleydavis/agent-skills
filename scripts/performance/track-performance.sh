#!/usr/bin/env bash
#
# Runs the modes that track-system-performance.sh and track-process-performance.sh share:
# recording while a wrapped command runs, recording in the background until stopped, drawing
# the PNG graph and printing the summary. Each of those scripts sources this file, sets what
# one sample holds and which lines the graph draws, then calls run_performance_tracking.
#
# A script that sources this file sets:
#   PERFORMANCE_KIND    "system" or "process". Recordings go under performance/<kind>/.
#   PERFORMANCE_SCRIPT  The absolute path of that script, so --start can run it again in the
#                       background.
#   ACCEPTS_PID         1 when the script records one process given by --pid, otherwise 0.
#   CSV_HEADER          The CSV's header row. It starts with timestamp,epoch_seconds,elapsed_seconds.
#   GRAPH_SERIES        The lines the graph draws and the summary reports, separated by ";".
#                       Each is column|panel|colour|label|dash|summary. Panel 1 is the
#                       percentage panel and panel 2 the memory panel. Dash is "solid" or
#                       "dashed". Summary is "peak" when the summary reports the peak, or
#                       "none".
# and defines:
#   print_usage         Prints the script's usage.
#   append_sample_row   Takes the CSV path, the target pid (empty for none) and the first
#                       three CSV fields, and appends one row. Returns 1 when the target
#                       process has gone.
#

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
    echo "track-performance.sh is sourced by track-system-performance.sh and track-process-performance.sh. Run one of those instead." >&2
    exit 2
fi

#
# Seconds between samples when --interval is not given. Two seconds catches a spike in memory
# or CPU that lasts only a few seconds.
#
DEFAULT_INTERVAL_SECONDS=2

#
# Seconds a process group is given to exit after SIGTERM before it is sent SIGKILL. Five
# seconds lets a program flush its output and remove its temporary files.
#
TERMINATE_GRACE_SECONDS=5

#
# Crashes the script when a condition that the code guarantees is false, because carrying on
# would record or report wrong figures. The arguments are a test command, such as [ -d "$dir" ].
#
assert() {
    if ! "$@"; then
        echo "Assertion failed in ${FUNCNAME[1]}: $*" >&2
        exit 70
    fi
}

#
# Prints an error about how the script was invoked, then the usage, and exits with status 2,
# so a mistyped option stops the run before anything is recorded.
#
fail_usage() {
    echo "$1" >&2
    print_usage >&2
    exit 2
}

#
# Checks that an option's value is a whole number, so the sampling and timing arithmetic
# gets a number it can use. Takes the option name and its value.
#
check_whole_number() {
    case "$2" in
        ''|*[!0-9]*)
            fail_usage "$1 must be a whole number."
            ;;
    esac
}

#
# Creates a directory under /tmp/tracking with a random run id for temporary tracking files
# such as recorder state and graph working files. Prints the directory path.
#
create_tracking_tmp_dir() {
    if ! mkdir -p /tmp/tracking; then
        echo "Could not create /tmp/tracking." >&2
        return 1
    fi
    mktemp -d /tmp/tracking/XXXXXXXXXX
}

#
# Prints the directory under /tmp/tracking that holds the background recording state for a
# recording directory, choosing the newest match. Takes the recording directory path and
# returns 0 when it prints a path or 1 when no match is present.
#
find_tracking_state_dir() {
    local out_dir=$1
    local candidate
    local newest=""
    local newest_time=0
    local modified
    for candidate in /tmp/tracking/*/; do
        if [ ! -f "$candidate/.out-dir" ]; then
            continue
        fi
        if [ "$(cat "$candidate/.out-dir")" != "$out_dir" ]; then
            continue
        fi
        modified=$(stat -c %Y "$candidate/.out-dir" 2>/dev/null || echo 0)
        if [ -z "$newest" ] || [ "$modified" -gt "$newest_time" ]; then
            newest=${candidate%/}
            newest_time=$modified
        fi
    done
    if [ -z "$newest" ]; then
        return 1
    fi
    printf '%s\n' "$newest"
}

#
# Prints the directory a new recording goes in, named after the recording and the time it
# started, so recordings sort by time and never overwrite each other.
#
recording_directory() {
    assert [ -n "$1" ]
    printf '%s\n' "$PWD/performance/$PERFORMANCE_KIND/$1-$(date +%Y%m%d-%H%M%S)"
}

#
# Prints the newest recording directory under performance/<kind>/ in the current directory,
# for --graph and --stop when --out is left out. Prints an error and exits with status 2 when
# there is none.
#
newest_recording_directory() {
    local parent="$PWD/performance/$PERFORMANCE_KIND"
    local newest
    newest=$(ls -dt "$parent"/*/ 2>/dev/null | head -1)
    if [ -z "$newest" ]; then
        echo "No recording found under $parent. Start one with --start, or give --out <directory>." >&2
        exit 2
    fi
    printf '%s\n' "${newest%/}"
}

#
# Appends one sample to the CSV. Takes the CSV path, the target pid (empty for none) and the
# epoch second the recording started. Returns 1 when the target process has gone.
#
write_sample_row() {
    assert [ -f "$1" ]
    assert [ -n "$3" ]
    local now
    now=$(date +%s)
    append_sample_row "$1" "$2" "$(date -Is),$now,$((now - $3))"
}

#
# Sends SIGTERM to a process group, waits for it to exit, then sends SIGKILL if it is still
# running. Takes the group's leader pid. The wrapped command and everything it started are in
# that group, so none of them is left running.
#
stop_process_group() {
    assert [ -n "$1" ]
    local waited=0
    if ! kill -0 -- "-$1" 2>/dev/null; then
        return 0
    fi
    kill -TERM -- "-$1"
    while kill -0 -- "-$1" 2>/dev/null; do
        if [ "$waited" -ge "$TERMINATE_GRACE_SECONDS" ]; then
            echo "Process group $1 is still running ${TERMINATE_GRACE_SECONDS}s after SIGTERM. Sending SIGKILL." >&2
            kill -KILL -- "-$1"
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done
}

#
# Draws the CSV as an SVG, so render_graph can convert it to the PNG. Takes the CSV and SVG
# paths, the recording name and the interval. The lines drawn come from GRAPH_SERIES. Returns
# 1 and prints why when no SVG was drawn.
#
write_graph_svg() {
    local csv=$1
    local svg=$2
    local name=$3
    local interval=$4
    assert [ -n "$name" ]
    assert [ -n "$GRAPH_SERIES" ]

    if [ ! -f "$csv" ]; then
        echo "PNG not drawn: $csv does not exist." >&2
        return 1
    fi

    awk -F, -v title="$name $PERFORMANCE_KIND performance over time" -v interval="$interval" -v spec="$GRAPH_SERIES" '
    function x_position(seconds) {
        return X0 + (seconds / tmax) * (X1 - X0)
    }
    function y_position(panel, value) {
        return panel_bottom[panel] - (panel_bottom[panel] - panel_top[panel]) * value / scale[panel]
    }
    function draw_line(x1, y1, x2, y2, colour, width) {
        printf "<line x1=\"%.1f\" y1=\"%.1f\" x2=\"%.1f\" y2=\"%.1f\" stroke=\"%s\" stroke-width=\"%s\"/>\n", x1, y1, x2, y2, colour, width
    }
    function draw_text(x, y, text, anchor, size, colour) {
        printf "<text x=\"%.1f\" y=\"%.1f\" font-family=\"DejaVu Sans, sans-serif\" font-size=\"%d\" fill=\"%s\" text-anchor=\"%s\">%s</text>\n", x, y, size, colour, anchor, text
    }
    function unit_of(column) {
        if (column ~ /_pct$/) {
            return "%"
        }
        if (column ~ /_mb$/) {
            return " MB"
        }
        if (column ~ /_w$/) {
            return " W"
        }
        return ""
    }
    function peak_label(label) {
        if (label ~ /^Peak /) {
            return substr(label, 6)
        }
        return label
    }
    function memory_scale(value, step) {
        if (value <= 10) {
            return 10
        }
        step = 1
        while (step * 10 < value) {
            step = step * 10
        }
        step = step / 2
        return int(value / step + 1) * step
    }
    BEGIN {
        series_count = split(spec, items, ";")
        for (s = 1; s <= series_count; s++) {
            split(items[s], fields, "|")
            series_column[s] = fields[1]
            series_panel[s] = fields[2] + 0
            series_colour[s] = fields[3]
            series_label[s] = fields[4]
            series_reports_peak[s] = (fields[6] == "peak")
            series_dash[s] = fields[5]
        }
    }
    NR == 1 {
        for (i = 1; i <= NF; i++) {
            column_index[$i] = i
        }
        for (s = 1; s <= series_count; s++) {
            series_index[s] = column_index[series_column[s]]
        }
        elapsed_index = column_index["elapsed_seconds"]
        next
    }
    {
        n++
        if (n == 1) {
            started = $1
        }
        elapsed[n] = $elapsed_index + 0
        if (elapsed[n] > tmax) {
            tmax = elapsed[n]
        }
        for (s = 1; s <= series_count; s++) {
            field = $(series_index[s])
            if (series_index[s] == 0 || field == "") {
                continue
            }
            present[s, n] = 1
            value[s, n] = field + 0
            has_values[s] = 1
            if (field + 0 > peak[s]) {
                peak[s] = field + 0
            }
            if (field + 0 > panel_peak[series_panel[s]]) {
                panel_peak[series_panel[s]] = field + 0
            }
        }
    }
    END {
        if (n < 2 || tmax <= 0) {
            exit 3
        }
        W = 1600
        H = 1000
        X0 = 100
        X1 = 1350
        panel_top[1] = 150
        panel_bottom[1] = 470
        panel_top[2] = 560
        panel_bottom[2] = 880
        scale[1] = 100
        if (panel_peak[1] > 100) {
            scale[1] = int(panel_peak[1] / 25 + 1) * 25
        }
        scale[2] = memory_scale(panel_peak[2])

        # The percentage scale is a multiple of 25 and the memory scale a multiple of five, so
        # these divide each into whole numbers.
        grid_lines[1] = 4
        grid_lines[2] = 5

        print "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
        printf "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%d\" height=\"%d\" viewBox=\"0 0 %d %d\">\n", W, H, W, H
        print "<rect width=\"100%\" height=\"100%\" fill=\"#ffffff\"/>"
        draw_text(X0, 46, title, "start", 30, "#111111")
        subtitle = ""
        for (s = 1; s <= series_count; s++) {
            if (!has_values[s] || !series_reports_peak[s]) {
                continue
            }
            if (subtitle == "") {
                subtitle = "Peak: "
            } else {
                subtitle = subtitle ", "
            }
            subtitle = subtitle sprintf("%s %.0f%s", peak_label(series_label[s]), peak[s], unit_of(series_column[s]))
        }
        subtitle = subtitle ". Started " started
        draw_text(X0, 78, subtitle, "start", 17, "#444444")

        for (panel = 1; panel <= 2; panel++) {
            printf "<rect x=\"%d\" y=\"%d\" width=\"%d\" height=\"%d\" fill=\"none\" stroke=\"#cccccc\"/>\n", X0, panel_top[panel], X1 - X0, panel_bottom[panel] - panel_top[panel]
            for (i = 0; i <= grid_lines[panel]; i++) {
                level = scale[panel] * i / grid_lines[panel]
                draw_line(X0, y_position(panel, level), X1, y_position(panel, level), "#e6e6e6", 1)
                draw_text(X0 - 14, y_position(panel, level) + 5, sprintf("%.0f", level), "end", 15, "#555555")
            }
            for (i = 0; i <= 5; i++) {
                draw_line(x_position(tmax * i / 5), panel_top[panel], x_position(tmax * i / 5), panel_bottom[panel], "#f0f0f0", 1)
            }
        }
        draw_text(X0, panel_top[1] - 12, "Utilisation (%)", "start", 18, "#222222")
        draw_text(X0, panel_top[2] - 12, "Memory (MB)", "start", 18, "#222222")
        for (i = 0; i <= 5; i++) {
            draw_text(x_position(tmax * i / 5), panel_bottom[2] + 28, sprintf("%.0f s", tmax * i / 5), "middle", 15, "#555555")
        }

        legend_y = 220
        for (s = 1; s <= series_count; s++) {
            if (!has_values[s]) {
                continue
            }
            points = ""
            for (i = 1; i <= n; i++) {
                if ((s, i) in present) {
                    points = points sprintf("%.1f,%.1f ", x_position(elapsed[i]), y_position(series_panel[s], value[s, i]))
                }
            }
            dash = ""
            if (series_dash[s] == "dashed") {
                dash = " stroke-dasharray=\"8,5\""
            }
            printf "<polyline fill=\"none\" stroke=\"%s\" stroke-width=\"2.5\"%s points=\"%s\"/>\n", series_colour[s], dash, points
            printf "<line x1=\"1365\" y1=\"%d\" x2=\"1395\" y2=\"%d\" stroke=\"%s\" stroke-width=\"3\"%s/>\n", legend_y - 5, legend_y - 5, series_colour[s], dash
            draw_text(1405, legend_y, series_label[s], "start", 18, series_colour[s])
            legend_y += 36
        }
        draw_text(1365, legend_y + 12, sprintf("%d s samples", interval), "start", 15, "#666666")
        print "</svg>"
    }' "$csv" > "$svg"
    local awk_status=$?
    if [ "$awk_status" -eq 3 ]; then
        echo "PNG not drawn: $csv has fewer than two samples." >&2
        return 1
    fi
    if [ "$awk_status" -ne 0 ]; then
        echo "PNG not drawn: awk failed with status $awk_status while drawing $svg." >&2
        return 1
    fi
}

#
# Draws the CSV as the PNG graph. Takes the CSV and PNG paths, the recording name and the
# interval. The SVG and the converter's files go in a temporary directory under
# /tmp/tracking/<random run id>, keeping the recording directory to the CSV, PNG and logs.
# Returns 1 and prints why when no PNG was drawn.
#
render_graph() {
    local csv=$1
    local png=$2
    local name=$3
    local interval=$4
    assert [ -n "$png" ]
    local work_dir
    if ! work_dir=$(create_tracking_tmp_dir); then
        echo "PNG not drawn: could not create a work directory under /tmp/tracking." >&2
        return 1
    fi
    local graph_status=0
    if write_graph_svg "$csv" "$work_dir/chart.svg" "$name" "$interval"; then
        if ! convert_svg_to_png "$work_dir/chart.svg" "$png" "$work_dir"; then
            graph_status=1
        fi
    else
        graph_status=1
    fi
    return "$graph_status"
}

#
# Converts the graph's SVG to the PNG with ImageMagick, or with headless Chrome when
# ImageMagick is not installed. Takes the SVG and PNG paths and the work directory Chrome
# keeps its profile and output in. Returns 1 and prints why when no PNG was written.
#
convert_svg_to_png() {
    local svg=$1
    local png=$2
    local work_dir=$3
    assert [ -s "$svg" ]
    assert [ -d "$work_dir" ]
    rm -f "$png"
    if command -v magick >/dev/null 2>&1; then
        magick -background white "$svg" "$png"
    else
        if command -v convert >/dev/null 2>&1; then
            convert -background white "$svg" "$png"
        else
            if command -v google-chrome >/dev/null 2>&1; then
                # Chrome prints routine messages on every run, so its output is shown only when
                # it writes no PNG.
                if ! google-chrome --headless=new --disable-gpu --no-sandbox --user-data-dir="$work_dir/chrome-profile" --window-size=1600,1000 --hide-scrollbars --default-background-color=ffffffff --screenshot="$png" "file://$svg" > "$work_dir/chrome.log" 2>&1 || [ ! -s "$png" ]; then
                    cat "$work_dir/chrome.log" >&2
                fi
            else
                echo "PNG not drawn: neither ImageMagick nor google-chrome is installed." >&2
                return 1
            fi
        fi
    fi
    if [ ! -s "$png" ]; then
        echo "PNG not drawn: the converter wrote no file at $png." >&2
        return 1
    fi
}

#
# Prints the peak of every graphed column that has values, so the human sees the headline
# figures without opening the PNG. Takes the CSV path.
#
print_peaks() {
    assert [ -f "$1" ]
    assert [ -n "$GRAPH_SERIES" ]
    awk -F, -v spec="$GRAPH_SERIES" '
    BEGIN {
        series_count = split(spec, items, ";")
        for (s = 1; s <= series_count; s++) {
            split(items[s], fields, "|")
            series_column[s] = fields[1]
            series_label[s] = fields[4]
            series_reports_peak[s] = (fields[6] == "peak")
        }
    }
    NR == 1 {
        for (i = 1; i <= NF; i++) {
            column_index[$i] = i
        }
        next
    }
    {
        for (s = 1; s <= series_count; s++) {
            field = $(column_index[series_column[s]])
            if (column_index[series_column[s]] == 0 || field == "") {
                continue
            }
            has_values[s] = 1
            if (field + 0 > peak[s]) {
                peak[s] = field + 0
            }
        }
    }
    END {
        for (s = 1; s <= series_count; s++) {
            if (!has_values[s] || !series_reports_peak[s]) {
                continue
            }
            unit = ""
            if (series_column[s] ~ /_pct$/) {
                unit = "%"
            }
            if (series_column[s] ~ /_mb$/) {
                unit = " MB"
            }
            label = "Peak " series_label[s]
            if (series_label[s] ~ /^Peak /) {
                label = series_label[s]
            }
            printf "%s: %.0f%s\n", label, peak[s], unit
        }
    }' "$1"
}

#
# Prints the paths of the files a recording wrote, last in every summary so the human can
# open them. Takes the CSV, PNG and command log paths. The log path is empty for a recording
# with no wrapped command.
#
print_paths() {
    assert [ -n "$1" ]
    assert [ -n "$2" ]
    echo "CSV: $1"
    if [ -s "$2" ]; then
        echo "PNG: $2"
    fi
    if [ -n "$3" ]; then
        echo "Log: $3"
    fi
}

#
# Runs a command, records a sample every interval while it runs, stops it at the time limit,
# then draws the graph and prints the summary. Takes the name, the recording directory, the
# interval, the time limit (0 for none) and the command. Returns the command's exit status,
# or 124 when the time limit stopped it.
#
record_wrapped_command() {
    local name=$1
    local out_dir=$2
    local interval=$3
    local timeout=$4
    shift 4
    assert [ "$#" -gt 0 ]
    assert [ -d "$out_dir" ]
    local csv="$out_dir/$name.csv"
    local log="$out_dir/$name.log"
    printf '%s\n' "$CSV_HEADER" > "$csv"

    echo "Running: $*"
    echo "Recording: $out_dir"
    echo "Interval: ${interval}s"
    if [ "$timeout" -eq 0 ]; then
        echo "Time limit: none"
    else
        echo "Time limit: ${timeout}s"
    fi

    # setsid puts the command and everything it starts in one process group, led by the
    # command's own pid, so the group can be measured and stopped as a whole.
    setsid "$@" > "$log" 2>&1 &
    local command_pid=$!
    local start_epoch
    start_epoch=$(date +%s)
    trap "stop_process_group $command_pid; exit 130" INT TERM

    local timed_out=0
    while kill -0 "$command_pid" 2>/dev/null; do
        if ! write_sample_row "$csv" "$command_pid" "$start_epoch"; then
            break
        fi
        if [ "$timeout" -gt 0 ]; then
            if [ $(($(date +%s) - start_epoch)) -ge "$timeout" ]; then
                timed_out=1
                echo "Time limit reached. Stopping the command." >&2
                stop_process_group "$command_pid"
                break
            fi
        fi
        sleep "$interval"
    done
    trap - INT TERM

    wait "$command_pid"
    local exit_status=$?
    if [ "$timed_out" -eq 1 ]; then
        exit_status=124
    fi

    render_graph "$csv" "$out_dir/$name.png" "$name" "$interval"
    echo "Exit status: $exit_status"
    if [ "$timed_out" -eq 1 ]; then
        echo "Stopped by the time limit."
    fi
    print_peaks "$csv"
    print_paths "$csv" "$out_dir/$name.png" "$log"
    return "$exit_status"
}

#
# Records a running process in the foreground until it exits, then draws the graph and prints
# the summary. Takes the name, the recording directory, the interval and the pid. Returns 1
# when no PNG was drawn.
#
record_running_process() {
    local name=$1
    local out_dir=$2
    local interval=$3
    local target_pid=$4
    assert [ -n "$target_pid" ]
    assert [ -d "$out_dir" ]
    local csv="$out_dir/$name.csv"
    printf '%s\n' "$CSV_HEADER" > "$csv"

    echo "Recording process: $target_pid"
    echo "Recording: $out_dir"
    echo "Interval: ${interval}s"

    local start_epoch
    start_epoch=$(date +%s)
    while kill -0 "$target_pid" 2>/dev/null; do
        if ! write_sample_row "$csv" "$target_pid" "$start_epoch"; then
            break
        fi
        sleep "$interval"
    done

    echo "Process exited: $target_pid"
    local graph_status=0
    if ! render_graph "$csv" "$out_dir/$name.png" "$name" "$interval"; then
        graph_status=1
    fi
    print_peaks "$csv"
    print_paths "$csv" "$out_dir/$name.png" ""
    return "$graph_status"
}

#
# Starts the background recorder in its own session, so it keeps running after the shell that
# started it exits. Takes the name, the recording directory, the interval and the target pid
# (empty to record no process). The recording's settings and state go in a temporary
# directory under /tmp/tracking, where --graph, --stop and the recorder read them.
#
start_background_recording() {
    local name=$1
    local out_dir=$2
    local interval=$3
    local target_pid=$4
    assert [ -d "$out_dir" ]
    assert [ -f "$PERFORMANCE_SCRIPT" ]
    local state_dir
    if ! state_dir=$(create_tracking_tmp_dir); then
        echo "Could not create a temporary state directory for the recording." >&2
        exit 1
    fi
    printf '%s\n' "$CSV_HEADER" > "$out_dir/$name.csv"
    printf '%s\n' "$out_dir" > "$state_dir/.out-dir"
    printf '%s\n' "$name" > "$state_dir/.name"
    printf '%s\n' "$interval" > "$state_dir/.interval"
    if [ -n "$target_pid" ]; then
        printf '%s\n' "$target_pid" > "$state_dir/.target-pid"
    fi
    setsid bash "$PERFORMANCE_SCRIPT" --sample-loop --state-dir "$state_dir" > "$state_dir/recorder.log" 2>&1 &
    printf '%s\n' "$!" > "$state_dir/.pid"

    echo "Recording started: $out_dir"
    echo "Temporary state: $state_dir"
    if [ -n "$target_pid" ]; then
        echo "Recording process: $target_pid"
    fi
    echo "Interval: ${interval}s"
    echo "Draw the graph now: $PERFORMANCE_SCRIPT --graph --out \"$out_dir\""
    echo "Stop and draw the graph: $PERFORMANCE_SCRIPT --stop --out \"$out_dir\""
}

#
# The background recorder started by --start. Appends a sample every interval until --stop
# creates the stop file or the target process exits. It has no other end, because it records
# for as long as the human is working.
#
run_sample_loop() {
    local state_dir=$1
    assert [ -f "$state_dir/.out-dir" ]
    assert [ -f "$state_dir/.name" ]
    assert [ -f "$state_dir/.interval" ]
    local out_dir
    out_dir=$(cat "$state_dir/.out-dir")
    local name
    name=$(cat "$state_dir/.name")
    local interval
    interval=$(cat "$state_dir/.interval")
    local target_pid=""
    if [ -f "$state_dir/.target-pid" ]; then
        target_pid=$(cat "$state_dir/.target-pid")
    fi
    local start_epoch
    start_epoch=$(date +%s)
    trap 'exit 0' TERM INT
    while [ ! -f "$state_dir/.stop" ]; do
        if ! write_sample_row "$out_dir/$name.csv" "$target_pid" "$start_epoch"; then
            echo "Process $target_pid exited. The recording ended."
            return 0
        fi
        sleep "$interval"
    done
}

#
# Stops the background recorder of a recording directory, waiting for it to exit so the CSV
# is complete before the graph is drawn. Takes the recording directory and its temporary
# state directory.
#
stop_background_recording() {
    local out_dir=$1
    local state_dir=$2
    assert [ -d "$state_dir" ]
    if [ ! -f "$state_dir/.pid" ]; then
        echo "The recording in $out_dir was already stopped."
        return 0
    fi
    local recorder_pid
    recorder_pid=$(cat "$state_dir/.pid")
    assert [ -n "$recorder_pid" ]
    touch "$state_dir/.stop"
    if kill -0 "$recorder_pid" 2>/dev/null; then
        kill -TERM "$recorder_pid"
        local waited=0
        while kill -0 "$recorder_pid" 2>/dev/null; do
            if [ "$waited" -ge "$TERMINATE_GRACE_SECONDS" ]; then
                echo "The recorder $recorder_pid is still running ${TERMINATE_GRACE_SECONDS}s after SIGTERM. Sending SIGKILL." >&2
                kill -KILL "$recorder_pid"
                break
            fi
            sleep 1
            waited=$((waited + 1))
        done
    fi
    rm -f "$state_dir/.pid" "$state_dir/.stop"
    echo "Recording stopped: $out_dir"
}

#
# Draws the graph of a background recording and prints the summary, after stopping the
# recorder when the mode is stop. Takes the mode (graph or stop) and the recording directory.
# Returns 1 when no PNG was drawn.
#
finish_background_recording() {
    local mode=$1
    local out_dir=$2
    if [ "$mode" != "stop" ]; then
        assert [ "$mode" = "graph" ]
    fi
    local state_dir
    if ! state_dir=$(find_tracking_state_dir "$out_dir"); then
        echo "No temporary state found for $out_dir under /tmp/tracking. Start a recording with --start." >&2
        exit 2
    fi
    local name
    name=$(cat "$state_dir/.name")
    local interval
    interval=$(cat "$state_dir/.interval")
    if [ "$mode" = "stop" ]; then
        stop_background_recording "$out_dir" "$state_dir"
    fi
    local graph_status=0
    if ! render_graph "$out_dir/$name.csv" "$out_dir/$name.png" "$name" "$interval"; then
        graph_status=1
    fi
    print_peaks "$out_dir/$name.csv"
    print_paths "$out_dir/$name.csv" "$out_dir/$name.png" ""
    return "$graph_status"
}

#
# Reads the options, checks they fit the mode and runs the mode. Takes the script's arguments.
# Returns the exit status the script exits with.
#
run_performance_tracking() {
    assert [ -n "$PERFORMANCE_KIND" ]
    assert [ -n "$CSV_HEADER" ]
    if [ "$#" -eq 0 ]; then
        print_usage >&2
        exit 2
    fi

    local mode=""
    local target_pid=""
    local interval=""
    local timeout=""
    local out_dir=""
    local name=""
    local state_dir=""
    local has_command=0
    while [ "$#" -gt 0 ]; do
        case "$1" in
            --pid|--interval|--timeout|--out|--name|--state-dir)
                if [ "$#" -lt 2 ]; then
                    fail_usage "$1 needs a value."
                fi
                case "$1" in
                    --pid)
                        if [ "$ACCEPTS_PID" -ne 1 ]; then
                            fail_usage "Unknown option: --pid"
                        fi
                        target_pid=$2
                        ;;
                    --interval)
                        interval=$2
                        ;;
                    --timeout)
                        timeout=$2
                        ;;
                    --out)
                        out_dir=$2
                        ;;
                    --name)
                        name=$2
                        ;;
                    --state-dir)
                        state_dir=$2
                        ;;
                esac
                shift 2
                ;;
            --start|--graph|--stop|--sample-loop)
                if [ -n "$mode" ]; then
                    fail_usage "Give only one of --start, --graph and --stop."
                fi
                mode=${1#--}
                shift
                ;;
            --)
                shift
                has_command=1
                break
                ;;
            -h|--help)
                print_usage
                exit 0
                ;;
            *)
                fail_usage "Unknown option: $1"
                ;;
        esac
    done

    if [ "$has_command" -eq 1 ]; then
        if [ "$#" -eq 0 ]; then
            fail_usage "No command given after --."
        fi
        if [ -n "$mode" ]; then
            fail_usage "--$mode does not take a command. Give the command after -- on its own."
        fi
        if [ -n "$target_pid" ]; then
            fail_usage "Give either --pid or a command after --."
        fi
        mode=wrapped
    fi
    if [ -z "$mode" ]; then
        if [ -n "$target_pid" ]; then
            mode=pid
        else
            fail_usage "Give a command after --, or one of --start, --graph and --stop."
        fi
    fi
    if [ -n "$state_dir" ] && [ "$mode" != "sample-loop" ]; then
        fail_usage "--state-dir is used only by the background recorder."
    fi

    if [ -n "$interval" ]; then
        check_whole_number --interval "$interval"
        if [ "$interval" -lt 1 ]; then
            fail_usage "--interval must be at least 1."
        fi
    fi
    if [ -n "$timeout" ]; then
        check_whole_number --timeout "$timeout"
        if [ "$mode" != "wrapped" ]; then
            fail_usage "--timeout applies only to a command given after --."
        fi
    fi
    if [ -n "$target_pid" ]; then
        check_whole_number --pid "$target_pid"
        if ! kill -0 "$target_pid" 2>/dev/null; then
            fail_usage "Process $target_pid is not running."
        fi
    fi

    case "$mode" in
        sample-loop)
            assert [ -n "$state_dir" ]
            run_sample_loop "$state_dir"
            return 0
            ;;
        graph|stop)
            if [ -n "$interval" ] || [ -n "$name" ] || [ -n "$target_pid" ]; then
                fail_usage "--$mode takes only --out."
            fi
            if [ -z "$out_dir" ]; then
                if ! out_dir=$(newest_recording_directory); then
                    exit 2
                fi
            fi
            finish_background_recording "$mode" "$out_dir"
            return $?
            ;;
    esac

    if [ "$mode" = "start" ] && [ "$ACCEPTS_PID" -eq 1 ] && [ -z "$target_pid" ]; then
        fail_usage "--start needs --pid <pid>."
    fi
    if [ -z "$interval" ]; then
        interval=$DEFAULT_INTERVAL_SECONDS
    fi
    if [ -z "$name" ]; then
        if [ "$mode" = "wrapped" ]; then
            name=$(basename "$1")
        else
            if [ -n "$target_pid" ]; then
                name="process-$target_pid"
            else
                name=$PERFORMANCE_KIND
            fi
        fi
    fi
    name=${name// /-}
    if [ -z "$out_dir" ]; then
        out_dir=$(recording_directory "$name")
    fi
    mkdir -p "$out_dir" || exit 1

    case "$mode" in
        start)
            start_background_recording "$name" "$out_dir" "$interval" "$target_pid"
            return 0
            ;;
        pid)
            record_running_process "$name" "$out_dir" "$interval" "$target_pid"
            return $?
            ;;
        wrapped)
            record_wrapped_command "$name" "$out_dir" "$interval" "${timeout:-0}" "$@"
            return $?
            ;;
    esac
    assert false
}
