# bootstrap.sh

Run `./bootstrap.sh install` to set up all three tools.

Claude and Cursor link their commands directories to `commands/`. Where a directory already exists, the installer links missing entries inside it and preserves unrelated commands. A conflicting name stops installation.

Codex gets one skill per Markdown file. For example, `~/.agents/skills/plan-create/command.md` links to `commands/plan/create.md`. The skill reads that file when you invoke `$plan-create`. Nested paths use hyphens.

Edits to linked files need no reinstall. Run the installer again for new command names. It leaves old entries in place after renames or deletions.
