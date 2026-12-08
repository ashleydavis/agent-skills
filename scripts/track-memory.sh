#!/usr/bin/env bash
#
# Runs a command, records its memory usage every interval, and draws a PNG graph of it.
#
# Usage: track-memory.sh [options] -- <command> [arguments...]
# See track-memory.md beside this script.
#
# Options:
#   --interval <seconds>  How often to sample memory. Default 2.
#   --timeout <seconds>   Stop the command after this many seconds. Default 0, which means no limit.
#   --out <directory>     Where the log, CSV and PNG go. Default memory-tracking/<name>-<timestamp> in the current directory.
#   --name <name>         The name used in the output file names. Default the command's name.
#   -h, --help            Show this help.

set -u

INTERVAL=2
TIMEOUT=0
OUT_DIR=""
NAME=""

usage() {
    sed -n '3,13p' "$0" | sed 's/^# \{0,1\}//'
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

if [ "$#" -eq 0 ]; then
    echo "No command given. Put it after --." >&2
    usage >&2
    exit 2
fi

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

if [ -z "$NAME" ]; then
    NAME="$(basename "$1")"
fi
NAME="${NAME// /-}"
if [ -z "$OUT_DIR" ]; then
    OUT_DIR="$PWD/memory-tracking/$NAME-$(date +%Y%m%d-%H%M%S)"
fi
mkdir -p "$OUT_DIR" || exit 1

LOG="$OUT_DIR/$NAME.log"
CSV="$OUT_DIR/$NAME-memory.csv"
PNG="$OUT_DIR/$NAME-memory.png"
HTML="$OUT_DIR/.chart.html"
PROFILE="$OUT_DIR/.chrome-profile"

printf 'timestamp,epoch_seconds,elapsed_seconds,rss_kb,rss_mb,peak_rss_kb,vm_size_kb,threads\n' > "$CSV"

echo "Running: $*"
echo "Output: $OUT_DIR"
if [ "$TIMEOUT" -eq 0 ]; then
    echo "Time limit: none"
else
    echo "Time limit: ${TIMEOUT}s"
fi

setsid "$@" > "$LOG" 2>&1 &
pid=$!
start=$(date +%s)
timed_out=0

while kill -0 "$pid" 2>/dev/null; do
    now=$(date +%s)
    if [ -r "/proc/$pid/status" ]; then
        rss=$(awk '/^VmRSS:/{print $2}' "/proc/$pid/status")
        peak=$(awk '/^VmHWM:/{print $2}' "/proc/$pid/status")
        vsz=$(awk '/^VmSize:/{print $2}' "/proc/$pid/status")
        thr=$(awk '/^Threads:/{print $2}' "/proc/$pid/status")
        rssmb=$(( ${rss:-0} / 1024 ))
        printf '%s,%s,%s,%s,%s,%s,%s,%s\n' "$(date -Is)" "$now" "$((now - start))" "${rss:-0}" "$rssmb" "${peak:-0}" "${vsz:-0}" "${thr:-0}" >> "$CSV"
    fi
    if [ "$TIMEOUT" -gt 0 ] && [ $((now - start)) -ge "$TIMEOUT" ]; then
        timed_out=1
        echo "Time limit reached; stopping the command." >&2
        kill -TERM -- "-$pid" 2>/dev/null
        break
    fi
    sleep "$INTERVAL"
done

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

render_png() {
    if ! command -v google-chrome >/dev/null 2>&1; then
        echo "PNG not drawn: google-chrome is not installed." >&2
        return
    fi
    tmax=$(awk -F, 'NR>1 {t=$3} END {print t+0}' "$CSV")
    ymax=$(awk -F, 'NR>1 {v=$6/1024; if (v>m) m=v} END {printf "%.0f", m+0}' "$CSV")
    if [ "$tmax" -le 0 ] || [ "$ymax" -le 0 ]; then
        echo "PNG not drawn: the memory CSV has no samples." >&2
        return
    fi
    awk -F, -v tmax="$tmax" -v ymaxraw="$ymax" -v title="$NAME memory usage over time" '
    function x(t){ return x0 + (t/tmax)*(x1-x0) }
    function y(v){ return y1 - (v/ymax)*(y1-y0) }
    BEGIN{
      x0=80; y0=40; x1=1160; y1=560; ymax=int(ymaxraw/100+1)*100;
      print "<!doctype html><html><head><meta charset=\"utf-8\"><style>body{margin:0;background:#fff;font-family:sans-serif}</style></head><body>";
      print "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1200\" height=\"620\" viewBox=\"0 0 1200 620\">";
      print "<rect width=\"1200\" height=\"620\" fill=\"#ffffff\"/>";
      printf "<text x=\"600\" y=\"24\" text-anchor=\"middle\" font-size=\"16\">%s</text>\n", title;
      print "<line x1=\""x0"\" y1=\""y0"\" x2=\""x0"\" y2=\""y1"\" stroke=\"#333\"/>";
      print "<line x1=\""x0"\" y1=\""y1"\" x2=\""x1"\" y2=\""y1"\" stroke=\"#333\"/>";
      for(i=0;i<=5;i++){ v=ymax*i/5; yy=y(v); printf "<line x1=\"%d\" y1=\"%d\" x2=\"%d\" y2=\"%d\" stroke=\"#eeeeee\"/>\n", x0, yy, x1, yy; printf "<text x=\"%d\" y=\"%d\" text-anchor=\"end\" font-size=\"11\">%d</text>\n", x0-6, yy+4, v; }
      for(i=0;i<=4;i++){ t=tmax*i/4; xx=x(t); printf "<line x1=\"%d\" y1=\"%d\" x2=\"%d\" y2=\"%d\" stroke=\"#eeeeee\"/>\n", xx, y0, xx, y1; printf "<text x=\"%d\" y=\"%d\" text-anchor=\"middle\" font-size=\"11\">%d s</text>\n", xx, y1+18, t; }
    }
    NR>1{
      r1=r1 sprintf("%.1f,%.1f ", x($3+0), y($5+0));
      r2=r2 sprintf("%.1f,%.1f ", x($3+0), y(($6+0)/1024));
    }
    END{
      printf "<polyline fill=\"none\" stroke=\"#1f77b4\" stroke-width=\"2\" points=\"%s\"/>\n", r1;
      printf "<polyline fill=\"none\" stroke=\"#ff7f0e\" stroke-width=\"2\" stroke-dasharray=\"6,4\" points=\"%s\"/>\n", r2;
      print "<text x=\"1000\" y=\"60\" font-size=\"12\" fill=\"#1f77b4\">RSS MB</text>";
      print "<text x=\"1000\" y=\"78\" font-size=\"12\" fill=\"#ff7f0e\">peak RSS MB</text>";
      print "<text x=\"600\" y=\"605\" text-anchor=\"middle\" font-size=\"11\">elapsed seconds</text>";
      print "</svg></body></html>";
    }' "$CSV" > "$HTML"
    google-chrome --headless=new --disable-gpu --no-sandbox --user-data-dir="$PROFILE" --window-size=1200,620 --hide-scrollbars --screenshot="$PNG" "file://$HTML" >/dev/null 2>&1
    if [ ! -s "$PNG" ]; then
        echo "PNG not drawn: Chrome wrote no file." >&2
    fi
}

render_png

peak_kb=$(awk -F, 'NR>1 {if ($4>m) m=$4} END {print m+0}' "$CSV")
echo "Exit status: $rc"
if [ "$timed_out" -eq 1 ]; then
    echo "Stopped by the time limit."
fi
if [ "$peak_kb" -gt 0 ]; then
    printf 'Peak RSS: %d kB (%.2f GiB)\n' "$peak_kb" "$(awk -v v="$peak_kb" 'BEGIN {print v/1048576}')"
fi
echo "CSV: $CSV"
if [ -s "$PNG" ]; then
    echo "PNG: $PNG"
fi
echo "Log: $LOG"

exit "$rc"