#!/usr/bin/env bash
#
# Records system and GPU performance, and draws a PNG graph of the recording.
#
# Usage: track-system-performance.sh [options] -- <command> [arguments...]
#        track-system-performance.sh --start [options]
#        track-system-performance.sh --graph [--out <directory>]
#        track-system-performance.sh --stop [--out <directory>]
# See track-system-performance.md beside this script.
#
# Options:
#   --interval <seconds>  How often to sample. Default 5.
#   --timeout <seconds>   Stop the command after this many seconds. Default 0, which means no limit.
#   --out <directory>     Where the CSV and PNG go. Default system-performance/<name>-<timestamp> in the current directory.
#   --name <name>         The name used in the output file names. Default the command's name, or session.
#   -h, --help            Show this help.

set -u

INTERVAL=5
TIMEOUT=0
OUT_DIR=""
NAME=""
MODE=run
PREV_IDLE=""
PREV_TOTAL=""
START=""

usage() {
    cat <<'EOF'
Usage: track-system-performance.sh [options] -- <command> [arguments...]
       track-system-performance.sh --start [options]
       track-system-performance.sh --graph [--out <directory>]
       track-system-performance.sh --stop [--out <directory>]

With a command after --, it runs the command and records CPU, RAM, swap, GPU
utilisation, VRAM, GPU power and the command's process group memory every
interval. Then it draws a PNG graph of the recording.

--start begins a background recording of the whole machine. --graph draws the
graph from the recording so far without stopping it. --stop stops the
recording and draws the graph.

Options:
  --interval <seconds>  How often to sample. Default 5.
  --timeout <seconds>   Stop the command after this many seconds. Default 0, which means no limit.
  --out <directory>     Where the CSV and PNG go. Default system-performance/<name>-<timestamp> in the current directory.
  --name <name>         The name used in the file names. Default the command's name, or session.
  -h, --help            Show this help.

The command is run directly, not through a shell, so a pipeline or redirection
needs an explicit shell:

  track-system-performance.sh -- bash -c 'sort big.txt | uniq > out.txt'
EOF
}

while [ "$#" -gt 0 ]; do
    case "$1" in
        --interval)
            [ "$#" -ge 2 ] || { echo "--interval needs a value." >&2; exit 2; }
            INTERVAL="$2"
            shift 2
            ;;
        --timeout)
            [ "$#" -ge 2 ] || { echo "--timeout needs a value." >&2; exit 2; }
            TIMEOUT="$2"
            shift 2
            ;;
        --out)
            [ "$#" -ge 2 ] || { echo "--out needs a value." >&2; exit 2; }
            OUT_DIR="$2"
            shift 2
            ;;
        --name)
            [ "$#" -ge 2 ] || { echo "--name needs a value." >&2; exit 2; }
            NAME="$2"
            shift 2
            ;;
        --start)
            MODE=start
            shift
            ;;
        --stop)
            MODE=stop
            shift
            ;;
        --graph)
            MODE=graph
            shift
            ;;
        --sample-loop)
            MODE=sample-loop
            shift
            ;;
        --)
            shift
            break
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            echo "Unknown option: $1" >&2
            usage >&2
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
case "$TIMEOUT" in
    ''|*[!0-9]*)
        echo "--timeout must be a whole number of seconds, or 0 for none." >&2
        exit 2
        ;;
esac
if [ "$INTERVAL" -lt 1 ]; then
    INTERVAL=1
fi

if command -v nvidia-smi >/dev/null 2>&1; then
    HAS_GPU=1
else
    HAS_GPU=0
fi

CSV_HEADER='time,epoch_seconds,elapsed_seconds,cpu_pct,ram_used_mb,swap_used_mb,gpu_util_pct,vram_used_mb,gpu_power_w,group_rss_mb'

read_cpu() {
    awk '/^cpu /{
        idle = $5 + $6
        total = 0
        for (i = 2; i <= 8; i++) total += $i
        print idle, total
    }' /proc/stat
}

