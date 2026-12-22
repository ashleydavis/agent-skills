#!/usr/bin/env bash
# Removes one card, its heading, card line and description, from a flash card set: the current card, or the card with the id given.
set -euo pipefail

print_usage() {
    echo "Usage: remove-flash-card.sh <set-directory> [<card-id>]"
    echo "Removes the card from <set-directory>/cards.md and prints its title. With no id, removes the set's current card."
    echo "When the removed card is the current card, the set is left with no current card."
}

if [[ $# -lt 1 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
cards_file="$set_directory/cards.md"
script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist." >&2
    exit 1
fi

current_id=$(grep -m1 '^<!-- flash-card-set: ' "$cards_file" | sed -nE 's/.* current=([^ ]+).*/\1/p')
card_id="${2:-$current_id}"
if [[ -z "$card_id" || "$card_id" == "-" ]]; then
    echo "Error: the set has no current card. Pick one first." >&2
    exit 1
fi

card_title=$(bash "$script_directory/list-flash-cards.sh" "$set_directory" --tsv | awk -F'\t' -v card_id="$card_id" '$1 == card_id { print $10 }')
if [[ -z "$card_title" ]]; then
    echo "Error: no card has id $card_id." >&2
    exit 1
fi

# Holds each card section back until its card line shows whose it is, then prints it or drops it.
# The blank line before a card's heading belongs to that card, so removing it leaves one blank line between the cards either side.
updated=$(awk -v card_id="$card_id" -v current_id="$current_id" '
    function flush_section() {
        if (!dropping) { printf "%s", section }
        section = ""
        dropping = 0
    }
    /^## / {
        flush_section()
        if (pending_blank != "") { section = pending_blank; pending_blank = "" }
        section = section $0 "\n"
        next
    }
    /^<!-- card: / {
        if (index($0, " id=" card_id " ") > 0) { dropping = 1 }
        if (pending_blank != "") { section = section pending_blank; pending_blank = "" }
        section = section $0 "\n"
        next
    }
    /^<!-- flash-card-set: / {
        if (card_id == current_id) {
            sub(/ current=[^ ]+/, " current=-")
            sub(/ mode=[^ ]+/, " mode=-")
        }
    }
    /^[[:space:]]*$/ {
        if (pending_blank != "") { section = section pending_blank }
        pending_blank = $0 "\n"
        next
    }
    {
        if (pending_blank != "") { section = section pending_blank; pending_blank = "" }
        section = section $0 "\n"
    }
    END {
        flush_section()
    }
' "$cards_file")
printf '%s\n' "$updated" > "$cards_file"

echo "Removed: $card_title"
