# grade-flash-card.sh

Records a grade for the current card of a flash card set and schedules its next showing. The grades and the schedule are in [flash-card-set-format.md](flash-card-set-format.md), under "How cards are scheduled".

```bash
bash ~/agent-skills/scripts/flash-cards/grade-flash-card.sh <set-directory> <again|hard|good|easy> [--replace]
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set holding the current card. |
| `<again\|hard\|good\|easy>` | Yes | The grade. |
| `--replace` | No | Undoes the card's last grade first, from its `prev` field, then applies this grade. Use it when the first grade was wrong. |

It prints the card's title, the grade and when the card is due next. A card picked in `practice` mode keeps its schedule and the script prints that. When the card reaches 8 lapses it also prints that the card is a leech.

Set `FLASH_CARDS_TODAY=YYYY-MM-DD` to run it as though it were that day, for testing. The date arithmetic uses GNU `date`.
