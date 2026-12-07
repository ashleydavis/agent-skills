import { describe, expect, test } from "bun:test";
import { basename, dirname } from "node:path";
import { renderChecklist, parseChecklist, IChecklist, IChecklistEntry, IChecklistSection } from "../checklist.ts";
import { runBootstrap, runIgnore, runListActions, runNext, runResetSkips, runShow, runUpdate } from "../review-system.ts";
import { addDirectoryEntry, createFakeEnvironment, IFakeEnvironment } from "./fakes.ts";

function putFile(env: IFakeEnvironment, path: string, text = ""): void {
    env.files.set(path, text);
    addDirectoryEntry(env, dirname(path), path, true, false);
}

function putDirectory(env: IFakeEnvironment, path: string): void {
    if (!env.directories.has(path)) {
        env.directories.set(path, []);
    }
    addDirectoryEntry(env, dirname(path), path, false, true);
}

function setupRepo(): IFakeEnvironment {
    const env = createFakeEnvironment();
    env.directories.set("/", []);
    putDirectory(env, "/repo");
    putFile(env, "/repo/.git");
    putDirectory(env, "/repo/docs");
    putDirectory(env, "/repo/docs/review");
    putFile(env, "/repo/docs/review/config.json", "{}");
    return env;
}

function entry(name: string, code: string, overrides: Partial<IChecklistEntry> = {}): IChecklistEntry {
    return {
        name,
        code,
        reviewed: false,
        revised: false,
        approved: false,
        actioned: false,
        skipped: false,
        summaryLines: [],
        ...overrides,
    };
}

function section(filePath: string, entries: IChecklistEntry[], overrides: Partial<IChecklistSection> = {}): IChecklistSection {
    return {
        filePath,
        summary: "",
        actions: [],
        actioned: [],
        needsDetail: [],
        skipped: false,
        entries,
        ...overrides,
    };
}

function checklist(sections: IChecklistSection[], overrides: Partial<IChecklist> = {}): IChecklist {
    return {
        packageSummary: "",
        packageActions: [],
        packageActioned: [],
        packageNeedsDetail: [],
        packageSkipped: false,
        skippedDirectories: [],
        sections,
        ...overrides,
    };
}

function putChecklist(env: IFakeEnvironment, fileName: string, value: IChecklist): void {
    putFile(env, `/repo/docs/review/${fileName}`, renderChecklist("repo", fileName.replace(/\.md$/, ""), value));
}

function processResult(stdout: string, stderr = "", exitCode: number | null = 0): { exitCode: number | null; stdout: string; stderr: string } {
    return { exitCode, stdout, stderr };
}

function zigLine(path: string, line: number, name: string, kind = "function", visibility = "private"): string {
    return `F\t${path}\t${line}\t${line + 1}\t${kind}\t${visibility}\t${name}`;
}

