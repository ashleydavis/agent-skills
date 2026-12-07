import { describe, expect, test } from "bun:test";
import { printReviewBlock, IReviewBlock } from "../review-block.ts";

function failingBlock(): IReviewBlock {
    return {
        name: "build",
        kind: "function",
        file: "src/build.zig",
        startLine: 12,
        endLine: 30,
        id: "REP-1234ABCD",
        responsibility: { passed: false, text: "builds the app; runs the tests" },
        purpose: "Gives every app one build.",
        points: [
            { name: "Comments", passed: false, finding: "No comment." },
            { name: "Naming", passed: true, finding: "Clear." },
            { name: "Assertions", passed: false, finding: "None." },
            { name: "Tests", passed: false, finding: "No test." },
            { name: "Coding rules", passed: false, finding: "One breach." },
            { name: "Memory", passed: true, finding: "No allocation." },
            { name: "Size", passed: false, finding: "Too long." },
        ],
        completed: 11,
        total: 20,
    };
}

function capture(block: IReviewBlock): string[] {
    const lines: string[] = [];
    printReviewBlock(block, (line) => lines.push(line));
    return lines;
}

describe("printReviewBlock", () => {
    test("prints a failing block with the issue count and progress", () => {
        const lines = capture(failingBlock());
        expect(lines[0]).toBe("❌ build (function)");
        expect(lines[1]).toBe("src/build.zig:12-30 · REP-1234ABCD");
        expect(lines[2]).toBe("6 issues");
        expect(lines).toContain("❌ Single responsibility: builds the app; runs the tests.");
        expect(lines).toContain("ⓘ  Purpose       Gives every app one build.");
        expect(lines).toContain("❌ Comments      No comment.");
        expect(lines).toContain("✅ Naming        Clear.");
        expect(lines[lines.length - 2]).toBe("11 of 20 items completed");
        expect(lines[lines.length - 1]).toBe("a approve · q question · r revise");
    });

    test("prints a passing block with zero issues", () => {
        const block = failingBlock();
        block.responsibility = { passed: true, text: "builds the app" };
        for (const point of block.points) {
            point.passed = true;
        }
        const lines = capture(block);
        expect(lines[0]).toBe("✅ build (function)");
        expect(lines[2]).toBe("0 issues");
    });

    test("prints one issue in the singular", () => {
        const block = failingBlock();
        block.responsibility = { passed: true, text: "builds the app" };
        for (const point of block.points) {
            point.passed = true;
        }
        block.points[3].passed = false;
        expect(capture(block)[2]).toBe("1 issue");
    });

    test("prints the package and file summaries when given", () => {
        const block = failingBlock();
        block.packageSummary = "The build package.";
        block.fileSummary = "The build file.";
        block.uses = "Used 3 times.";
        const lines = capture(block);
        expect(lines[0]).toBe("Package summary: The build package.");
        expect(lines[1]).toBe("");
        expect(lines[2]).toBe("File summary: The build file.");
        expect(lines[3]).toBe("");
        expect(lines[4]).toBe("❌ build (function)");
        expect(lines[7]).toBe("Used 3 times.");
    });

    test("adds a full stop to a finding that has none", () => {
        const block = failingBlock();
        block.points[0].finding = "No comment";
        expect(capture(block)).toContain("❌ Comments      No comment.");
    });

    test("prints empty text without a full stop", () => {
        const block = failingBlock();
        block.responsibility = { passed: true, text: "" };
        block.purpose = "";
        block.points[0].passed = true;
        block.points[0].finding = "";
        const lines = capture(block);
        expect(lines).toContain("✅ Single responsibility: ");
        expect(lines).toContain("ⓘ  Purpose       ");
        expect(lines).toContain("✅ Comments      ");
    });

    test("wraps a long finding under the finding column", () => {
        const block = failingBlock();
        block.points[0].finding =
            "This finding is long enough that it has to wrap onto a second line so the columns are tested.";
        const lines = capture(block);
        const first = lines.findIndex((line) => line.startsWith("❌ Comments"));
        expect(first).toBeGreaterThan(-1);
        expect(lines[first].startsWith("❌ Comments      This finding")).toBe(true);
        expect(lines[first + 1]).toBe(`${" ".repeat(17)}columns are tested.`);
    });
});
