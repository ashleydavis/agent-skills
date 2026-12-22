# remove-flash-card.sh

Removes one card from a flash card set: its heading, its card line and its description.

```bash
bash ~/agent-skills/scripts/flash-cards/remove-flash-card.sh <set-directory> [<card-id>]
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set holding the card. |
| `<card-id>` | No | The card to remove. When left out, the set's current card is removed. |

When the removed card is the current card, the set line's `current` and `mode` go back to `-`. The script prints the removed card's title.
