#!/usr/bin/env bash
# Creates an empty flash card set: a directory holding a cards.md with the set's title and settings.
set -euo pipefail

print_usage() {
    echo "Usage: create-flash-card-set.sh <set-directory> <title> [<description>]"
    echo "Creates <set-directory>/cards.md with no cards. Refuses when cards.md already exists."
}

if [[ $# -lt 2 ]]; then
    print_usage
    exit 1
fi

set_directory="$1"
title="$2"
description="${3:-}"
cards_file="$set_directory/cards.md"

if [[ -e "$cards_file" ]]; then
    echo "Error: $cards_file already exists." >&2
    exit 1
fi
if [[ -z "$title" ]]; then
    echo "Error: the title is empty." >&2
    exit 1
fi

mkdir -p "$set_directory"
{
    echo "# $title"
    echo
    # Ten new cards a day keeps the daily reviews they cause small enough for a short session.
    echo "<!-- flash-card-set: version=1 new-per-day=10 current=- mode=- -->"
    if [[ -n "$description" ]]; then
        echo
        echo "$description"
    fi
} > "$cards_file"

echo "Created $cards_file"
