#!/usr/bin/env bash
# Picks the next card to study from a flash card set at random, forgotten cards first, then due cards, then new cards, and records it as the set's current card.
set -euo pipefail

print_usage() {
    echo "Usage: pick-flash-card.sh <set-directory>"
    echo "Picks a random card: first a forgotten card due again, then a review card that is due, then a new card within the daily limit."
    echo "When no card is due, picks any card as practice, which leaves the schedule unchanged."
    echo "Records the card as current in cards.md and prints its mode, id and title, then how many cards are left today."
}

if [[ $# -lt 1 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
cards_file="$set_directory/cards.md"
script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
today="${FLASH_CARDS_TODAY:-$(date +%F)}"

if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist." >&2
    exit 1
fi

set_line=$(grep -m1 '^<!-- flash-card-set: ' "$cards_file" || true)
if [[ -z "$set_line" ]]; then
    echo "Error: $cards_file has no flash-card-set line." >&2
    exit 1
fi
new_per_day=$(sed -nE 's/.* new-per-day=([0-9]+).*/\1/p' <<< "$set_line")
current_id=$(sed -nE 's/.* current=([^ ]+).*/\1/p' <<< "$set_line")
if [[ -z "$new_per_day" ]]; then
    echo "Error: the flash-card-set line has no new-per-day setting." >&2
    exit 1
fi

relearn_ids=()
review_ids=()
new_ids=()
all_ids=()
new_seen_today=0
while IFS=$'\t' read -r card_id due interval ease reps lapses seen last prev title; do
    if [[ -z "$card_id" ]]; then
        continue
    fi
    all_ids+=("$card_id")
    if [[ "$seen" == "$today" ]]; then
        new_seen_today=$((new_seen_today + 1))
    fi
    if [[ "$seen" == "-" ]]; then
        new_ids+=("$card_id")
    else
        if [[ ! "$due" > "$today" ]]; then
            if (( interval == 0 )); then
                relearn_ids+=("$card_id")
            else
                review_ids+=("$card_id")
            fi
        fi
    fi
done < <(bash "$script_directory/list-flash-cards.sh" "$set_directory" --tsv)

if [[ ${#all_ids[@]} -eq 0 ]]; then
    echo "Error: the set has no cards." >&2
    exit 1
fi

new_left=$((new_per_day - new_seen_today))
if (( new_left < 0 )); then
    new_left=0
fi
new_available=${#new_ids[@]}
if (( new_available > new_left )); then
    new_available=$new_left
fi

# Picks at random from the ids given, avoiding the card just shown when another one is there to pick.
pick_random_id() {
    local candidates=()
    local candidate
    for candidate in "$@"; do
        if [[ "$candidate" != "$current_id" ]]; then
            candidates+=("$candidate")
        fi
    done
    if [[ ${#candidates[@]} -eq 0 ]]; then
        candidates=("$@")
    fi
    echo "${candidates[RANDOM % ${#candidates[@]}]}"
}

if [[ ${#relearn_ids[@]} -gt 0 ]]; then
    mode="relearn"
    picked_id=$(pick_random_id "${relearn_ids[@]}")
else
    if [[ ${#review_ids[@]} -gt 0 ]]; then
        mode="review"
        picked_id=$(pick_random_id "${review_ids[@]}")
    else
        if (( new_available > 0 )); then
            mode="new"
            picked_id=$(pick_random_id "${new_ids[@]}")
        else
            mode="practice"
            picked_id=$(pick_random_id "${all_ids[@]}")
        fi
    fi
fi

updated=$(awk -v picked_id="$picked_id" -v mode="$mode" '
    /^<!-- flash-card-set: / && !done {
        sub(/ current=[^ ]+/, " current=" picked_id)
        sub(/ mode=[^ ]+/, " mode=" mode)
        done = 1
    }
    { print }
' "$cards_file")
printf '%s\n' "$updated" > "$cards_file"

picked_title=$(bash "$script_directory/list-flash-cards.sh" "$set_directory" --tsv | awk -F'\t' -v picked_id="$picked_id" '$1 == picked_id { print $10 }')
due_left=$(( ${#relearn_ids[@]} + ${#review_ids[@]} + new_available ))

echo "mode: $mode"
echo "id: $picked_id"
echo "title: $picked_title"
echo "left today, this card included: $due_left"
