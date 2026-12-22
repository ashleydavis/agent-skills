#!/usr/bin/env bash
# Lists the cards of a flash card set with their schedule, as a table for people or as TSV for the other flash card scripts.
set -euo pipefail

print_usage() {
    echo "Usage: list-flash-cards.sh <set-directory> [--tsv]"
    echo "Lists every card in <set-directory>/cards.md with its schedule, then a summary of what is due."
    echo "--tsv prints one tab-separated line per card for scripts: id, due, interval, ease, reps, lapses, seen, last, prev, title."
}

if [[ $# -lt 1 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
output_format="table"
if [[ $# -ge 2 ]]; then
    if [[ "$2" == "--tsv" ]]; then
        output_format="tsv"
    else
        print_usage
        exit 1
    fi
fi

cards_file="$set_directory/cards.md"
if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist." >&2
    exit 1
fi

# One line per card. The card's state comment follows its heading, so the title is known when the state line is read.
card_rows=$(awk '
    /^## / { title = substr($0, 4); next }
    /^<!-- card: / {
        line = $0
        sub(/^<!-- card: /, "", line)
        sub(/ -->[[:space:]]*$/, "", line)
        delete field
        count = split(line, pairs, " ")
        for (index_pair = 1; index_pair <= count; index_pair++) {
            separator = index(pairs[index_pair], "=")
            field[substr(pairs[index_pair], 1, separator - 1)] = substr(pairs[index_pair], separator + 1)
        }
        print field["id"] "\t" field["due"] "\t" field["interval"] "\t" field["ease"] "\t" field["reps"] "\t" field["lapses"] "\t" field["seen"] "\t" field["last"] "\t" field["prev"] "\t" title
    }
' "$cards_file")

if [[ "$output_format" == "tsv" ]]; then
    if [[ -n "$card_rows" ]]; then
        printf '%s\n' "$card_rows"
    fi
    exit 0
fi

today="${FLASH_CARDS_TODAY:-$(date +%F)}"
# A card forgotten this many times is a leech: it keeps failing to stick and is worth rewriting.
leech_lapses=8

printf '%-12s %-9s %-5s %-6s %-6s %s\n' "Due" "Interval" "Ease" "Reps" "Lapses" "Title"
count_total=0
count_new=0
count_due=0
count_leech=0
next_due=""
while IFS=$'\t' read -r card_id due interval ease reps lapses seen last prev title; do
    if [[ -z "$card_id" ]]; then
        continue
    fi
    count_total=$((count_total + 1))
    label=""
    if (( lapses >= leech_lapses )); then
        count_leech=$((count_leech + 1))
        label=" (leech)"
    fi
    if [[ "$seen" == "-" ]]; then
        count_new=$((count_new + 1))
        printf '%-12s %-9s %-5s %-6s %-6s %s\n' "new" "-" "-" "0" "0" "$title$label"
    else
        if [[ ! "$due" > "$today" ]]; then
            count_due=$((count_due + 1))
        else
            if [[ -z "$next_due" || "$due" < "$next_due" ]]; then
                next_due="$due"
            fi
        fi
        printf '%-12s %-9s %-5s %-6s %-6s %s\n' "$due" "${interval}d" "$((ease))%" "$reps" "$lapses" "$title$label"
    fi
done <<< "$card_rows"

echo
echo "Cards: $count_total. Due today: $count_due. New: $count_new. Leeches: $count_leech."
if [[ -n "$next_due" ]]; then
    echo "Next due after today: $next_due."
fi
