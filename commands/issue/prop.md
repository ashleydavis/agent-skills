Given the root cause already identified in this conversation, propose fixes. Do not implement anything.

- Read the root cause statement from the conversation context.
- Propose up to 3 numbered alternatives. If fewer than 3 sensible options exist, list only those that are genuinely distinct.
- Order them best-first: #1 is your recommended fix.
- Prefer minimal code changes. 
- Read the global rules for the languages and files the fix touches (`~/agent-config/rules/coding.md`, `zig.md` for Zig, and so on) before proposing anything, and check every option against them. Never propose a fix that breaks one. For example, a fix must not add or switch an ownership flag, add a global, or bring back a pattern the rules ban. When a rule shapes the choice, say which one.
- Each option should be a short paragraph: one or two sentences explaining what you would change and why it solves the root cause.
- Never use em dashes. Use a period, comma, colon, or parentheses instead.
- Do not write any code. Do not modify any files.

## Next

Recommend the developer run:
- `/issue:plan`: produce an implementation plan for the chosen fix.
- `/issue:fix`: if the fix is trivial, implement it directly.
