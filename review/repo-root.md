# repo-root.ts

Finds the root of the git repository that contains a directory. Every review script runs from the repository it is used in, and uses this to find `docs/review`.

## Exports

- `findRepoRoot(start)`: the nearest directory at or above `start` that holds a `.git` entry.