# Writes one sample row into the CSV. A target PID limits the memory figure to
# that process group; an empty PID records no group memory.
sample_row() {
    local csv=$1
    local target_pid=$2
    local now idle total d_idle d_total cpu_pct ram_used swap_used group_rss gpu_line gpu_util vram_used gpu_power

    now=$(date +%s)
    if [ -z "$START" ]; then
        START="$now"
    fi

    read idle total <<< "$(read_cpu)"
    if [ -z "$PREV_IDLE" ]; then
        d_idle=0
        d_total=0
    else
        d_idle=$((idle - PREV_IDLE))
        d_total=$((total - PREV_TOTAL))
    fi
    if [ "$d_total" -gt 0 ]; then
        cpu_pct=$(( (100 * (d_total - d_idle) + d_total / 2) / d_total ))
    else
        cpu_pct=0
    fi
    PREV_IDLE=$idle
    PREV_TOTAL=$total

    read ram_used swap_used <<< "$(awk '
        /^MemTotal:/{t=$2}
        /^MemAvailable:/{a=$2}
        /^SwapTotal:/{st=$2}
        /^SwapFree:/{sf=$2}
        END{printf "%d %d", (t-a)/1024, (st-sf)/1024}
    ' /proc/meminfo)"

    group_rss=""
    if [ -n "$target_pid" ]; then
        group_rss=$(ps -eo pgid=,rss= 2>/dev/null | awk -v p="$target_pid" '$1 == p {s += $2} END {printf "%d", s/1024}')
    fi

    if [ "$HAS_GPU" -eq 1 ]; then
        gpu_line=$(nvidia-smi -i 0 --query-gpu=utilization.gpu,memory.used,power.draw --format=csv,noheader,nounits 2>/dev/null | head -1 | tr -d ' ')
        IFS=, read -r gpu_util vram_used gpu_power <<< "$gpu_line"
    else
        gpu_util=""
        vram_used=""
        gpu_power=""
    fi

    printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' "$(date -Is)" "$now" "$((now - START))" "$cpu_pct" "$ram_used" "$swap_used" "$gpu_util" "$vram_used" "$gpu_power" "$group_rss" >> "$csv"
}

