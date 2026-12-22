flash

/flash:create <set-directory> [<title>] [<what the cards cover>]
/flash:add [<set-directory>] <card title, or what the cards cover>
/flash:random [<set-directory>]
/flash:revise [<card title>] <the change>
/flash:list [<set-directory>]

Flash cards with a schedule like Anki's. A card you know well comes back after
longer and longer gaps, and a card you forget comes back the same day.

A set is a directory holding cards.md. The format is in
~/agent-skills/scripts/flash-cards/flash-card-set-format.md. The commands run
the scripts in ~/agent-skills/scripts/flash-cards/.

When the set directory is left out, the commands use the set used earlier in
the conversation, then a set directory named in the project's CLAUDE.md.

    /flash:create ~/notes/flash/<set-name> "<title>" <files or topic the cards cover>
    /flash:random

/flash:random shows a card's title. Describe it. It then shows the recorded
description, evaluates your answer and grades it. Then type:

    n                    next card
    a / h / g / e        change the grade to again, hard, good or easy
    dr                   delete this card
    d                    end the session and show what is due

/flash:revise changes the card shown last, for example when its description is
wrong or unclear.
