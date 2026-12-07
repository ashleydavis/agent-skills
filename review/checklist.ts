// Defines the review checklist file format and reads and writes it. A checklist
// is one markdown file per package, app or library: a summary of the package,
// one section per source file with a summary of that file, and for each function
// and global declaration a code, three tick boxes and the reviewer's summary.
//
// This file is imported by update-checklist.ts and next-unchecked.ts.

import { createHash } from "node:crypto";

/** One function's entry: its review state and the reviewer's summary, as written under it. */
export interface IChecklistEntry {
    name: string;
    code: string;
    reviewed: boolean;
    revised: boolean;
    approved: boolean;
    actioned: boolean;
    skipped: boolean;
    summaryLines: string[];
}

/** One source file's section: the file's summary, its actions and its entries. The path is relative to the repository root. */
export interface IChecklistSection {
    filePath: string;
    summary: string;
    actions: string[];
    actioned: string[];
    needsDetail: string[];
    skipped: boolean;
    entries: IChecklistEntry[];
}

/** A whole checklist: the package's summary, its actions and its file sections. */
export interface IChecklist {
    packageSummary: string;
    packageActions: string[];
    packageActioned: string[];
    packageNeedsDetail: string[];
    packageSkipped: boolean;
    skippedDirectories: string[];
    sections: IChecklistSection[];
}

const sectionPattern = /^##\s+`(.+)`\s*$/;
const entryPattern = /^-\s+`(.+?)`(?:\s+\[([^\]]+)\])?\s*$/;
const tickPattern = /^\s+-\s+\[([ xX])\]\s+(Reviewed|Revised|Approved|Actioned|Skipped)\s*$/;
const summaryPattern = /^Summary:\s*(.*)$/;
const actionPattern = /^-\s*Action:\s*(.*)$/;
const actionedPattern = /^-\s*Actioned:\s*(.*)$/;
const needsDetailPattern = /^-\s*Action needs more detail:\s*(.*)$/;
const skippedPattern = /^-\s*Skipped\s*$/;
const skippedDirectoryPattern = /^-\s*Skipped directory:\s*(.+)$/;
const headingPattern = /^#\s+([^/\s]+)\/(.+)\s*$/;

/** The code that names one entry: a short project prefix and a hash of where it lives. */
export function entryCode(repoName: string, filePath: string, label: string): string {
    const prefix = repoName.slice(0, 3).toUpperCase().padEnd(3, "X");
    const hash = createHash("sha256").update(`${repoName}/${filePath}::${label}`).digest("hex");
    return `${prefix}-${hash.slice(0, 8).toUpperCase()}`;
}

/** Reads a checklist back, keeping the package and file summaries and each entry's ticks and summary. */
export function parseChecklist(text: string): IChecklist {
    const checklist: IChecklist = {
        packageSummary: "",
        packageActions: [],
        packageActioned: [],
        packageNeedsDetail: [],
        packageSkipped: false,
        skippedDirectories: [],
        sections: [],
    };
    let section: IChecklistSection | null = null;
    let entry: IChecklistEntry | null = null;

    for (const line of text.split("\n")) {
        const sectionMatch = sectionPattern.exec(line);
        if (sectionMatch !== null) {
            section = {
                filePath: sectionMatch[1],
                summary: "",
                actions: [],
                actioned: [],
                needsDetail: [],
                skipped: false,
                entries: [],
            };
            checklist.sections.push(section);
            entry = null;
            continue;
        }

        if (entry === null) {
            const summaryMatch = summaryPattern.exec(line);
            if (summaryMatch !== null) {
                if (section === null) {
                    checklist.packageSummary = summaryMatch[1].trim();
                } else {
                    section.summary = summaryMatch[1].trim();
                }
                continue;
            }

            const actionMatch = actionPattern.exec(line);
            if (actionMatch !== null) {
                if (section === null) {
                    checklist.packageActions.push(actionMatch[1].trim());
                } else {
                    section.actions.push(actionMatch[1].trim());
                }
                continue;
            }

            const actionedMatch = actionedPattern.exec(line);
            if (actionedMatch !== null) {
                if (section === null) {
                    checklist.packageActioned.push(actionedMatch[1].trim());
                } else {
                    section.actioned.push(actionedMatch[1].trim());
                }
                continue;
            }

            const needsDetailMatch = needsDetailPattern.exec(line);
            if (needsDetailMatch !== null) {
                if (section === null) {
                    checklist.packageNeedsDetail.push(needsDetailMatch[1].trim());
                } else {
                    section.needsDetail.push(needsDetailMatch[1].trim());
                }
                continue;
            }

            if (skippedPattern.test(line)) {
                if (section === null) {
                    checklist.packageSkipped = true;
                } else {
                    section.skipped = true;
                }
                continue;
            }

            const skippedDirectoryMatch = skippedDirectoryPattern.exec(line);
            if (skippedDirectoryMatch !== null && section === null) {
                checklist.skippedDirectories.push(skippedDirectoryMatch[1].trim());
                continue;
            }
        }

        const entryMatch = entryPattern.exec(line);
        if (entryMatch !== null && section !== null) {
            entry = {
                name: entryMatch[1],
                code: entryMatch[2] ?? "",
                reviewed: false,
                revised: false,
                approved: false,
                actioned: false,
                skipped: false,
                summaryLines: [],
            };
            section.entries.push(entry);
            continue;
        }

        if (entry === null) {
            continue;
        }

        const tickMatch = tickPattern.exec(line);
        if (tickMatch !== null) {
            const ticked = tickMatch[1].toLowerCase() === "x";
            if (tickMatch[2] === "Reviewed") {
                entry.reviewed = ticked;
            }
            if (tickMatch[2] === "Revised") {
                entry.revised = ticked;
            }
            if (tickMatch[2] === "Approved") {
                entry.approved = ticked;
            }
            if (tickMatch[2] === "Actioned") {
                entry.actioned = ticked;
            }
            if (tickMatch[2] === "Skipped") {
                entry.skipped = ticked;
            }
            continue;
        }

        if (line.trim().length > 0) {
            entry.summaryLines.push(line);
        }
    }

    return checklist;
}

