// Defines one review block and prints it with a coloured tick or cross. It is
// used by show-review.ts, which prints a stored review.
//
// This file is imported by show-review.ts.

/** One review point: what it is, whether it passed and the one-line finding. */
export interface IReviewPoint {
    name: string;
    passed: boolean;
    finding: string;
}

/** The declaration's single responsibility, and whether it has only one. */
export interface IReviewResponsibility {
    passed: boolean;
    text: string;
}

/** Everything one review block shows. */
export interface IReviewBlock {
    name: string;
    kind: string;
    file: string;
    startLine: number;
    endLine: number;
    id: string;
    responsibility: IReviewResponsibility;
    purpose: string;
    points: IReviewPoint[];
    completed: number;
    total: number;
    packageSummary?: string;
    fileSummary?: string;
    uses?: string;
}

/** Prints one review block, with a green tick or a red cross on each line. */
export function printReviewBlock(block: IReviewBlock, log: (line: string) => void): void {
    const failures =
        block.points.filter((point) => !point.passed).length + (block.responsibility.passed ? 0 : 1);
    const status = symbol(failures === 0);
    const failedCount = `${failures} ${failures === 1 ? "issue" : "issues"}`;

    if (block.packageSummary !== undefined && block.packageSummary !== "") {
        log(`Package summary: ${block.packageSummary}`);
        log("");
    }
    if (block.fileSummary !== undefined && block.fileSummary !== "") {
        log(`File summary: ${block.fileSummary}`);
        log("");
    }

    log(`${status} ${block.name} (${block.kind})`);
    log(`${block.file}:${block.startLine}-${block.endLine} · ${block.id}`);
    log(failedCount);
    if (block.uses !== undefined && block.uses !== "") {
        log(block.uses);
    }
    log("");
    printWrapped(`${symbol(block.responsibility.passed)} Single responsibility: `, sentenceEnd(block.responsibility.text), log);
    printWrapped(`ⓘ  ${"Purpose".padEnd(14)}`, sentenceEnd(block.purpose), log);
    log("");
    for (const point of block.points) {
        printWrapped(`${symbol(point.passed)} ${point.name.padEnd(14)}`, sentenceEnd(point.finding), log);
    }
    log("");
    log(`${block.completed} of ${block.total} items completed`);
    log("a approve · q question · r revise");
}

// The tick and cross are emoji, so their red and green survive every terminal
// and every reply, where colour codes are stripped.
function symbol(passed: boolean): string {
    if (passed) {
        return "✅";
    }
    return "❌";
}

// How wide a line may be before its text is wrapped. The reply adds a small
// indent of its own, so this leaves room for it.
const blockWidth = 92;

// Prints a label and its text, wrapping the text and aligning every line after
// the first under the first one.
function printWrapped(prefix: string, text: string, log: (line: string) => void): void {
    const prefixWidth = displayWidth(prefix);
    const indent = " ".repeat(prefixWidth);
    const width = Math.max(20, blockWidth - prefixWidth);
    const lines = wrapText(text, width);
    log(`${prefix}${lines[0]}`);
    for (const line of lines.slice(1)) {
        log(`${indent}${line}`);
    }
}

// The number of columns a string takes. The tick and cross are one code point
// each but two columns, which a plain string length would miss.
function displayWidth(text: string): number {
    let width = 0;
    for (const character of text) {
        if (character === "✅" || character === "❌") {
            width += 2;
        } else {
            width += 1;
        }
    }
    return width;
}

// A finding is a sentence, so it ends with a full stop. The review command is
// asked to write one, and this covers a stored one that lost it.
function sentenceEnd(text: string): string {
    if (text === "") {
        return text;
    }
    const last = text[text.length - 1];
    if (last === "." || last === "!" || last === "?") {
        return text;
    }
    return `${text}.`;
}

function wrapText(text: string, width: number): string[] {
    const lines: string[] = [];
    let current = "";
    for (const word of text.split(" ")) {
        if (word === "") {
            continue;
        }
        if (current === "") {
            current = word;
            continue;
        }
        if (current.length + 1 + word.length <= width) {
            current += ` ${word}`;
            continue;
        }
        lines.push(current);
        current = word;
    }
    if (current !== "") {
        lines.push(current);
    }
    if (lines.length === 0) {
        return [""];
    }
    return lines;
}
