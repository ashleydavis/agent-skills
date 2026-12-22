# check-flash-card-set.sh

Checks that a flash card set's `cards.md` follows [flash-card-set-format.md](flash-card-set-format.md). Run it after editing the file in a text editor, so a mistake is found before the other scripts read the file.

```bash
bash ~/agent-skills/scripts/flash-cards/check-flash-card-set.sh <set-directory>
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set to check. |

It prints each problem with its line number and exits 1, or prints `OK` and exits 0.