describe("runUpdate", () => {
    test("writes a checklist for a new package", () => {
        const env = setupRepo();
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "run")));

        expect(runUpdate(env)).toBe(0);
        const text = env.files.get("/repo/docs/review/src.md") ?? "";
        expect(text).toContain("# repo/src");
        expect(text).toContain("- `run` [REP-");
        expect(text).toContain("  - [ ] Skipped");
        expect(env.logs[0]).toMatch(/^repo: 1 packages, 1 files, 1 functions, 0 globals, 1 added, 0 removed/);
    });

    test("keeps an existing entry's code, ticks and findings", () => {
        const env = setupRepo();
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "run")));
        putChecklist(
            env,
            "src.md",
            checklist([
                section("src/a.zig", [
                    entry("run", "", {
                        reviewed: true,
                        summaryLines: ["  - ✓ Comments: Fine."],
                    }),
                ]),
            ]),
        );

        runUpdate(env);
        const parsed = parseChecklist(env.files.get("/repo/docs/review/src.md") ?? "");
        expect(parsed.sections[0].entries[0].code).toStartWith("REP-");
        expect(parsed.sections[0].entries[0].reviewed).toBe(true);
        expect(parsed.sections[0].entries[0].summaryLines).toEqual(["  - ✓ Comments: Fine."]);
    });

    test("removes entries and stale generated checklists, and keeps other markdown", () => {
        const env = setupRepo();
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "run")));
        putChecklist(
            env,
            "src.md",
            checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA"), entry("gone", "REP-BBBBBBBB")])]),
        );
        putFile(
            env,
            "/repo/docs/review/old.md",
            "# repo/old\n\nEach function and global declaration has tick boxes for its review.\n",
        );
        putFile(env, "/repo/docs/review/notes.md", "# Notes\n");

        runUpdate(env);
        const parsed = parseChecklist(env.files.get("/repo/docs/review/src.md") ?? "");
        expect(parsed.sections[0].entries.map((item) => item.name)).toEqual(["run"]);
        expect(env.files.has("/repo/docs/review/old.md")).toBe(false);
        expect(env.files.has("/repo/docs/review/notes.md")).toBe(true);
        expect(env.logs[0]).toContain("1 removed");
    });

    test("counts globals and removes a section for a file that is gone", () => {
        const env = setupRepo();
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(
            processResult(
                [
                    zigLine("/repo/src/a.zig", 1, "run"),
                    `G\t/repo/src/a.zig\t5\t5\tstruct\tprivate\tThing`,
                ].join("\n"),
            ),
        );
        putChecklist(
            env,
            "src.md",
            checklist([section("src/gone.zig", [entry("gone", "REP-BBBBBBBB")])]),
        );

        runUpdate(env);
        expect(env.logs[0]).toContain("1 functions, 1 globals");
        expect(env.logs[0]).toContain("1 removed");
        const parsed = parseChecklist(env.files.get("/repo/docs/review/src.md") ?? "");
        expect(parsed.sections.map((item) => item.filePath)).toEqual(["src/a.zig"]);
    });

    test("names colliding packages after their paths", () => {
        const env = setupRepo();
        putDirectory(env, "/repo/a");
        putDirectory(env, "/repo/a/pkg");
        putFile(env, "/repo/a/pkg/package.json", "{}");
        putDirectory(env, "/repo/b");
        putDirectory(env, "/repo/b/pkg");
        putFile(env, "/repo/b/pkg/package.json", "{}");
        putFile(env, "/repo/a/pkg/x.zig", "");
        putFile(env, "/repo/b/pkg/y.zig", "");
        env.spawnResults.push(
            processResult(`${zigLine("/repo/a/pkg/x.zig", 1, "x")}\n${zigLine("/repo/b/pkg/y.zig", 1, "y")}`),
        );

        runUpdate(env);
        expect(env.files.has("/repo/docs/review/a-pkg.md")).toBe(true);
        expect(env.files.has("/repo/docs/review/b-pkg.md")).toBe(true);
    });
});

describe("runNext", () => {
    test("reports when there are no checklists", () => {
        const env = setupRepo();
        env.files.delete("/repo/docs/review/config.json");
        putFile(env, "/repo/docs/review/config.json", "{}");
        env.directories.get("/repo/docs/review")?.splice(0);
        expect(runNext(env)).toBe(0);
        expect(env.logs).toEqual(["No review checklists found. Run bun ~/agent-skills/review/update-checklist.ts first."]);
    });

    test("reports when everything is checked", () => {
        const env = setupRepo();
        putChecklist(env, "src.md", checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA", { reviewed: true })])]));
        expect(runNext(env)).toBe(0);
        expect(env.logs).toEqual(["No unchecked declarations remain."]);
    });

    test("prints the next entry with its kind and lines", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist([
                section("src/a.zig", [entry("run", "REP-AAAAAAAA")], { summary: "The file." }),
            ], { packageSummary: "The package." }),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 3, "run", "function", "public")));

        runNext(env);
        expect(env.logs).toContain("file: src/a.zig");
        expect(env.logs).toContain("package: src");
        expect(env.logs).toContain("package summary: The package.");
        expect(env.logs).toContain("file summary: The file.");
        expect(env.logs).toContain("declaration: run");
        expect(env.logs).toContain("id: REP-AAAAAAAA");
        expect(env.logs).toContain("checklist entry: - `run` [REP-AAAAAAAA]");
        expect(env.logs).toContain("kind: function");
        expect(env.logs).toContain("lines: 3-4");
        expect(env.logs).toContain("completed: 0");
        expect(env.logs).toContain("total: 1");
    });

    test("leaves out approved, skipped and pending-action entries", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist([
                section("src/a.zig", [
                    entry("approved", "REP-AAAAAAAA", { approved: true }),
                    entry("skipped", "REP-BBBBBBBB", { skipped: true }),
                    entry("acted", "REP-CCCCCCCC", { actioned: true, summaryLines: ["  - Action: Do it."] }),
                    entry("pending", "REP-DDDDDDDD", { summaryLines: ["  - Action: Do it."] }),
                    entry("next", "REP-EEEEEEEE"),
                ]),
            ]),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "acted")));

        runNext(env);
        expect(env.logs).toContain("declaration: acted");
        expect(env.logs).toContain("completed: 1");
        expect(env.logs).toContain("total: 4");
    });

    test("leaves out skipped files, packages and directories", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist(
                [
                    section("src/file.zig", [entry("fileSkip", "REP-11111111")], { skipped: true }),
                    section("src/other/one.zig", [entry("dirSkip", "REP-22222222")]),
                    section("src/one.zig", [entry("open", "REP-33333333")]),
                ],
                { skippedDirectories: ["src/other"] },
            ),
        );
        putChecklist(env, "pkgskip.md", checklist([section("x.zig", [entry("pkgSkip", "REP-44444444")])], { packageSkipped: true }));
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/one.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/one.zig", 7, "open")));

        runNext(env);
        expect(env.logs).toContain("declaration: open");
        expect(env.logs).toContain("lines: 7-8");
    });

    test("handles a missing checklists directory", () => {
        const env = setupRepo();
        env.directories.delete("/repo/docs/review");
        expect(runNext(env)).toBe(0);
        expect(env.logs).toEqual(["No review checklists found. Run bun ~/agent-skills/review/update-checklist.ts first."]);
    });

    test("says so when the source no longer has the entry", () => {
        const env = setupRepo();
        putChecklist(env, "src.md", checklist([section("src/gone.zig", [entry("gone", "")])]));
        putDirectory(env, "/repo/src");
        runNext(env);
        expect(env.logs).toContain("id: none yet, run the update command");
        expect(env.logs).toContain("lines: not found in the source, so run the update command before reviewing");
    });
});