/** Reads the package path from a checklist's heading, such as `packages/ziggy`. */
export function parseChecklistPackagePath(text: string): string | null {
    for (const line of text.split("\n")) {
        const headingMatch = headingPattern.exec(line);
        if (headingMatch !== null) {
            return headingMatch[2].trim();
        }
    }
    return null;
}

/** Writes the checklist markdown for one package from its current summary and sections. */
export function renderChecklist(repoName: string, packagePath: string, checklist: IChecklist): string {
    const lines: string[] = [];
    lines.push(`# ${repoName}/${packagePath}`);
    lines.push("");
    if (checklist.packageSummary !== "") {
        lines.push(`Summary: ${checklist.packageSummary}`);
    }
    for (const action of checklist.packageActions) {
        lines.push(`- Action: ${action}`);
    }
    for (const action of checklist.packageActioned) {
        lines.push(`- Actioned: ${action}`);
    }
    for (const action of checklist.packageNeedsDetail) {
        lines.push(`- Action needs more detail: ${action}`);
    }
    for (const directory of checklist.skippedDirectories) {
        lines.push(`- Skipped directory: ${directory}`);
    }
    if (checklist.packageSkipped) {
        lines.push("- Skipped");
    }
    if (
        checklist.packageSummary !== "" ||
        checklist.packageActions.length > 0 ||
        checklist.packageActioned.length > 0 ||
        checklist.packageNeedsDetail.length > 0 ||
        checklist.skippedDirectories.length > 0 ||
        checklist.packageSkipped
    ) {
        lines.push("");
    }
    lines.push("Each function and global declaration has tick boxes for its review, revision, approval, actioned state and skip state. The review command ticks `Reviewed` and writes the findings under them.");
    lines.push("");

    for (const section of checklist.sections) {
        lines.push(`## \`${section.filePath}\``);
        lines.push("");
        if (section.summary !== "") {
            lines.push(`Summary: ${section.summary}`);
        }
        for (const action of section.actions) {
            lines.push(`- Action: ${action}`);
        }
        for (const action of section.actioned) {
            lines.push(`- Actioned: ${action}`);
        }
        for (const action of section.needsDetail) {
            lines.push(`- Action needs more detail: ${action}`);
        }
        if (section.skipped) {
            lines.push("- Skipped");
        }
        if (
            section.summary !== "" ||
            section.actions.length > 0 ||
            section.actioned.length > 0 ||
            section.needsDetail.length > 0 ||
            section.skipped
        ) {
            lines.push("");
        }
        for (const entry of section.entries) {
            if (entry.code === "") {
                lines.push(`- \`${entry.name}\``);
            } else {
                lines.push(`- \`${entry.name}\` [${entry.code}]`);
            }
            lines.push(`  - [${tickMark(entry.reviewed)}] Reviewed`);
            lines.push(`  - [${tickMark(entry.revised)}] Revised`);
            lines.push(`  - [${tickMark(entry.approved)}] Approved`);
            lines.push(`  - [${tickMark(entry.actioned)}] Actioned`);
            lines.push(`  - [${tickMark(entry.skipped)}] Skipped`);
            for (const summaryLine of entry.summaryLines) {
                lines.push(summaryLine);
            }
            lines.push("");
        }
    }

    return `${lines.join("\n").trimEnd()}\n`;
}

function tickMark(ticked: boolean): string {
    if (ticked) {
        return "x";
    }
    return " ";
}
