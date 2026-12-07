# next-unchecked.ts

Prints the next declaration on this repository's review checklists that has not had its `Reviewed` box ticked. It reads `docs/review` in file name order, then by package and file path. It looks the declaration up again in the current source, so the reviewer gets its kind and line range.

## Usage

```bash
bun ~/agent-skills/review/next-unchecked.ts
```

## Output

- `file`: the source file, relative to the repository root.
- `package`: the package, app or library the checklist belongs to.
- `package summary`: the summary stored for the package, or `not written yet`.
- `file summary`: the summary stored for the file, or `not written yet`.
- `declaration`: the entry's label on the checklist.
- `id`: the entry's ID, such as `ZIG-4A1C9F02`.
- `checklist`: the checklist file to write the findings into.
- `checklist entry`: the entry's markdown line, including its ID.
- `remaining unchecked` and `completed` and `total`: the progress counts.
- `kind` and `lines`: what the declaration is and its line range. When it is not in the source, it says to run the update command.

When every entry is ticked it prints `No unchecked declarations remain.` When no checklist exists it says to run the update command.
