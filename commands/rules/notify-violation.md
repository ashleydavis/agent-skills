The developer can see, in the agent's changes, a breach of the global coding rules. Find every breach in scope and fix it. Do not defend anything and do not report the breach as acceptable.

Scope:

- When `$ARGUMENTS` names a file or a line, check only that file or line, against every rule, and change no other file.
- When `$ARGUMENTS` names a construct or a rule, check the changes waiting for commit for breaches of it, and fix only those.
- When `$ARGUMENTS` is empty, check every change waiting for commit and fix every breach there.

The changes waiting for commit are the staged tracked changes, the unstaged tracked changes and the untracked files: `git status --short`, `git diff --cached`, `git diff HEAD`.

1. **Pick the rules.** Read the project's root marker files (`package.json`, `tsconfig.json`, `bun.lock`, `build.zig`, `build.zig.zon`). From `~/agent-config/rules/`, read every file that applies: `coding.md` always; `writing.md` always (comments, displayed text, docs); `typescript.md` for TypeScript; `bun.md` for a Bun project; `react.md` for React; `zig.md` for Zig; `naming.md` and `error-handling.md` and `code-comments.md` for any code change; `testing.md` for tests. Also read the project's own `CLAUDE.md` and `AGENTS.md`.

2. **Collect the changes in scope.** Read each one in full, not only the diff.

3. **Check every line in scope against every rule**, one rule at a time. For each breach, record `file:line`, the rule in a few words and what is wrong.

4. **Fix them all**, within the files in scope. Where a rule conflicts with what the developer asked for, follow the developer. Do not leave a breach in scope because the code around it breaks the same rule: fix that too, within the files in scope.

5. **Test.** Run the affected tests and check they pass. If a fix breaks a test, fix the cause, not the test.

6. **Report.** One line per breach: `file:line`, what was wrong, what changed. Then name anything you checked and found correct, in one sentence. If you find no breach, say exactly what you checked and where you looked, and do not claim the code is clean beyond that.