function markedFindings(): string[] {
    return [
        "  - ✓ Single responsibility: Reads the state.",
        "  - Purpose: Lets the app load state.",
        "  - ✓ Comments: Clear.",
        "  - ✓ Naming: Clear.",
        "  - ✓ Assertions: Enough.",
        "  - ✗ Tests: Missing.",
        "  - ✓ Coding rules: Clean.",
        "  - ✓ Memory: No allocation.",
        "  - ✓ Size: Small.",
    ];
}

describe("runShow", () => {
    test("needs an ID when nothing is checked", () => {
        const env = setupRepo();
        expect(runShow(env, undefined)).toBe(1);
        expect(env.errors[0]).toBe("Pass an ID, or review an item with /review:next first.");
    });

    test("needs an ID when the checklists directory is missing", () => {
        const env = setupRepo();
        env.directories.delete("/repo/docs/review");
        expect(runShow(env, undefined)).toBe(1);
        expect(env.errors[0]).toBe("Pass an ID, or review an item with /review:next first.");
    });

    test("reports an unknown ID", () => {
        const env = setupRepo();
        expect(runShow(env, "rep-nope")).toBe(1);
        expect(env.errors[0]).toBe("No review entry with ID REP-NOPE.");
    });

    test("prints a plain entry with no findings", () => {
        const env = setupRepo();
        putChecklist(env, "src.md", checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA", { reviewed: true })])]));
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 2, "run")));

        expect(runShow(env, "REP-AAAAAAAA")).toBe(0);
        expect(env.logs).toContain("ID: REP-AAAAAAAA");
        expect(env.logs).toContain("Declaration: run");
        expect(env.logs).toContain("Kind: function");
        expect(env.logs).toContain("File: src/a.zig:2-3");
        expect(env.logs).toContain(
            "Ticks: Reviewed yes, Revised no, Approved no, Actioned no, Skipped no",
        );
        expect(env.logs).toContain("Findings: none yet.");
    });

    test("prints the block for a stored review", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist(
                [
                    section("src/a.zig", [
                        entry("run", "REP-AAAAAAAA", { reviewed: true, summaryLines: markedFindings() }),
                    ], { summary: "The file summary." }),
                ],
                { packageSummary: "The package summary." },
            ),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "pub fn run() void {}\nrun();\n");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 2, "run")));

        expect(runShow(env, undefined)).toBe(0);
        expect(env.logs[0]).toBe("Package summary: The package summary.");
        expect(env.logs).toContain("❌ run (function)");
        expect(env.logs).toContain("src/a.zig:2-3 · REP-AAAAAAAA");
        expect(env.logs).toContain("1 issue");
        expect(env.logs).toContain("❌ Tests         Missing.");
        expect(env.logs).toContain("Used 1 time.");
    });

    test("a skipped entry is not picked, but its ID still shows it", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist([
                section("src/a.zig", [
                    entry("checked", "REP-AAAAAAAA", { reviewed: true }),
                    entry("skipped", "REP-BBBBBBBB", { reviewed: true, skipped: true }),
                ]),
            ]),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "checked")));

        expect(runShow(env, undefined)).toBe(0);
        expect(env.logs).toContain("ID: REP-AAAAAAAA");
        expect(runShow(env, "REP-BBBBBBBB")).toBe(0);
        expect(env.logs).toContain("ID: REP-BBBBBBBB");
    });

    test("prints a global's block without repeating its kind", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist([
                section("src/a.zig", [
                    entry("Thing (struct)", "REP-AAAAAAAA", { reviewed: true, summaryLines: markedFindings() }),
                ]),
            ]),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(`G\t/repo/src/a.zig\t1\t1\tstruct\tpublic\tThing`));

        runShow(env, "REP-AAAAAAAA");
        expect(env.logs).toContain("❌ Thing (struct)");
    });

    test("prints summaries for a plain entry and needs no source", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist(
                [section("src/gone.zig", [entry("gone", "REP-AAAAAAAA")], { summary: "The file summary." })],
                { packageSummary: "The package summary." },
            ),
        );
        runShow(env, "REP-AAAAAAAA");
        expect(env.logs).toContain("Package summary: The package summary.");
        expect(env.logs).toContain("File summary: The file summary.");
        expect(env.logs).toContain("Findings: none yet.");
    });

    test("prints plain fields when a point is missing", () => {
        const env = setupRepo();
        const findings = markedFindings().slice(0, 8);
        putChecklist(
            env,
            "src.md",
            checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA", { summaryLines: findings })])]),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "run")));
        runShow(env, "REP-AAAAAAAA");
        expect(env.logs).toContain("Findings:");
    });

    test("says the checklist may be stale when the source is gone", () => {
        const env = setupRepo();
        putChecklist(env, "src.md", checklist([section("src/gone.zig", [entry("gone", "REP-AAAAAAAA")])]));
        expect(runShow(env, "REP-AAAAAAAA")).toBe(0);
        expect(env.logs).toContain("Source: not found, so the checklist may be stale. Run the update command.");
    });

    test("prints plain stored fields when findings are incomplete", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA", { summaryLines: ["  - ✓ Comments: Only one."] })])]),
        );
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/a.zig", "");
        env.spawnResults.push(processResult(zigLine("/repo/src/a.zig", 1, "run")));
        runShow(env, "REP-AAAAAAAA");
        expect(env.logs).toContain("Findings:");
    });
});

