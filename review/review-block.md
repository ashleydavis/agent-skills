# review-block.ts

Defines one review block and prints it with a green tick (`✅`) or a red cross (`❌`) on each line. It is a module for `show-review.ts`, not a command.

A block shows the declaration's status, name and kind, its file, line range and ID, the number of failed lines, how often its name appears in the repository's source with tests included, its single responsibility and purpose, the seven points, the progress count and the action line.

## Exports

- `printReviewBlock(block)`: prints the block. The symbols are emoji, so their colour survives every terminal and reply.
