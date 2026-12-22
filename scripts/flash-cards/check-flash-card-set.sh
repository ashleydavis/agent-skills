#!/usr/bin/env bash
# Checks that a flash card set's cards.md follows the flash card set format, so an edit made in a text editor cannot break the other scripts.
set -euo pipefail

print_usage() {
    echo "Usage: check-flash-card-set.sh <set-directory>"
    echo "Prints each problem found in <set-directory>/cards.md and exits 1 when there is one, or prints OK and exits 0."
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

problems=$(awk '
    function report(message) { print "line " NR ": " message; problem_count++ }
    function valid_date(value) { return value ~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/ }
    /^# / && NR == 1 { has_title = 1 }
    /^<!-- flash-card-set: / {
        set_line_count++
        if ($0 !~ / version=1 /) report("the flash-card-set line needs version=1")
        if ($0 !~ / new-per-day=[0-9]+ /) report("the flash-card-set line needs new-per-day=<number>")
        if ($0 !~ / current=[^ ]+ /) report("the flash-card-set line needs current=<card id or ->")
        if ($0 !~ / mode=(relearn|review|new|practice|-) /) report("the flash-card-set line needs mode=relearn, review, new, practice or -")
        if ($0 !~ / -->$/) report("the flash-card-set line must end with \" -->\"")
        current = $0
        sub(/.* current=/, "", current)
        sub(/ .*/, "", current)
        next
    }
    /^## / {
        if (awaiting_state) report("the card above has no card line under its heading")
        awaiting_state = 1
        heading_line = NR
        next
    }
    /^<!-- card: / {
        if (!awaiting_state) report("a card line must come straight after a ## heading, with only blank lines between")
        awaiting_state = 0
        if ($0 !~ / -->$/) report("the card line must end with \" -->\"")
        line = $0
        sub(/^<!-- card: /, "", line)
        sub(/ -->$/, "", line)
        delete field
        count = split(line, pairs, " ")
        for (index_pair = 1; index_pair <= count; index_pair++) {
            separator = index(pairs[index_pair], "=")
            if (separator == 0) { report("\"" pairs[index_pair] "\" is not name=value"); continue }
            field[substr(pairs[index_pair], 1, separator - 1)] = substr(pairs[index_pair], separator + 1)
        }
        if (field["id"] !~ /^[a-z0-9]+(-[a-z0-9]+)*$/) report("id must be lower case letters, digits and hyphens")
        if (field["id"] in seen_ids) report("id " field["id"] " is used by more than one card")
        seen_ids[field["id"]] = 1
        if (field["interval"] !~ /^[0-9]+$/) report("interval must be a whole number of days")
        if (field["ease"] !~ /^[0-9]+$/) report("ease must be a whole number")
        if (field["reps"] !~ /^[0-9]+$/) report("reps must be a whole number")
        if (field["lapses"] !~ /^[0-9]+$/) report("lapses must be a whole number")
        if (field["seen"] == "-") {
            if (field["due"] != "-") report("a card never seen must have due=-")
            if (field["last"] != "-") report("a card never seen must have last=-")
        } else {
            if (!valid_date(field["seen"])) report("seen must be - or a date like 2026-12-22")
            if (!valid_date(field["due"])) report("due must be a date like 2026-12-22 once the card has been seen")
            if (!valid_date(field["last"])) report("last must be a date like 2026-12-22 once the card has been seen")
        }
        if (field["prev"] != "-" && split(field["prev"], previous, ",") != 7) report("prev must be - or seven values joined by commas")
        next
    }
    /^[[:space:]]*$/ { next }
    { if (awaiting_state) { report("the card above has no card line under its heading"); awaiting_state = 0 } }
    END {
        if (!has_title) { print "line 1: the file must start with \"# <title>\""; problem_count++ }
        if (set_line_count != 1) { print "the file must have exactly one flash-card-set line"; problem_count++ }
        if (awaiting_state) { print "line " heading_line ": the last card has no card line under its heading"; problem_count++ }
        if (current != "-" && current != "" && !(current in seen_ids)) { print "current=" current " names no card"; problem_count++ }
    }
' "$cards_file")

if [[ -n "$problems" ]]; then
    printf '%s\n' "$problems"
    exit 1
fi
echo "OK"
