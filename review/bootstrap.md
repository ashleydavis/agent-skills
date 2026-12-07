# bootstrap.ts

Sets up the review system in an existing git repository. It creates `<repo>/docs/review/`, writes `docs/review/config.json` when it is missing, adds the review rule to the repository's `CLAUDE.md` when the rule is not already there, and builds the checklists.

The rule it writes says that a reviewed item changed in the code has its checklist entry reset to its starting state: its ticks and findings are removed and its entry and ID are kept.

## Usage

```bash
bun ~/agent-skills/review/bootstrap.ts [repository]
```

- `[repository]`: a path inside the repository. When it is left out, the current directory is used.