render_chart() {
    local csv=$1
    local png=$2
    local svg=$3
    local name=$4
    local interval=$5

    if command -v convert >/dev/null 2>&1; then
        IM=convert
    elif command -v magick >/dev/null 2>&1; then
        IM=magick
    else
        echo "PNG not drawn: ImageMagick is not installed." >&2
        return
    fi

    local start_clock
    start_clock=$(awk -F, 'NR == 2 {print $1}' "$csv")
    if [ -z "$start_clock" ]; then
        echo "PNG not drawn: the performance CSV has no samples." >&2
        return
    fi

    awk -F, -v title="$name performance over time" -v started="$start_clock" -v interval="$interval" '
    function x(t) { return X0 + (t / tmax) * (X1 - X0) }
    function y1(v) { return P1Y1 - (P1Y1 - P1Y0) * v / 100 }
    function y2(v) { return P2Y1 - (P2Y1 - P2Y0) * v / MAX2 }
    function line(px1, py1, px2, py2, col, w) {
        printf "<line x1=\"%.1f\" y1=\"%.1f\" x2=\"%.1f\" y2=\"%.1f\" stroke=\"%s\" stroke-width=\"%s\"/>\n", px1, py1, px2, py2, col, w
    }
    function label(px, py, txt, anchor, size, col) {
        printf "<text x=\"%.1f\" y=\"%.1f\" font-family=\"DejaVu Sans, sans-serif\" font-size=\"%d\" fill=\"%s\" text-anchor=\"%s\">%s</text>\n", px, py, size, col, anchor, txt
    }
    function series1(arr, col, i, pts) {
        pts = ""
        for (i = 1; i <= n; i++) {
            if (arr[i] < 0) continue
            pts = pts sprintf("%.1f,%.1f ", x(e[i]), y1(arr[i]))
        }
        if (pts != "") printf "<polyline fill=\"none\" stroke=\"%s\" stroke-width=\"2.5\" points=\"%s\"/>\n", col, pts
    }
    function series2(arr, col, i, pts) {
        pts = ""
        for (i = 1; i <= n; i++) {
            if (arr[i] < 0) continue
            pts = pts sprintf("%.1f,%.1f ", x(e[i]), y2(arr[i]))
        }
        if (pts != "") printf "<polyline fill=\"none\" stroke=\"%s\" stroke-width=\"2.5\" points=\"%s\"/>\n", col, pts
    }
    NR == 1 { next }
    NF < 10 { next }
    {
        n++
        e[n] = $3 + 0
        cpu[n] = $4 + 0
        ram[n] = $5 / 1024
        gpu[n] = ($7 == "" ? -1 : $7 + 0)
        vram[n] = ($8 == "" ? -1 : $8 / 1024)
        rss[n] = ($10 == "" ? -1 : $10 / 1024)
        if (e[n] > tmax) tmax = e[n]
        if (cpu[n] > mcpu) mcpu = cpu[n]
        if (gpu[n] > mgpu) mgpu = gpu[n]
        if (ram[n] > mram) mram = ram[n]
        if (vram[n] > mvram) mvram = vram[n]
        if (rss[n] > mrss) mrss = rss[n]
        if (gpu[n] >= 0) has_gpu = 1
        if (rss[n] >= 0) has_rss = 1
    }
    END {
        if (n < 2 || tmax <= 0) exit 1
        MAX2 = mram
        if (mvram > MAX2) MAX2 = mvram
        if (mrss > MAX2) MAX2 = mrss
        MAX2 = int(MAX2 / 10 + 1) * 10
        if (MAX2 < 10) MAX2 = 10
        W = 1600; H = 1000
        X0 = 100; X1 = 1350
        P1Y0 = 150; P1Y1 = 470
        P2Y0 = 560; P2Y1 = 880

        print "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
        printf "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%d\" height=\"%d\" viewBox=\"0 0 %d %d\">\n", W, H, W, H
        print "<rect width=\"100%\" height=\"100%\" fill=\"#ffffff\"/>"
        label(X0, 46, title, "start", 30, "#111111")
        subtitle = sprintf("Peak: CPU %.0f%%", mcpu)
        if (has_gpu) subtitle = subtitle sprintf(", GPU %.0f%%", mgpu)
        subtitle = subtitle sprintf(", RAM %.1f GB", mram)
        if (has_gpu) subtitle = subtitle sprintf(", VRAM %.1f GB", mvram)
        if (has_rss) subtitle = subtitle sprintf(", group RSS %.1f GB", mrss)
        subtitle = subtitle sprintf(". Started %s", started)
        printf "<text x=\"%d\" y=\"78\" font-family=\"DejaVu Sans, sans-serif\" font-size=\"17\" fill=\"#444444\">%s</text>\n", X0, subtitle

        print "<rect x=\"100\" y=\"150\" width=\"1250\" height=\"320\" fill=\"none\" stroke=\"#cccccc\"/>"
        print "<rect x=\"100\" y=\"560\" width=\"1250\" height=\"320\" fill=\"none\" stroke=\"#cccccc\"/>"
        label(X0, P1Y0 - 12, "CPU and GPU utilisation (%)", "start", 18, "#222222")
        label(X0, P2Y0 - 12, "Memory (GB)", "start", 18, "#222222")

        for (v = 0; v <= 100; v += 25) {
            line(X0, y1(v), X1, y1(v), "#e6e6e6", 1)
            label(X0 - 14, y1(v) + 5, sprintf("%d", v), "end", 15, "#555555")
        }
        ticks = 4
        step = MAX2 / ticks
        for (i = 0; i <= ticks; i++) {
            v = i * step
            line(X0, y2(v), X1, y2(v), "#e6e6e6", 1)
            label(X0 - 14, y2(v) + 5, sprintf("%.0f", v), "end", 15, "#555555")
        }
        for (i = 0; i <= 5; i++) {
            t = tmax * i / 5
            line(x(t), P1Y0, x(t), P1Y1, "#f0f0f0", 1)
            line(x(t), P2Y0, x(t), P2Y1, "#f0f0f0", 1)
            label(x(t), P2Y1 + 28, sprintf("%.0f s", t), "middle", 15, "#555555")
        }

        series1(cpu, "#1f77b4")
        if (has_gpu) series1(gpu, "#ff7f0e")
        series2(ram, "#9467bd")
        if (has_gpu) series2(vram, "#2ca02c")
        if (has_rss) series2(rss, "#d62728")

        label(1405, 220, "CPU %", "start", 18, "#1f77b4")
        line(1365, 215, 1395, 215, "#1f77b4", 3)
        ly = 256
        if (has_gpu) {
            label(1405, ly, "GPU util %", "start", 18, "#ff7f0e")
            line(1365, ly - 5, 1395, ly - 5, "#ff7f0e", 3)
            ly += 36
        }
        label(1405, ly, "RAM used", "start", 18, "#9467bd")
        line(1365, ly - 5, 1395, ly - 5, "#9467bd", 3)
        ly += 36
        if (has_gpu) {
            label(1405, ly, "VRAM used", "start", 18, "#2ca02c")
            line(1365, ly - 5, 1395, ly - 5, "#2ca02c", 3)
            ly += 36
        }
        if (has_rss) {
            label(1405, ly, "Group RSS", "start", 18, "#d62728")
            line(1365, ly - 5, 1395, ly - 5, "#d62728", 3)
        }
        label(1365, ly + 48, sprintf("%d s samples", interval), "start", 15, "#666666")

        print "</svg>"
    }' "$csv" > "$svg"

    if ! "$IM" -background white "$svg" "$png"; then
        echo "PNG not drawn: ImageMagick failed." >&2
        return
    fi
}