describe("runIgnore", () => {
    test("lists the ignored paths", () => {
        const env = setupRepo();
        putFile(env, "/repo/docs/review/config.json", `{"ignore":["scripts","tmp"]}`);
        expect(runIgnore(env, ["--list"])).toBe(0);
        expect(env.logs).toEqual(["scripts", "tmp"]);
    });

    test("adds a path and relays the update output", () => {
        const env = setupRepo();
        env.spawnResults.push(processResult("updated\n", "warning\n"));
        expect(runIgnore(env, ["scripts/"])).toBe(0);
        expect(env.logs).toEqual(["Ignoring: scripts", "updated"]);
        expect(env.errors).toEqual(["warning"]);
        expect(JSON.parse(env.files.get("/repo/docs/review/config.json") ?? "")).toEqual({ ignore: ["scripts"] });
        expect(env.spawns[0]).toEqual(["bun", "/scripts/update-checklist.ts"]);
    });

    test("says when a path is already ignored", () => {
        const env = setupRepo();
        putFile(env, "/repo/docs/review/config.json", `{"ignore":["scripts"]}`);
        runIgnore(env, ["scripts"]);
        expect(env.logs[0]).toBe("scripts is already ignored.");
    });

    test("removes a path, and reports one that is not ignored", () => {
        const env = setupRepo();
        putFile(env, "/repo/docs/review/config.json", `{"ignore":["scripts"]}`);
        expect(runIgnore(env, ["--remove", "scripts"])).toBe(0);
        expect(env.logs[0]).toBe("Reviewing again: scripts");
        expect(runIgnore(env, ["--remove", "scripts"])).toBe(1);
        expect(env.errors[0]).toBe("scripts is not ignored.");
    });

    test("prints usage without a path", () => {
        const env = setupRepo();
        expect(runIgnore(env, [])).toBe(1);
        expect(env.errors).toHaveLength(3);
    });
});

