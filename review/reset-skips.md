# reset-skips.ts

Clears every skip recorded in the review checklists: item `Skipped` boxes, file and package `Skipped` markers, and skipped directories.

## Usage

```bash
bun ~/agent-skills/review/reset-skips.ts
```

## Output

`Reset <items> items, <files> files, <packages> packages and <directories> directories.` When nothing is skipped it prints `Nothing is skipped.`
