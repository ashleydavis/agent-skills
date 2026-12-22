# list-flash-cards.sh

Lists the cards of a flash card set with their schedule, then a summary: how many cards there are, how many are due today, how many are new, how many are leeches and the next due date after today.

```bash
bash ~/agent-skills/scripts/flash-cards/list-flash-cards.sh <set-directory> [--tsv]
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set to list. |
| `--tsv` | No | Prints one tab-separated line per card instead of the table: `id`, `due`, `interval`, `ease`, `reps`, `lapses`, `seen`, `last`, `prev`, `title`. The other scripts read this. |

The fields are described in [flash-card-set-format.md](flash-card-set-format.md).