describe("runListActions", () => {
    test("reports when nothing is pending", () => {
        const env = setupRepo();
        putChecklist(env, "src.md", checklist([section("src/a.zig", [entry("run", "REP-AAAAAAAA")])]));
        expect(runListActions(env, [])).toBe(0);
        expect(env.logs).toEqual(["No actions are pending."]);
    });

    test("lists package, file and item actions and the needs-detail count", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist(
                [
                    section(
                        "src/a.zig",
                        [
                            entry("run", "REP-AAAAAAAA", { summaryLines: ["  - Action: Rename it.", "  - Action needs more detail: Which name?"] }),
                            entry("done", "REP-BBBBBBBB", { actioned: true, summaryLines: ["  - Action: Already done."] }),
                        ],
                        { actions: ["Move it."], needsDetail: ["Where?"] },
                    ),
                ],
                { packageActions: ["Split it."], packageNeedsDetail: ["How?"] },
            ),
        );

        runListActions(env, []);
        expect(env.logs).toContain("Package: src");
        expect(env.logs).toContain("  - Split it.");
        expect(env.logs).toContain("File: src/a.zig");
        expect(env.logs).toContain("  - Move it.");
        expect(env.logs).toContain("Item: REP-AAAAAAAA run");
        expect(env.logs).toContain("  - Rename it.");
        expect(env.logs).not.toContain("  - Already done.");
        expect(env.logs).toContain("Actions needing more detail: 3");

        env.logs.length = 0;
        runListActions(env, ["--needs-detail"]);
        expect(env.logs).toContain("  - How?");
        expect(env.logs).toContain("  - Where?");
        expect(env.logs).toContain("  - Which name?");
    });

    test("says when nothing needs more detail", () => {
        const env = setupRepo();
        runListActions(env, ["--needs-detail"]);
        expect(env.logs).toEqual(["No actions need more detail."]);
    });

    test("handles a missing checklists directory", () => {
        const env = setupRepo();
        env.directories.delete("/repo/docs/review");
        runListActions(env, []);
        expect(env.logs).toContain("No actions are pending.");
    });
});

describe("runResetSkips", () => {
    test("reports when nothing is skipped", () => {
        const env = setupRepo();
        expect(runResetSkips(env)).toBe(0);
        expect(env.logs).toEqual(["Nothing is skipped."]);
    });

    test("clears item, file, package and directory skips", () => {
        const env = setupRepo();
        putChecklist(
            env,
            "src.md",
            checklist(
                [section("src/a.zig", [entry("run", "REP-AAAAAAAA", { skipped: true })], { skipped: true })],
                { packageSkipped: true, skippedDirectories: ["old", "legacy"] },
            ),
        );
        expect(runResetSkips(env)).toBe(0);
        expect(env.logs).toEqual(["Reset 1 items, 1 files, 1 packages and 2 directories."]);
        const parsed = parseChecklist(env.files.get("/repo/docs/review/src.md") ?? "");
        expect(parsed.packageSkipped).toBe(false);
        expect(parsed.skippedDirectories).toEqual([]);
        expect(parsed.sections[0].skipped).toBe(false);
        expect(parsed.sections[0].entries[0].skipped).toBe(false);
    });
});

describe("runBootstrap", () => {
    test("creates the config and the CLAUDE.md rule, then updates", () => {
        const env = createFakeEnvironment();
        env.directories.set("/", []);
        putDirectory(env, "/repo");
        putFile(env, "/repo/.git");
        env.spawnResults.push(processResult("updated\n"));

        expect(runBootstrap(env, ["/repo"])).toBe(0);
        expect(env.files.has("/repo/docs/review/config.json")).toBe(true);
        const claude = env.files.get("/repo/CLAUDE.md") ?? "";
        expect(claude).toContain("If a reviewed item is changed in the code");
        expect(claude).toContain("Run `/review:update`");
        expect(env.logs[0]).toBe("Wrote /repo/docs/review/config.json");
        expect(env.logs[1]).toBe("Added the review rule to /repo/CLAUDE.md");
        expect(env.logs[2]).toBe("Review system ready in /repo");
        expect(env.logs[3]).toBe("updated");
        expect(env.spawns[0]).toEqual(["bun", "/scripts/update-checklist.ts"]);
    });

    test("keeps an existing config and rule and appends after text without a newline", () => {
        const env = createFakeEnvironment();
        env.directories.set("/", []);
        putDirectory(env, "/repo");
        putFile(env, "/repo/.git");
        putDirectory(env, "/repo/docs");
        putDirectory(env, "/repo/docs/review");
        putFile(env, "/repo/docs/review/config.json", `{"ignore":["x"]}`);
        putFile(env, "/repo/CLAUDE.md", "Existing text");
        env.spawnResults.push(processResult("", "", 3));

        expect(runBootstrap(env, [])).toBe(3);
        expect(env.logs).not.toContain("Wrote /repo/docs/review/config.json");
        expect((env.files.get("/repo/CLAUDE.md") ?? "").startsWith("Existing text\n")).toBe(true);
    });
});
