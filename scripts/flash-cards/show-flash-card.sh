#!/usr/bin/env bash
# Prints the title and recorded description of one card in a flash card set: the current card, or the card with the id given.
set -euo pipefail

print_usage() {
    echo "Usage: show-flash-card.sh <set-directory> [<card-id>]"
    echo "Prints the card's title, then its description. With no id, prints the set's current card."
}

if [[ $# -lt 1 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
cards_file="$set_directory/cards.md"
if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist." >&2
    exit 1
fi

card_id="${2:-}"
if [[ -z "$card_id" ]]; then
    card_id=$(grep -m1 '^<!-- flash-card-set: ' "$cards_file" | sed -nE 's/.* current=([^ ]+).*/\1/p')
fi
if [[ -z "$card_id" || "$card_id" == "-" ]]; then
    echo "Error: the set has no current card. Pick one first." >&2
    exit 1
fi

card_text=$(awk -v card_id="$card_id" '
    /^## / {
        if (found) { exit }
        title = substr($0, 4)
        next
    }
    /^<!-- card: / {
        if (index($0, " id=" card_id " ") > 0) {
            found = 1
            print "# " title
        }
        next
    }
    found { print }
' "$cards_file")

if [[ -z "$card_text" ]]; then
    echo "Error: no card has id $card_id." >&2
    exit 1
fi
printf '%s\n' "$card_text"
