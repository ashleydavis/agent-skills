# create-flash-card-set.sh

Creates an empty flash card set: the set directory and its `cards.md`, holding the title, the set line and an optional description. The format is in [flash-card-set-format.md](flash-card-set-format.md).

```bash
bash ~/agent-skills/scripts/flash-cards/create-flash-card-set.sh <set-directory> <title> [<description>]
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The directory for the set. Created when missing. |
| `<title>` | Yes | The set's title, written as the `#` heading. |
| `<description>` | No | A paragraph under the set line saying what the set covers. |

The new set shows ten new cards a day. Change `new-per-day` in the set line to change that. The script refuses when `cards.md` already exists, and prints the path of the file it created.
