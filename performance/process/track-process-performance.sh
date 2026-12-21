#!/usr/bin/env bash
#
# Records one process's memory and CPU over time, and draws a PNG graph of the recording.
#
# Usage: track-process-performance.sh [options] --pid <pid>
#        track-process-performance.sh --start --pid <pid> [options]
#        track-process-performance.sh --graph [--out <directory>]
#        track-process-performance.sh --stop [--out <directory>]
# See track-process-performance.md beside this script.
#
# Options:
#   --pid <pid>           The process to record. Required unless --graph or --stop is given.
#   --interval <seconds>  How often to sample. Default 2.
#   --out <directory>     Where the CSV and PNG go. Default process-performance/<name>-<timestamp> in the current directory.
#   --name <name>         The name used in the output file names. Default process-<pid>.
#   -h, --help            Show this help.
#
# Linux only: the samples are read from /proc.

set -u

SELF="$0"
MODE=""
TARGET_PID=""
INTERVAL=2
OUT_DIR=""
NAME=""
CLK_TCK="$(getconf CLK_TCK 2>/dev/null)"
if [ -z "$CLK_TCK" ]; then
    # Linux reports 100 clock ticks per second. This is the fallback when getconf is absent.
    CLK_TCK=100
fi

usage() {
    cat >&2 <<'EOF'
Usage: track-process-performance.sh [options] --pid <pid>
       track-process-performance.sh --start --pid <pid> [options]
       track-process-performance.sh --graph [--out <directory>]
       track-process-performance.sh --stop [--out <directory>]

--pid records the process in the foreground until it exits, then draws the graph.
--start begins a background recording. --graph draws the graph from the recording
so far without stopping it. --stop stops the recording and draws the graph.
Without --out, --graph and --stop use the newest recording under
process-performance/ in the current directory.

Options:
  --pid <pid>           The process to record. Required unless --graph or --stop is given.
  --interval <seconds>  How often to sample. Default 2.
  --out <directory>     Where the CSV and PNG go. Default process-performance/<name>-<timestamp> in the current directory.
  --name <name>         The name used in the output file names. Default process-<pid>.
  -h, --help            Show this help.
EOF
}

while [ "$#" -gt 0 ]; do
    case "$1" in
        --pid)
            if [ "$#" -lt 2 ]; then
                echo "--pid needs a value." >&2
                exit 2
            fi
            TARGET_PID="$2"
            shift 2
            ;;
        --interval)
            if [ "$#" -lt 2 ]; then
                echo "--interval needs a value." >&2
                exit 2
            fi
            INTERVAL="$2"
            shift 2
            ;;
        --out)
            if [ "$#" -lt 2 ]; then
                echo "--out needs a value." >&2
                exit 2
            fi
            OUT_DIR="$2"
            shift 2
            ;;
        --name)
            if [ "$#" -lt 2 ]; then
                echo "--name needs a value." >&2
                exit 2
            fi
            NAME="$2"
            shift 2
            ;;
        --start)
            MODE="start"
            shift
            ;;
        --stop)
            MODE="stop"
            shift
            ;;
        --graph)
            MODE="graph"
            shift
            ;;
        --sample-loop)
            MODE="sample-loop"
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            echo "Unknown option: $1" >&2
            usage
            exit 2
            ;;
    esac
done

case "$INTERVAL" in
    ''|*[!0-9]*)
        echo "--interval must be a whole number of seconds." >&2
        exit 2
        ;;
esac
if [ "$INTERVAL" -lt 1 ]; then
    INTERVAL=1
fi

if [ -n "$TARGET_PID" ]; then
    case "$TARGET_PID" in
        ''|*[!0-9]*)
            echo "--pid must be a whole number." >&2
            exit 2
            ;;
    esac
    if ! kill -0 "$TARGET_PID" 2>/dev/null; then
        echo "Process $TARGET_PID is not running." >&2
        exit 2
    fi
fi

