# pick-flash-card.sh

Picks the next card to study from a flash card set and records it as the set's current card. The order of picking is in [flash-card-set-format.md](flash-card-set-format.md), under "How a card is picked".

```bash
bash ~/agent-skills/scripts/flash-cards/pick-flash-card.sh <set-directory>
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set to pick from. |

It prints four lines: `mode:` (`relearn`, `review`, `new` or `practice`), `id:`, `title:` and how many cards are left to study today, the picked card included. It prints the title only, so the description stays hidden until the answer is given.

Set `FLASH_CARDS_TODAY=YYYY-MM-DD` to run it as though it were that day, for testing.
