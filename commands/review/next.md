---
description: Review the next unchecked function or global declaration, record the package and file summaries and the findings, then wait for approval or a revision request.
---

# Review the next declaration

Work only in the checkout you are in. The item, its source and its checklist are in this checkout. Do not read or change another worktree, branch or repository.

Handle the item in its own language only. A Zig item uses the Zig rules and its Zig tests, and a TypeScript item uses the TypeScript rules and its TypeScript tests. Do not mention or change another language.

A review changes no code. Read and report only. Change the code only when the human explicitly asks for that change now, in the message you are answering.

Each checklist entry is one function or global declaration with `Reviewed`, `Revised`, `Approved` and `Actioned` tick boxes. This command reviews the first entry whose `Reviewed` box is not ticked, writes a one-line finding for each review point under the entry, ticks `Reviewed` and asks the human to approve it or ask for more.

1. Run `bun ~/agent-skills/review/next-unchecked.ts` from the repository root.
2. If it reports `No review checklists found` or `No unchecked declarations remain`, say so and stop.
3. If it reports `lines: not found in the source`, run `bun ~/agent-skills/review/update-checklist.ts` and run the next command again.
4. The command prints the package summary and the file summary. Reuse them when they are written. When one says `not written yet`, write it:
   - Read the package's entry point, such as its `index` file or `build.zig`, and its `README.md` when it has one. Write one or two sentences saying what the package's single responsibility is and why it is useful. Use plain words or terms the project's glossary defines, and never invent a term. Put it in the checklist file on the line after the `# <repo>/<package>` heading, as `Summary: <text>`, followed by a blank line.
   - Read the file's header comment and the declarations around the current one. Write one or two sentences saying what the file's single responsibility is and why it is useful. Use plain words or terms the project's glossary defines, and never invent a term. Put it under the file's `## \`<path>\`` heading, as `Summary: <text>`, followed by a blank line.
   - Keep the rest of the checklist file unchanged. Use Edit. The update command keeps these `Summary:` lines as they are.
5. Read the source file at the printed lines. The printed `kind` says what the entry is: `function`; a type (`struct`, `union`, `enum`, `opaque`, `class`, `interface`, `type` or `namespace`); or a value (`variable` or `constant`). Read the file's header comment and the declarations around it.
6. Find the unit tests that reach it: `X.test.zig` beside a Zig file or under the package's `src/test`, and `X.test.ts` beside a TypeScript file or under the package's `src/test`. For a type, read the tests that use the type or call its methods. For a value, read the tests that use it. Do not run the tests.
7. Read the global rule files before judging: `coding.md`, `naming.md`, `code-comments.md` and `writing.md` under `~/agent-config/rules/`, and `zig.md` or `typescript.md` for the declaration's language.
8. Before judging the points, write the declaration's **Single responsibility** and its **Purpose**. The responsibility line passes only when the declaration has exactly one responsibility. When it has more than one, the line fails and lists every one of them. The Purpose is one sentence saying why it is useful or what uses it. Use plain words or terms the project's glossary defines, and never invent a term.
9. Judge these seven points. Judge only against the global rule files and this project's own rules. Never use what other code does, a house pattern or the convention elsewhere as a reason: other code does not decide what is correct. Name the rule that applies and what it requires. Each finding is one short sentence, starting with a capital letter and ending with a full stop, and no longer than 70 characters. Start with an ordinary word such as The, It, This, No, One or Nothing, so the capital letter never lands on a code identifier. Use plain words or terms the project's glossary defines; never invent a term of your own. Where a point does not apply to the kind, say so in a few words. Do not fix anything and do not change the source.
   - **Comments**: the file header states the file's job and the declaration has a comment saying what it is and why. A type's comment says what the type is for and every field has a comment. A value's comment says why the value exists and why it has that value.
   - **Naming**: the name follows the language's naming rule (`snake_case` for Zig functions and variables, `camelCase` for TypeScript functions and variables, `PascalCase` for types, and the `I` prefix on TypeScript interfaces), says what the thing is or does and gives meaning beyond the type.
   - **Assertions**: a function has two or more on average, covering arguments, return values, preconditions and postconditions, with compound conditions split. A type asserts its invariants, such as relationships between its fields and sizes of its constants. A value has nothing to assert when it is a literal.
   - **Tests**: a function has every branch, error path and early return asserted by a unit test. A type is exercised through its constructor and methods. A value is used by a test. Name the test file and the cases and say plainly when no test reaches it.
   - **Coding rules**: the declaration follows the language's rules, for example no conditional expressions, braces on every `if`, imports at the top of the file, one job per function and deterministic code. For a type, its fields and members follow the rules too.
   - **Memory**: a function frees every allocation on every path, checking `defer` and `errdefer`, the allocator it came from and any reallocation that drops the old pointer. A type says which fields own memory and who frees it. A variable that allocates is freed. Tests use `std.testing.allocator`.
   - **Size**: use the printed line range for the length. Say whether the declaration does one job and whether splitting it into smaller functions, fields or types would make it easier to understand and review.