CSV_HEADER='timestamp,epoch_seconds,elapsed_seconds,rss_kb,rss_mb,peak_rss_kb,vm_size_kb,threads,cpu_user_seconds,cpu_system_seconds,cpu_total_seconds,cpu_percent'

START_EPOCH=""
PREV_CPU_USER=0
PREV_CPU_SYSTEM=0
PREV_SAMPLE_NOW=0

# Writes one sample row into the CSV. The user and system CPU ticks come from
# /proc/<pid>/stat. The percentage is the CPU used during the interval since the
# previous sample, as a percentage of one core.
sample_row() {
    local csv=$1
    local target_pid=$2
    local now rss peak vsz thr rssmb cpu_user_ticks cpu_system_ticks cpu_ticks
    local previous_cpu_ticks sample_seconds cpu_percent stat_rest

    now=$(date +%s)
    if [ -z "$START_EPOCH" ]; then
        START_EPOCH=$now
    fi

    rss=$(awk '/^VmRSS:/{print $2}' "/proc/$target_pid/status" 2>/dev/null)
    peak=$(awk '/^VmHWM:/{print $2}' "/proc/$target_pid/status" 2>/dev/null)
    vsz=$(awk '/^VmSize:/{print $2}' "/proc/$target_pid/status" 2>/dev/null)
    thr=$(awk '/^Threads:/{print $2}' "/proc/$target_pid/status" 2>/dev/null)

    cpu_user_ticks=$PREV_CPU_USER
    cpu_system_ticks=$PREV_CPU_SYSTEM
    if [ -r "/proc/$target_pid/stat" ]; then
        stat_rest="$(cat "/proc/$target_pid/stat")"
        stat_rest="${stat_rest#*) }"
        read -r cpu_user_ticks cpu_system_ticks < <(printf '%s\n' "$stat_rest" | awk '{print $12, $13}')
    fi

    previous_cpu_ticks=$((PREV_CPU_USER + PREV_CPU_SYSTEM))
    cpu_ticks=$((cpu_user_ticks + cpu_system_ticks))
    sample_seconds=$((now - PREV_SAMPLE_NOW))
    cpu_percent=0
    if [ "$sample_seconds" -gt 0 ]; then
        cpu_percent=$(( (cpu_ticks - previous_cpu_ticks) * 100 / (CLK_TCK * sample_seconds) ))
    fi
    PREV_CPU_USER=$cpu_user_ticks
    PREV_CPU_SYSTEM=$cpu_system_ticks
    PREV_SAMPLE_NOW=$now

    rssmb=$(( ${rss:-0} / 1024 ))
    printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' \
        "$(date -Is)" "$now" "$((now - START_EPOCH))" \
        "${rss:-0}" "$rssmb" "${peak:-0}" "${vsz:-0}" "${thr:-0}" \
        "$((cpu_user_ticks / CLK_TCK))" "$((cpu_system_ticks / CLK_TCK))" \
        "$((cpu_ticks / CLK_TCK))" "$cpu_percent" >> "$csv"
}

