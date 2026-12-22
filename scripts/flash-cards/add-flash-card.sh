#!/usr/bin/env bash
# Appends one new card to a flash card set, with its id made from the title and the state of a card never shown.
set -euo pipefail

print_usage() {
    echo "Usage: add-flash-card.sh <set-directory> <title> < description.txt"
    echo "Appends a card to <set-directory>/cards.md. The description is read from standard input."
    echo "Refuses when a card with the same id already exists. Prints the new card's id."
}

if [[ $# -lt 2 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
title="$2"
cards_file="$set_directory/cards.md"
script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ ! -f "$cards_file" ]]; then
    echo "Error: $cards_file does not exist. Create the set first." >&2
    exit 1
fi
if [[ -z "$title" ]]; then
    echo "Error: the title is empty." >&2
    exit 1
fi
if [[ "$title" == *$'\t'* ]]; then
    echo "Error: the title contains a tab." >&2
    exit 1
fi

description="$(cat)"
if [[ -z "${description//[[:space:]]/}" ]]; then
    echo "Error: the description on standard input is empty." >&2
    exit 1
fi
if grep -q '^## ' <<< "$description"; then
    echo "Error: the description contains a line starting with '## ', which would start another card." >&2
    exit 1
fi

card_id=$(printf '%s' "$title" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//')
if [[ -z "$card_id" ]]; then
    echo "Error: the title has no letters or digits to make an id from." >&2
    exit 1
fi
if bash "$script_directory/list-flash-cards.sh" "$set_directory" --tsv | cut -f1 | grep -qx -- "$card_id"; then
    echo "Error: a card with id $card_id already exists." >&2
    exit 1
fi

{
    echo
    echo "## $title"
    echo
    echo "<!-- card: id=$card_id due=- interval=0 ease=250 reps=0 lapses=0 seen=- last=- prev=- -->"
    echo
    printf '%s\n' "$description"
} >> "$cards_file"

echo "$card_id"
