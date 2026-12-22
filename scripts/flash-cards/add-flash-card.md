# add-flash-card.sh

Appends one card to a flash card set. The card's id is made from its title, and its card line holds the state of a card never shown. The format is in [flash-card-set-format.md](flash-card-set-format.md).

```bash
bash ~/agent-skills/scripts/flash-cards/add-flash-card.sh <set-directory> <title> < description.txt
```

| Argument | Required | What it does |
|---|---|---|
| `<set-directory>` | Yes | The set to add the card to. |
| `<title>` | Yes | The card's title, shown as the question. |
| Standard input | Yes | The card's description, the answer. Any markdown without a line starting with `## `. |

The id is the title in lower case, with each run of other characters replaced by a hyphen. The script refuses a card whose id is already in the set, and prints the new card's id.
