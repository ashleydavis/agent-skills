# run.sh

Runs the review system end to end against a scratch git repository, with the real Bun, Zig and, when available, TypeScript. It creates the repository in a temporary directory, runs bootstrap, update, next, actions-list, reset-skips, ignore and the TypeScript scan, and deletes the repository at the end.

## Usage

```bash
bash ~/agent-skills/review/smoke-tests/run.sh
```

- `TYPESCRIPT_DIR`: an installed `typescript` directory. When it is set, the script links it into the scratch repository and checks that a TypeScript function appears in a checklist. When it is unset the TypeScript check is skipped.

The script needs `bun`, `zig` and `git` on the PATH. It exits with a non-zero code and a `FAIL:` line when a check fails.
