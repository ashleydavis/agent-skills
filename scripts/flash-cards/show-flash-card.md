# show-flash-card.sh

Prints one card of a flash card set: a `#` line with its title, then its recorded description.

```bash
bash ~/agent-skills/scripts/flash-cards/show-flash-card.sh <set-directory> [<card-id>]
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set holding the card. |
| `<card-id>` | No | The card to print. When left out, the set's current card is printed. |
