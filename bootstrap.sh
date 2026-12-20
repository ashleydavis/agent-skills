#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ${1:-} != install ]]; then
    echo "Usage: $0 install" >&2
    exit 1
fi

commands="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/commands"
[[ -d "$commands" ]] || { echo "Missing directory $commands" >&2; exit 1; }

# Share existing command directories with other packages.
link_commands() {
    local source="$1" target="$2" entry
    if [[ "$target" -ef "$source" ]]; then
        return
    elif [[ -L "$target" || -e "$target" && ! -d "$target" ]]; then
        echo "Cannot link $source because $target is in use." >&2
        exit 1
    elif [[ ! -d "$target" ]]; then
        mkdir -p "$(dirname "$target")"
        ln -s "$source" "$target"
    elif [[ -d "$source" ]]; then
        for entry in "$source"/*; do
            link_commands "$entry" "$target/${entry##*/}"
        done
    else
        echo "Cannot replace directory $target with $source." >&2
        exit 1
    fi
}

install_codex_skill() {
    local source="$1" relative name dir
    relative="${source#"$commands/"}"
    name="${relative%.md}"
    name="${name//\//-}"
    dir="$HOME/.agents/skills/$name"

    if [[ -e "$dir" || -L "$dir" ]]; then
        if [[ ! -L "$dir" && -L "$dir/command.md" && "$dir/command.md" -ef "$source" && -f "$dir/SKILL.md" ]]; then
            return
        fi
        echo "Cannot install $relative because $dir is in use." >&2
        exit 1
    fi

    mkdir "$dir"
    ln -s "$source" "$dir/command.md"
    mkdir "$dir/agents"
    printf 'policy:\n  allow_implicit_invocation: false\n' > "$dir/agents/openai.yaml"
    cat > "$dir/SKILL.md" <<EOF
---
name: $name
description: Run the command in $relative when explicitly requested.
---

Read and follow [command.md](command.md) beside this SKILL.md in full.
Treat the text following the skill name as \$ARGUMENTS, empty if omitted.
Resolve command assets relative to the original file behind the symlink.
For other commands in this collection, translate /plan:create to \$plan-create
and apply the same colon-to-hyphen mapping at every nesting level.
EOF
}

link_commands "$commands" "$HOME/.claude/commands"
link_commands "$commands" "$HOME/.cursor/commands"
mkdir -p "$HOME/.agents/skills"
find "$commands" -type f -name '*.md' -print0 |
    while IFS= read -r -d '' source; do
        install_codex_skill "$source"
    done
echo "Installed commands for Claude, Cursor and Codex."
