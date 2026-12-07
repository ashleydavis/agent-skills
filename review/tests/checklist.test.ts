import { describe, expect, test } from "bun:test";
import {
    entryCode,
    parseChecklist,
    parseChecklistPackagePath,
    renderChecklist,
    IChecklist,
} from "../checklist.ts";

function fullChecklist(): IChecklist {
    return {
        packageSummary: "Keeps the state files.",
        packageActions: ["Move the file.", "Rename the type."],
        packageActioned: ["Split the package."],
        packageNeedsDetail: ["Which file?"],
        packageSkipped: true,
        skippedDirectories: ["src/old", "src/legacy"],
        sections: [
            {
                filePath: "src/state.zig",
                summary: "Reads and writes the state file.",
                actions: ["Use the shared reader."],
                actioned: ["Drop the second reader."],
                needsDetail: ["What should the reader be called?"],
                skipped: false,
                entries: [
                    {
                        name: "readState",
                        code: "REP-1234ABCD",
                        reviewed: true,
                        revised: false,
                        approved: true,
                        actioned: false,
                        skipped: true,
                        summaryLines: ["  - ✓ Comments: Clear.", "  - Size: Small."],
                    },
                    {
                        name: "writeState",
                        code: "REP-5678EF90",
                        reviewed: false,
                        revised: true,
                        approved: false,
                        actioned: true,
                        skipped: false,
                        summaryLines: [],
                    },
                ],
            },
        ],
    };
}

describe("entryCode", () => {
    test("is stable for the same place and label", () => {
        expect(entryCode("repo", "src/a.zig", "run")).toBe(entryCode("repo", "src/a.zig", "run"));
    });

    test("differs for a different label and place", () => {
        expect(entryCode("repo", "src/a.zig", "run")).not.toBe(entryCode("repo", "src/a.zig", "stop"));
        expect(entryCode("repo", "src/a.zig", "run")).not.toBe(entryCode("repo", "src/b.zig", "run"));
    });

    test("uses three upper-case letters and eight hash characters", () => {
        expect(entryCode("ab", "src/a.zig", "run")).toMatch(/^ABX-[0-9A-F]{8}$/);
    });
});

describe("checklist format", () => {
    test("round-trips every field", () => {
        const checklist = fullChecklist();
        const rendered = renderChecklist("repo", "packages/state", checklist);
        const parsed = parseChecklist(rendered);
        expect(parsed).toEqual(checklist);
        expect(parseChecklistPackagePath(rendered)).toBe("packages/state");
    });

    test("renders a checklist with no summaries, actions or skips", () => {
        const checklist: IChecklist = {
            packageSummary: "",
            packageActions: [],
            packageActioned: [],
            packageNeedsDetail: [],
            packageSkipped: false,
            skippedDirectories: [],
            sections: [
                {
                    filePath: "src/a.zig",
                    summary: "",
                    actions: [],
                    actioned: [],
                    needsDetail: [],
                    skipped: false,
                    entries: [
                        {
                            name: "run",
                            code: "",
                            reviewed: false,
                            revised: false,
                            approved: false,
                            actioned: false,
                            skipped: false,
                            summaryLines: [],
                        },
                    ],
                },
            ],
        };
        expect(parseChecklist(renderChecklist("repo", "root", checklist))).toEqual(checklist);
    });

    test("ignores lines outside an entry and unmarked summary lines", () => {
        const text = [
            "# repo/root",
            "",
            "Text before any entry.",
            "",
            "## `src/a.zig`",
            "",
            "Unknown section text.",
            "",
            "- `run` [REP-ABCD1234]",
            "  - [x] Reviewed",
            "  - [X] Revised",
            "  - [ ] Approved",
            "  - [x] Actioned",
            "  - [X] Skipped",
            "  - an ordinary finding line",
            "",
            "a line with no meaning",
            "- without a code",
        ].join("\n");
        const parsed = parseChecklist(text);
        expect(parsed.sections).toHaveLength(1);
        expect(parsed.sections[0].entries[0]).toEqual({
            name: "run",
            code: "REP-ABCD1234",
            reviewed: true,
            revised: true,
            approved: false,
            actioned: true,
            skipped: true,
            summaryLines: ["  - an ordinary finding line", "a line with no meaning", "- without a code"],
        });
    });

    test("finds no package path without a heading", () => {
        expect(parseChecklistPackagePath("no heading")).toBeNull();
    });

    test("parses an empty checklist", () => {
        expect(parseChecklist("")).toEqual({
            packageSummary: "",
            packageActions: [],
            packageActioned: [],
            packageNeedsDetail: [],
            packageSkipped: false,
            skippedDirectories: [],
            sections: [],
        });
    });
});
