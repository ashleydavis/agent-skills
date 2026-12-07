# update-checklist.ts

Creates and updates this repository's review checklists under `docs/review/`. It scans the repository for Zig and TypeScript source, adds an entry for each function and global declaration that has none, removes the entries that no longer exist and leaves every existing summary, tick, action and finding in place.

## Usage

```bash
bun ~/agent-skills/review/update-checklist.ts
```

## Output

One markdown file per package, app or library under `docs/review/`. A package is the nearest directory above a file with `package.json`, `build.zig.zon` or `build.zig`; a file with none belongs to the repository root package. A function is named after the type that encloses it, such as `BinarySerializer.init`, and a global shows its kind, such as `Thing (struct)`. Every entry has an ID in brackets, such as `ZIG-4A1C9F02`, kept from the first time the entry was created.

Test files, `build.zig`, `scripts` directories, build output and dependencies are skipped. Zig files are read with Zig's own parser, run through `mise` when the repository has a `mise.toml`. TypeScript files are read with TypeScript's parser, which must be installed in the repository's `node_modules`.

The command prints one line with the package, file, function and global counts, and how many entries were added and removed.