# Draws the CSV as an SVG page and converts it to a PNG with ImageMagick.
render_chart() {
    local csv=$1
    local png=$2
    local svg=$3
    local name=$4

    if command -v convert >/dev/null 2>&1; then
        IM=convert
    elif command -v magick >/dev/null 2>&1; then
        IM=magick
    else
        echo "PNG not drawn: ImageMagick is not installed." >&2
        return 1
    fi

    if [ ! -f "$csv" ]; then
        echo "PNG not drawn: the CSV is missing." >&2
        return 1
    fi
    if ! awk 'END {exit(NR > 1 ? 0 : 1)}' "$csv"; then
        echo "PNG not drawn: the CSV has no samples yet." >&2
        return 1
    fi

    awk -F, -v title="$name process performance over time" '
    function x(t) { return X0 + (t / tmax) * (X1 - X0) }
    function y(v) { return Y1 - (v / YMAX) * (Y1 - Y0) }
    function yc(v) { return Y1 - (v / CPUMAX) * (Y1 - Y0) }
    function label(px, py, txt, anchor, size, col) {
        printf "<text x=\"%.1f\" y=\"%.1f\" font-family=\"DejaVu Sans, sans-serif\" font-size=\"%d\" fill=\"%s\" text-anchor=\"%s\">%s</text>\n", px, py, size, col, anchor, txt
    }
    NR == 1 { for (i = 1; i <= NF; i++) { if ($i == "cpu_percent") { cpu_col = i } } next }
    NF < 8 { next }
    {
        n++
        e[n] = $3 + 0
        rss[n] = $5 + 0
        peak[n] = $6 / 1024
        cpu[n] = ($12 == "" ? 0 : $12 + 0)
        if (e[n] > tmax) tmax = e[n]
        if (rss[n] > mrss) mrss = rss[n]
        if (peak[n] > mpeak) mpeak = peak[n]
        if (cpu[n] > mcpu) mcpu = cpu[n]
    }
    END {
        if (n < 1 || tmax <= 0) exit 1
        YMAX = int(mpeak / 100 + 1) * 100
        if (YMAX < 100) YMAX = 100
        CPUMAX = int(mcpu / 50 + 1) * 50
        if (CPUMAX < 50) CPUMAX = 50
        W = 1200; H = 620
        X0 = 80; X1 = 1120; Y0 = 60; Y1 = 540

        print "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
        printf "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%d\" height=\"%d\" viewBox=\"0 0 %d %d\">\n", W, H, W, H
        print "<rect width=\"100%\" height=\"100%\" fill=\"#ffffff\"/>"
        label(600, 32, title, "middle", 18, "#111111")
        subtitle = sprintf("Peak RSS %.0f MB, peak CPU %.0f%%", mpeak, mcpu)
        label(600, 56, subtitle, "middle", 14, "#444444")

        print "<line x1=\"80\" y1=\"60\" x2=\"80\" y2=\"540\" stroke=\"#333333\"/>"
        print "<line x1=\"80\" y1=\"540\" x2=\"1120\" y2=\"540\" stroke=\"#333333\"/>"

        for (i = 0; i <= 5; i++) {
            v = YMAX * i / 5
            yy = y(v)
            printf "<line x1=\"80\" y1=\"%.1f\" x2=\"1120\" y2=\"%.1f\" stroke=\"#eeeeee\"/>\n", yy, yy
            label(74, yy + 4, sprintf("%.0f", v), "end", 11, "#555555")
        }
        if (cpu_col) {
            print "<line x1=\"1120\" y1=\"60\" x2=\"1120\" y2=\"540\" stroke=\"#333333\"/>"
            for (i = 0; i <= 5; i++) {
                v = CPUMAX * i / 5
                yy = yc(v)
                label(1126, yy + 4, sprintf("%.0f%%", v), "start", 11, "#555555")
            }
        }
        for (i = 0; i <= 4; i++) {
            t = tmax * i / 4
            xx = x(t)
            printf "<line x1=\"%.1f\" y1=\"60\" x2=\"%.1f\" y2=\"540\" stroke=\"#f2f2f2\"/>\n", xx, xx
            label(xx, 566, sprintf("%.0f s", t), "middle", 11, "#555555")
        }

        pts = ""
        for (i = 1; i <= n; i++) { pts = pts sprintf("%.1f,%.1f ", x(e[i]), y(rss[i])) }
        printf "<polyline fill=\"none\" stroke=\"#1f77b4\" stroke-width=\"2\" points=\"%s\"/>\n", pts
        pts = ""
        for (i = 1; i <= n; i++) { pts = pts sprintf("%.1f,%.1f ", x(e[i]), y(peak[i])) }
        printf "<polyline fill=\"none\" stroke=\"#ff7f0e\" stroke-width=\"2\" stroke-dasharray=\"6,4\" points=\"%s\"/>\n", pts
        if (cpu_col) {
            pts = ""
            for (i = 1; i <= n; i++) { pts = pts sprintf("%.1f,%.1f ", x(e[i]), yc(cpu[i])) }
            printf "<polyline fill=\"none\" stroke=\"#2ca02c\" stroke-width=\"2\" points=\"%s\"/>\n", pts
        }

        label(960, 80, "RSS MB", "start", 12, "#1f77b4")
        label(960, 98, "peak RSS MB", "start", 12, "#ff7f0e")
        if (cpu_col) { label(960, 116, "CPU %", "start", 12, "#2ca02c") }
        label(600, 600, "elapsed seconds", "middle", 11, "#555555")
        print "</svg>"
    }' "$csv" > "$svg"

    if ! "$IM" -background white "$svg" "$png" >/dev/null 2>&1; then
        echo "PNG not drawn: ImageMagick failed." >&2
        return 1
    fi
    if [ ! -s "$png" ]; then
        echo "PNG not drawn: the PNG was not written." >&2
        return 1
    fi
    return 0
}

