#!/usr/bin/env bash
#
# Records the whole machine's CPU, RAM, swap, GPU utilisation, VRAM and GPU power over time,
# plus the memory of a wrapped command's process group, and draws a PNG graph. The modes and
# options are run by track-performance.sh, which this script sources.
#

set -u

PERFORMANCE_KIND=system
PERFORMANCE_SCRIPT=$(realpath "${BASH_SOURCE[0]}")
ACCEPTS_PID=0
CSV_HEADER='timestamp,epoch_seconds,elapsed_seconds,cpu_pct,ram_used_mb,swap_used_mb,gpu_util_pct,vram_used_mb,gpu_power_w,group_rss_mb'
GRAPH_SERIES='cpu_pct|1|#1f77b4|CPU|solid|peak;gpu_util_pct|1|#ff7f0e|GPU|solid|peak;ram_used_mb|2|#9467bd|RAM used|solid|peak;vram_used_mb|2|#2ca02c|VRAM used|solid|peak;group_rss_mb|2|#d62728|Group RSS|solid|peak'

#
# The CPU counters from /proc/stat at the previous sample. CPU use is the change between two
# samples, so each sample needs the one before it. They are empty before the first sample.
#
PREVIOUS_CPU_IDLE=""
PREVIOUS_CPU_TOTAL=""

#
# Prints the usage of this script.
#
print_usage() {
    cat <<'EOF'
Usage: track-system-performance.sh [options] -- <command> [arguments...]
       track-system-performance.sh --start [--interval <seconds>] [--out <directory>] [--name <name>]
       track-system-performance.sh --graph [--out <directory>]
       track-system-performance.sh --stop [--out <directory>]

Records CPU, RAM, swap, GPU utilisation, VRAM, GPU power and, for a command
given after --, the memory of its process group. Then draws a PNG graph.

  -- <command>          Run the command and record until it ends.
  --start               Record the whole machine in the background until --stop.
  --graph               Draw the graph from the recording so far. The recording continues.
  --stop                Stop the background recording and draw the graph.
  --interval <seconds>  How often to sample. Default 2.
  --timeout <seconds>   Stop the command after this long. Default 0, no limit.
  --out <directory>     The recording directory. Default performance/system/<name>-<timestamp>.
  --name <name>         The name of the files. Default the command's name, or system.
  -h, --help            Show this help.

The command is run directly, not through a shell. Use bash -c '<command line>'
for a pipeline or redirection.
EOF
}

#
# Appends one sample of the whole machine to the CSV. Takes the CSV path, the pid that leads
# the process group to measure (empty for none) and the first three CSV fields. Returns 0,
# because the machine is always there to measure.
#
append_sample_row() {
    local csv=$1
    local group_pid=$2
    local row_prefix=$3
    assert [ -f "$csv" ]
    assert [ -n "$row_prefix" ]

    local cpu_idle cpu_total
    read -r cpu_idle cpu_total <<< "$(awk '/^cpu /{ total = 0; for (i = 2; i <= 8; i++) { total += $i } print $5 + $6, total }' /proc/stat)"
    local cpu_pct=0
    if [ -n "$PREVIOUS_CPU_TOTAL" ]; then
        local total_change=$((cpu_total - PREVIOUS_CPU_TOTAL))
        local idle_change=$((cpu_idle - PREVIOUS_CPU_IDLE))
        if [ "$total_change" -gt 0 ]; then
            cpu_pct=$(( (100 * (total_change - idle_change) + total_change / 2) / total_change ))
        fi
    fi
    PREVIOUS_CPU_IDLE=$cpu_idle
    PREVIOUS_CPU_TOTAL=$cpu_total

    # RAM used is MemTotal minus MemAvailable, so page cache counts as free.
    local ram_used_mb swap_used_mb
    read -r ram_used_mb swap_used_mb <<< "$(awk '
        /^MemTotal:/ { total = $2 }
        /^MemAvailable:/ { available = $2 }
        /^SwapTotal:/ { swap_total = $2 }
        /^SwapFree:/ { swap_free = $2 }
        END { printf "%d %d", (total - available) / 1024, (swap_total - swap_free) / 1024 }
    ' /proc/meminfo)"

    local group_rss_mb=""
    if [ -n "$group_pid" ]; then
        group_rss_mb=$(ps -eo pgid=,rss= | awk -v group="$group_pid" '$1 == group { sum += $2 } END { printf "%d", sum / 1024 }')
    fi

    local gpu_util_pct=""
    local vram_used_mb=""
    local gpu_power_w=""
    if command -v nvidia-smi >/dev/null 2>&1; then
        IFS=, read -r gpu_util_pct vram_used_mb gpu_power_w <<< "$(nvidia-smi -i 0 --query-gpu=utilization.gpu,memory.used,power.draw --format=csv,noheader,nounits | head -1 | tr -d ' ')"
    fi

    printf '%s,%s,%s,%s,%s,%s,%s,%s\n' "$row_prefix" "$cpu_pct" "$ram_used_mb" "$swap_used_mb" "$gpu_util_pct" "$vram_used_mb" "$gpu_power_w" "$group_rss_mb" >> "$csv"
}

source "$(dirname "$PERFORMANCE_SCRIPT")/track-performance.sh"
run_performance_tracking "$@"
exit $?
