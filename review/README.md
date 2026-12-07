# Review system

The scripts behind the `/review:*` commands. The full usage guide is [USER-GUIDE.md](USER-GUIDE.md). This file covers the scripts and their tests. Each command runs from the repository being reviewed and finds that repository from the current directory.

- The checklists live in `<repo>/docs/review/`, one markdown file per package.
- `bootstrap.ts` sets up a repository and adds the review rule to its `CLAUDE.md`.
- The other scripts update the checklists, find the next item, show a stored review, list and take actions, filter with the ignore list and reset skips.

## Tests

Unit tests run with Bun:

```bash
cd ~/agent-skills
bun test
bun test --coverage
```

Every test supplies a fake environment (`tests/fakes.ts`) for the file system, the Zig process, the TypeScript compiler and the terminal, so no unit test touches a real file, process or compiler. Coverage must stay at 100% for the scripts; the command prints the figures.

The one module outside the unit tests is `environment.ts`, the adapter that calls the real file system, process and compiler. It is exercised by the smoke tests.

Smoke tests run the whole system against a scratch git repository with the real Bun, Zig and, when `TYPESCRIPT_DIR` names an installed `typescript`, TypeScript:

```bash
bash ~/agent-skills/review/smoke-tests/run.sh
```
