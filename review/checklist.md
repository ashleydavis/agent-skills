# checklist.ts

Defines the review checklist file format and reads and writes it. It is a module for `update-checklist.ts` and `next-unchecked.ts`, not a command.

A checklist is one markdown file per package, app or library. It starts with a heading naming the repository and the package path, then a `Summary:` line saying what the package's single responsibility is and why it is useful. Each source file is a `##` section with its own `Summary:` line. Each function and global declaration is an entry with an ID in brackets, five tick boxes, `Reviewed`, `Revised`, `Approved`, `Actioned` and `Skipped`, and the reviewer's findings under them. `Actioned` is ticked once every action recorded under the entry has been taken. Each finding line starts with `✓` or `✗` for the point it records, except the purpose line, so a stored review can be printed as the same block the review command showed.

An entry's ID is a three-letter project prefix and a hash of the repository, file path and entry label, such as `ZIG-4A1C9F02`. It stays the same for as long as the entry keeps its name and place.

The review command writes the two summaries and the findings, and the update command keeps them as they are.

## Exports

- `parseChecklist(text)`: the checklist's summaries, sections and entries.
- `parseChecklistPackagePath(text)`: the package path from the checklist's heading.
- `renderChecklist(repoName, packagePath, checklist)`: the markdown for the checklist.
- `entryCode(repoName, filePath, label)`: the ID for one entry.