resolve_session() {
    if [ -n "$OUT_DIR" ]; then
        return
    fi
    local latest
    latest=$(ls -dt "$PWD/process-performance"/*/ 2>/dev/null | head -1)
    if [ -z "$latest" ]; then
        echo "No recording found. Start one with --start --pid <pid>." >&2
        exit 2
    fi
    OUT_DIR=${latest%/}
}

report_summary() {
    local csv=$1
    local png=$2
    local peak_rss peak_cpu total_cpu samples
    peak_rss=$(awk -F, 'NR > 1 {v = $5 + 0; if (v > m) m = v} END {printf "%.0f", m + 0}' "$csv")
    peak_cpu=$(awk -F, 'NR > 1 {v = $12 + 0; if (v > m) m = v} END {printf "%.0f", m + 0}' "$csv")
    total_cpu=$(awk -F, 'NR > 1 {v = $11 + 0} END {printf "%.0f", v + 0}' "$csv")
    samples=$(awk 'END {print NR - 1}' "$csv")
    printf 'Peak RSS: %s MB\n' "$peak_rss"
    printf 'Peak CPU: %s%%\n' "$peak_cpu"
    printf 'Total CPU time: %s s\n' "$total_cpu"
    printf 'Samples: %s\n' "$samples"
    echo "CSV: $csv"
    if [ -s "$png" ]; then
        echo "PNG: $png"
    fi
}

# The background sampler. It records until the stop file appears or the target
# process exits.
if [ "$MODE" = "sample-loop" ]; then
    if [ -z "$OUT_DIR" ] || [ -z "$TARGET_PID" ]; then
        echo "The sample loop needs --out and --pid." >&2
        exit 2
    fi
    if [ -z "$NAME" ]; then
        NAME="process-$TARGET_PID"
    fi
    CSV="$OUT_DIR/$NAME-process.csv"
    STOP_FILE="$OUT_DIR/.stop"
    trap 'exit 0' TERM INT
    START_EPOCH=$(date +%s)
    PREV_SAMPLE_NOW=$START_EPOCH
    while [ ! -f "$STOP_FILE" ]; do
        if ! kill -0 "$TARGET_PID" 2>/dev/null; then
            break
        fi
        sample_row "$CSV" "$TARGET_PID"
        sleep "$INTERVAL"
    done
    exit 0
fi

if [ "$MODE" = "start" ]; then
    if [ -z "$TARGET_PID" ]; then
        echo "--start needs --pid <pid>." >&2
        usage
        exit 2
    fi
    if [ -z "$NAME" ]; then
        NAME="process-$TARGET_PID"
    fi
    if [ -z "$OUT_DIR" ]; then
        OUT_DIR="$PWD/process-performance/$NAME-$(date +%Y%m%d-%H%M%S)"
    fi
    mkdir -p "$OUT_DIR" || exit 1
    CSV="$OUT_DIR/$NAME-process.csv"
    printf '%s\n' "$CSV_HEADER" > "$CSV"
    printf '%s\n' "$NAME" > "$OUT_DIR/.name"
    printf '%s\n' "$INTERVAL" > "$OUT_DIR/.interval"
    printf '%s\n' "$TARGET_PID" > "$OUT_DIR/.target-pid"
    setsid bash "$SELF" --sample-loop --out "$OUT_DIR" --name "$NAME" --pid "$TARGET_PID" --interval "$INTERVAL" > "$OUT_DIR/recorder.log" 2>&1 &
    pid=$!
    printf '%s\n' "$pid" > "$OUT_DIR/.pid"
    echo "Recording started: $OUT_DIR"
    echo "Target process: $TARGET_PID"
    echo "Interval: ${INTERVAL}s"
    echo "Draw the graph now: $0 --graph --out \"$OUT_DIR\""
    echo "Stop and draw the graph: $0 --stop --out \"$OUT_DIR\""
    exit 0
fi

if [ "$MODE" = "graph" ] || [ "$MODE" = "stop" ]; then
    resolve_session
    if [ -f "$OUT_DIR/.name" ]; then
        NAME=$(cat "$OUT_DIR/.name")
    fi
    if [ -z "$NAME" ]; then
        NAME="process"
    fi
    if [ -f "$OUT_DIR/.interval" ]; then
        INTERVAL=$(cat "$OUT_DIR/.interval")
    fi
    CSV="$OUT_DIR/$NAME-process.csv"
    PNG="$OUT_DIR/$NAME-process.png"
    SVG="$OUT_DIR/.chart.svg"
    if [ "$MODE" = "stop" ] && [ -f "$OUT_DIR/.pid" ]; then
        pid=$(cat "$OUT_DIR/.pid")
        touch "$OUT_DIR/.stop"
        kill -TERM "$pid" 2>/dev/null
        attempts=0
        while kill -0 "$pid" 2>/dev/null && [ "$attempts" -lt 20 ]; do
            sleep 0.5
            attempts=$((attempts + 1))
        done
        kill -KILL "$pid" 2>/dev/null
        rm -f "$OUT_DIR/.pid" "$OUT_DIR/.stop"
        echo "Recording stopped: $OUT_DIR"
    fi
    if ! render_chart "$CSV" "$PNG" "$SVG" "$NAME"; then
        echo "CSV: $CSV"
        exit 1
    fi
    report_summary "$CSV" "$PNG"
    exit 0
fi

# Foreground: record the process until it exits, then draw the graph.
if [ -z "$TARGET_PID" ]; then
    usage
    exit 2
fi
if [ -z "$NAME" ]; then
    NAME="process-$TARGET_PID"
fi
if [ -z "$OUT_DIR" ]; then
    OUT_DIR="$PWD/process-performance/$NAME-$(date +%Y%m%d-%H%M%S)"
fi
mkdir -p "$OUT_DIR" || exit 1

CSV="$OUT_DIR/$NAME-process.csv"
PNG="$OUT_DIR/$NAME-process.png"
SVG="$OUT_DIR/.chart.svg"

printf '%s\n' "$CSV_HEADER" > "$CSV"

echo "Recording process: $TARGET_PID"
echo "Output: $OUT_DIR"
echo "Interval: ${INTERVAL}s"

START_EPOCH=$(date +%s)
PREV_SAMPLE_NOW=$START_EPOCH
while kill -0 "$TARGET_PID" 2>/dev/null; do
    sample_row "$CSV" "$TARGET_PID"
    sleep "$INTERVAL"
done

if ! render_chart "$CSV" "$PNG" "$SVG" "$NAME"; then
    echo "CSV: $CSV"
    exit 1
fi

echo "Process exited: $TARGET_PID"
report_summary "$CSV" "$PNG"
exit 0