resolve_session() {
    if [ -n "$OUT_DIR" ]; then
        return
    fi
    local latest
    latest=$(ls -dt "$PWD/system-performance"/*/ 2>/dev/null | head -1)
    if [ -z "$latest" ]; then
        echo "No recording found. Start one with --start." >&2
        exit 2
    fi
    OUT_DIR=${latest%/}
}

# Records the whole machine in the background until --stop removes the PID file.
if [ "$MODE" = "sample-loop" ]; then
    CSV="$OUT_DIR/$NAME-performance.csv"
    STOP_FILE="$OUT_DIR/.stop"
    trap 'exit 0' TERM INT
    while [ ! -f "$STOP_FILE" ]; do
        sample_row "$CSV" ""
        sleep "$INTERVAL"
    done
    exit 0
fi

if [ "$MODE" = "start" ]; then
    if [ -z "$NAME" ]; then
        NAME="session"
    fi
    if [ -z "$OUT_DIR" ]; then
        OUT_DIR="$PWD/system-performance/$NAME-$(date +%Y%m%d-%H%M%S)"
    fi
    mkdir -p "$OUT_DIR" || exit 1
    CSV="$OUT_DIR/$NAME-performance.csv"
    PNG="$OUT_DIR/$NAME-performance.png"
    printf '%s\n' "$CSV_HEADER" > "$CSV"
    printf '%s\n' "$NAME" > "$OUT_DIR/.name"
    printf '%s\n' "$INTERVAL" > "$OUT_DIR/.interval"
    SELF="$0"
    if [ ! -x "$SELF" ]; then
        SELF=$(command -v track-system-performance.sh 2>/dev/null || true)
    fi
    if [ -z "$SELF" ] || [ ! -f "$SELF" ]; then
        echo "Could not find this script to start the recorder." >&2
        exit 1
    fi
    setsid "$SELF" --sample-loop --out "$OUT_DIR" --name "$NAME" --interval "$INTERVAL" > "$OUT_DIR/recorder.log" 2>&1 &
    pid=$!
    printf '%s\n' "$pid" > "$OUT_DIR/.pid"
    echo "Recording started: $OUT_DIR"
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
        NAME="session"
    fi
    if [ -f "$OUT_DIR/.interval" ]; then
        INTERVAL=$(cat "$OUT_DIR/.interval")
    fi
    CSV="$OUT_DIR/$NAME-performance.csv"
    PNG="$OUT_DIR/$NAME-performance.png"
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
    render_chart "$CSV" "$PNG" "$SVG" "$NAME" "$INTERVAL"
    if [ -s "$PNG" ]; then
        echo "PNG: $PNG"
    fi
    echo "CSV: $CSV"
    exit 0
fi

if [ "$#" -eq 0 ]; then
    usage >&2
    exit 2
fi

if [ -z "$NAME" ]; then
    NAME="$(basename "$1")"
fi
NAME="${NAME// /-}"
if [ -z "$OUT_DIR" ]; then
    OUT_DIR="$PWD/system-performance/$NAME-$(date +%Y%m%d-%H%M%S)"
fi
mkdir -p "$OUT_DIR" || exit 1

LOG="$OUT_DIR/$NAME.log"
CSV="$OUT_DIR/$NAME-performance.csv"
PNG="$OUT_DIR/$NAME-performance.png"
SVG="$OUT_DIR/.chart.svg"

printf '%s\n' "$CSV_HEADER" > "$CSV"

echo "Running: $*"
echo "Output: $OUT_DIR"
echo "Interval: ${INTERVAL}s"
if [ "$TIMEOUT" -eq 0 ]; then
    echo "Time limit: none"
else
    echo "Time limit: ${TIMEOUT}s"
fi

setsid "$@" > "$LOG" 2>&1 &
pid=$!
start=$(date +%s)
START="$start"

cleanup() {
    kill -TERM -- "-$pid" 2>/dev/null
    exit 130
}
trap cleanup INT TERM

timed_out=0
while kill -0 "$pid" 2>/dev/null; do
    sample_row "$CSV" "$pid"
    now=$(date +%s)
    if [ "$TIMEOUT" -gt 0 ] && [ $((now - start)) -ge "$TIMEOUT" ]; then
        timed_out=1
        echo "Time limit reached; stopping the command." >&2
        kill -TERM -- "-$pid" 2>/dev/null
        break
    fi
    sleep "$INTERVAL"
done

trap - INT TERM

if [ "$timed_out" -eq 1 ]; then
    attempts=0
    while kill -0 "$pid" 2>/dev/null && [ "$attempts" -lt 5 ]; do
        sleep 1
        attempts=$((attempts + 1))
    done
    kill -KILL -- "-$pid" 2>/dev/null
fi

wait "$pid"
rc=$?
if [ "$timed_out" -eq 1 ]; then
    rc=124
fi

render_chart "$CSV" "$PNG" "$SVG" "$NAME" "$INTERVAL"

peak_cpu=$(awk -F, 'NR > 1 {if ($4 > m) m = $4} END {print m + 0}' "$CSV")
peak_gpu=$(awk -F, 'NR > 1 && $7 != "" {if ($7 > m) m = $7} END {print m + 0}' "$CSV")
peak_ram=$(awk -F, 'NR > 1 {v = $5 / 1024; if (v > m) m = v} END {print m + 0}' "$CSV")
peak_vram=$(awk -F, 'NR > 1 && $8 != "" {v = $8 / 1024; if (v > m) m = v} END {print m + 0}' "$CSV")
peak_rss=$(awk -F, 'NR > 1 && $10 != "" {v = $10 / 1024; if (v > m) m = v} END {print m + 0}' "$CSV")

echo "Exit status: $rc"
if [ "$timed_out" -eq 1 ]; then
    echo "Stopped by the time limit."
fi
printf 'Peak CPU: %d%%\n' "$peak_cpu"
if [ "$HAS_GPU" -eq 1 ]; then
    printf 'Peak GPU utilisation: %d%%\n' "$peak_gpu"
fi
printf 'Peak RAM used: %.1f GB\n' "$peak_ram"
if [ "$HAS_GPU" -eq 1 ]; then
    printf 'Peak VRAM used: %.1f GB\n' "$peak_vram"
fi
if awk -F, 'NR > 1 && $10 != "" {found = 1} END {exit(found ? 0 : 1)}' "$CSV"; then
    printf 'Peak group RSS: %.1f GB\n' "$peak_rss"
fi
echo "CSV: $CSV"
if [ -s "$PNG" ]; then
    echo "PNG: $PNG"
fi
echo "Log: $LOG"

exit "$rc"
