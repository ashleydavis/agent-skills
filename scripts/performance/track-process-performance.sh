#!/usr/bin/env bash
#
# Records one process's memory and CPU over time and draws a PNG graph. The process is either
# a command the script runs or a running process given by its pid. The modes and options are
# run by track-performance.sh, which this script sources.
#

set -u

PERFORMANCE_KIND=process
PERFORMANCE_SCRIPT=$(realpath "${BASH_SOURCE[0]}")
ACCEPTS_PID=1
CSV_HEADER='timestamp,epoch_seconds,elapsed_seconds,cpu_pct,rss_mb,peak_rss_mb,vm_size_mb,threads,cpu_user_seconds,cpu_system_seconds'
GRAPH_SERIES='cpu_pct|1|#2ca02c|CPU|solid|peak;rss_mb|2|#1f77b4|RSS|solid|none;peak_rss_mb|2|#ff7f0e|Peak RSS|dashed|peak'

#
# Clock ticks per second, the unit of the CPU times in /proc/<pid>/stat. Linux reports 100
# when getconf is missing.
#
CLOCK_TICKS_PER_SECOND=$(getconf CLK_TCK)
if [ -z "$CLOCK_TICKS_PER_SECOND" ]; then
    CLOCK_TICKS_PER_SECOND=100
fi

#
# The process's CPU ticks and the epoch second at the previous sample. CPU use is the change
# between two samples, so each sample needs the one before it. They are empty before the
# first sample.
#
PREVIOUS_CPU_TICKS=""
PREVIOUS_SAMPLE_EPOCH=""

#
# Prints the usage of this script.
#
print_usage() {
    cat <<'EOF'
Usage: track-process-performance.sh [options] -- <command> [arguments...]
       track-process-performance.sh --pid <pid> [--interval <seconds>] [--out <directory>] [--name <name>]
       track-process-performance.sh --start --pid <pid> [--interval <seconds>] [--out <directory>] [--name <name>]
       track-process-performance.sh --graph [--out <directory>]
       track-process-performance.sh --stop [--out <directory>]

Records one process's CPU, RSS, peak RSS, virtual size and threads. Then draws
a PNG graph.

  -- <command>          Run the command and record it until it ends.
  --pid <pid>           Record a running process until it exits.
  --start --pid <pid>   Record a running process in the background until --stop or until it exits.
  --graph               Draw the graph from the recording so far. The recording continues.
  --stop                Stop the background recording and draw the graph.
  --interval <seconds>  How often to sample. Default 2.
  --timeout <seconds>   Stop the command after this long. Default 0, no limit.
  --out <directory>     The recording directory. Default performance/process/<name>-<timestamp>.
  --name <name>         The name of the files. Default the command's name, or process-<pid>.
  -h, --help            Show this help.

The command is run directly, not through a shell. Use bash -c '<command line>'
for a pipeline or redirection.
EOF
}

#
# Appends one sample of a process to the CSV. Takes the CSV path, the process's pid and the
# first three CSV fields. Returns 1 when the process has gone, so the caller ends the
# recording.
#
append_sample_row() {
    local csv=$1
    local target_pid=$2
    local row_prefix=$3
    assert [ -f "$csv" ]
    assert [ -n "$target_pid" ]

    local status_fields
    status_fields=$(awk '
        /^VmRSS:/ { rss = $2 }
        /^VmHWM:/ { peak = $2 }
        /^VmSize:/ { size = $2 }
        /^Threads:/ { threads = $2 }
        END { if (rss != "") { printf "%d,%d,%d,%d", rss / 1024, peak / 1024, size / 1024, threads } }
    ' "/proc/$target_pid/status" 2>/dev/null)
    local stat_line
    stat_line=$(cat "/proc/$target_pid/stat" 2>/dev/null)
    if [ -z "$status_fields" ] || [ -z "$stat_line" ]; then
        return 1
    fi

    # The command name in /proc/<pid>/stat can hold spaces, so the fields are counted from the
    # ") " that ends it. User and system CPU ticks are then the 12th and 13th fields.
    local cpu_user_ticks cpu_system_ticks
    read -r cpu_user_ticks cpu_system_ticks <<< "$(printf '%s\n' "${stat_line##*) }" | awk '{ print $12, $13 }')"
    local cpu_ticks=$((cpu_user_ticks + cpu_system_ticks))
    local now=${row_prefix#*,}
    now=${now%%,*}

    # The percentage is CPU time used since the previous sample as a share of one core, so a
    # process with several busy threads goes above 100.
    local cpu_pct=0
    if [ -n "$PREVIOUS_CPU_TICKS" ]; then
        local seconds=$((now - PREVIOUS_SAMPLE_EPOCH))
        if [ "$seconds" -gt 0 ]; then
            cpu_pct=$(( (cpu_ticks - PREVIOUS_CPU_TICKS) * 100 / (CLOCK_TICKS_PER_SECOND * seconds) ))
        fi
    fi
    PREVIOUS_CPU_TICKS=$cpu_ticks
    PREVIOUS_SAMPLE_EPOCH=$now

    printf '%s,%s,%s,%s,%s\n' "$row_prefix" "$cpu_pct" "$status_fields" "$((cpu_user_ticks / CLOCK_TICKS_PER_SECOND))" "$((cpu_system_ticks / CLOCK_TICKS_PER_SECOND))" >> "$csv"
}

source "$(dirname "$PERFORMANCE_SCRIPT")/track-performance.sh"
run_performance_tracking "$@"
exit $?
