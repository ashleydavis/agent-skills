# show-review.ts

Shows one review item by its ID. The item is found in the checklists under `docs/review/`. With no ID it shows the last item whose `Reviewed` box is ticked, in the same order `/review:next` works through them.

## Usage

```bash
bun ~/agent-skills/review/show-review.ts [id]
```

- `[id]`: the entry's ID, such as `ZIG-2DD9FE7D`. When it is left out, the last reviewed entry is shown.

## Output

For an entry whose findings carry the `✓` and `✗` symbols, it prints the same block `/review:next` prints, including a line saying how many times the item's name appears in the repository's source, tests included. For an entry with no findings, or one reviewed before the symbols were stored, it prints the stored fields as they are: the ID, declaration, kind, package, file, checklist, ticks, summaries and findings.
