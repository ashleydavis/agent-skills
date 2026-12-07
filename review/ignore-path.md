# ignore-path.ts

Adds or removes an entry in this repository's ignore list, in `docs/review/config.json`, then rebuilds the checklists. An ignored file or directory is skipped by the source scan, so its entries leave the checklists. Removing the path from the list adds the entries back when the checklists are rebuilt.

## Usage

```bash
bun ~/agent-skills/review/ignore-path.ts <file-or-directory>
bun ~/agent-skills/review/ignore-path.ts --remove <file-or-directory>
bun ~/agent-skills/review/ignore-path.ts --list
```

- `<file-or-directory>`: a bare name, such as `scripts`, matches a file or directory of that name anywhere in the repository. A path, such as `packages/api/src`, matches from the repository root.
- `--remove`: takes the path off the ignore list and rebuilds the checklists.
- `--list`: prints the ignored paths.