10. Write the findings into the checklist file the command printed. Use Grep to find the line printed as `checklist entry:`, Read the lines around it, then Edit the entry:
   - Change `  - [ ] Reviewed` to `  - [x] Reviewed` for this declaration.
   - Add these nine lines directly under `  - [ ] Actioned`, indented two spaces, with the findings in place of the descriptions. Prefix the responsibility and each point with `✓` when it passed and `✗` when it failed. When the entry already has findings from an earlier review, replace them rather than adding a second set. Keep any `  - Action: <text>` lines that are already under the entry:
     ```
       - ✓ Single responsibility: <finding>
       - Purpose: <finding>
       - ✓ Comments: <finding>
       - ✗ Naming: <finding>
       - ✓ Assertions: <finding>
       - ✗ Tests: <finding>
       - ✓ Coding rules: <finding>
       - ✓ Memory: <finding>
       - ✗ Size: <finding>
     ```
     The purpose line carries no symbol.
11. Run `bun ~/agent-skills/review/show-review.ts <id>`, using the ID the command printed as `id:`. It reads the entry you just wrote and prints the block, with the package and file summaries above it. The block looks like this:

    ```
    Package summary: The Ziggy template is the app a new app starts from.

    File summary: Declares the template's app for Ziggy's core, with a handler for each message and task.

    ❌ build (function)
    src/main.zig:12-30 · ABC-4A1C9F02
    6 issues
    Used 3 times.

    ❌ Single responsibility: Builds Ziggy and gives an app's build.zig its build steps.
    ⓘ  Purpose        Gives every app one set of build steps instead of each app repeating them.

    ❌ Comments      No comment says what the function builds and why.
    ✅ Naming        The name build is the entry point the build system requires.
    ❌ Assertions    None check the options it reads or the steps it creates.
    ❌ Tests         No unit test reaches it.
    ❌ Coding rules  The function uses if as a value twice and puts a struct literal on one line.
    ✅ Memory        Every allocation comes from the build's allocator.
    ❌ Size          The function is 282 lines and does several jobs.

    12 of 11372 items completed
    a approve · q question · r revise
    ```

    Copy that output into your reply as plain text, not inside a code block, exactly as printed, keeping every space and line break. Its first line starts at the first column, and no line gets any indentation added. Do not re-wrap, re-indent or summarise it. The checklist is the source of the block, so what you wrote in step 10 is what appears.

## After the review

- `a`: change `  - [ ] Approved` to `  - [x] Approved` for this entry and answer in one line that it is approved. Never tick `Approved` for any other reply.
- `q`: answer the question from the code and the rules and leave the entry's ticks as they are.
- `r`: make the requested revision and run the tests that cover it. Then re-read the declaration, replace the stored findings in the checklist, change `  - [ ] Revised` to `  - [x] Revised`, run `bun ~/agent-skills/review/show-review.ts <id>` again and copy its output, ending with the same action line. Do not tick `Approved` until the human replies `a`.
