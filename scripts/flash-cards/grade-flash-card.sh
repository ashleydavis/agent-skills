#!/usr/bin/env bash
# Records a grade for the current card of a flash card set and schedules its next showing, using a simplified form of the SM-2 schedule.
set -euo pipefail

print_usage() {
    echo "Usage: grade-flash-card.sh <set-directory> <again|hard|good|easy> [--replace]"
    echo "Grades the set's current card and prints its new interval and due date."
    echo "--replace undoes the card's last grade first, so a grade given by mistake can be changed."
    echo "A card picked as practice keeps its schedule, and the grade is not recorded."
}

if [[ $# -lt 2 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
grade="$2"
replace="no"
if [[ $# -ge 3 ]]; then
    if [[ "$3" == "--replace" ]]; then
        replace="yes"
    else
        print_usage
        exit 1
    fi
fi
case "$grade" in
    again|hard|good|easy) ;;
    *)
        print_usage
        exit 1
        ;;
esac

cards_file="$set_directory/cards.md"
script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
today="${FLASH_CARDS_TODAY:-$(date +%F)}"
# The ease never falls below 130%, so a card forgotten often still has its interval grow.
ease_minimum=130
# About a hundred years, longer than anyone needs a card scheduled.
interval_maximum=36500
# A card forgotten this many times is a leech: it keeps failing to stick and is worth rewriting.
leech_lapses=8

if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist." >&2
    exit 1
fi

set_line=$(grep -m1 '^<!-- flash-card-set: ' "$cards_file" || true)
card_id=$(sed -nE 's/.* current=([^ ]+).*/\1/p' <<< "$set_line")
mode=$(sed -nE 's/.* mode=([^ ]+).*/\1/p' <<< "$set_line")
if [[ -z "$card_id" || "$card_id" == "-" ]]; then
    echo "Error: the set has no current card. Pick one first." >&2
    exit 1
fi
if [[ "$mode" == "practice" ]]; then
    echo "Practice card: the schedule is unchanged."
    exit 0
fi

card_row=$(bash "$script_directory/list-flash-cards.sh" "$set_directory" --tsv | awk -F'\t' -v card_id="$card_id" '$1 == card_id')
if [[ -z "$card_row" ]]; then
    echo "Error: no card has id $card_id." >&2
    exit 1
fi
IFS=$'\t' read -r _ due interval ease reps lapses seen last prev title <<< "$card_row"

if [[ "$replace" == "yes" ]]; then
    if [[ "$prev" == "-" ]]; then
        echo "Error: the card has no earlier grade to replace." >&2
        exit 1
    fi
    IFS=',' read -r due interval ease reps lapses seen last <<< "$prev"
fi

prev="$due,$interval,$ease,$reps,$lapses,$seen,$last"
if [[ "$seen" == "-" ]]; then
    seen="$today"
fi

# A card with interval 0 is new or was forgotten. Its ease is left alone until it has an interval again, so only answers given once a card has an interval change how fast that interval grows.
if (( interval == 0 )); then
    case "$grade" in
        again) interval=0 ;;
        hard) interval=1 ;;
        good) interval=1 ;;
        easy) interval=4 ;;
    esac
else
    case "$grade" in
        again)
            lapses=$((lapses + 1))
            ease=$((ease - 20))
            interval=0
            ;;
        hard)
            ease=$((ease - 15))
            interval=$(( (interval * 120 + 50) / 100 > interval + 1 ? (interval * 120 + 50) / 100 : interval + 1 ))
            ;;
        good)
            interval=$(( (interval * ease + 50) / 100 > interval + 1 ? (interval * ease + 50) / 100 : interval + 1 ))
            ;;
        easy)
            interval=$(( (interval * ease * 130 + 5000) / 10000 > interval + 1 ? (interval * ease * 130 + 5000) / 10000 : interval + 1 ))
            ease=$((ease + 15))
            ;;
    esac
fi
if (( ease < ease_minimum )); then
    ease=$ease_minimum
fi
if (( interval > interval_maximum )); then
    interval=$interval_maximum
fi
reps=$((reps + 1))
last="$today"
due=$(date -d "$today + $interval days" +%F)

new_state="<!-- card: id=$card_id due=$due interval=$interval ease=$ease reps=$reps lapses=$lapses seen=$seen last=$last prev=$prev -->"
updated=$(awk -v card_id="$card_id" -v new_state="$new_state" '
    /^<!-- card: / && index($0, " id=" card_id " ") > 0 { print new_state; next }
    { print }
' "$cards_file")
printf '%s\n' "$updated" > "$cards_file"

if (( interval == 0 )); then
    echo "$title: $grade. Shown again today."
else
    if (( interval == 1 )); then
        echo "$title: $grade. Next due $due, in 1 day."
    else
        echo "$title: $grade. Next due $due, in $interval days."
    fi
fi
if (( lapses >= leech_lapses )); then
    echo "Leech: this card has been forgotten $lapses times. Consider revising it."
fi
