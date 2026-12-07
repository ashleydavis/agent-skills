# list-actions.ts

Lists actions recorded in the review checklists. By default it lists the actions that can be taken now. With `--needs-detail` it lists only the actions that do not yet have enough detail to be taken. It covers package actions, file actions and item actions.

## Usage

```bash
bun ~/agent-skills/review/list-actions.ts
bun ~/agent-skills/review/list-actions.ts --needs-detail
```

## Output

One block per target that has actions:

```
Package: <repo>/<packagePath>
Checklist: <checklist file>
  - <action>

File: <repo>/<filePath>
Checklist: <checklist file>
  - <action>

Item: <id> <name>
File: <repo>/<filePath>
Checklist: <checklist file>
  - <action>
```

An item's actions are pending until its `Actioned` box is ticked. A file or package action is pending until its `Action` line is changed to `Actioned`. In the default output, the last line says how many actions still need more detail, when there are any. When nothing is pending it prints `No actions are pending.` With `--needs-detail`, when nothing needs detail it prints `No actions need more detail.`
