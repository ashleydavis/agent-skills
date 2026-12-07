// The review commands' logic: update, next, show, ignore, list actions, reset
// skips and bootstrap. Every external effect goes through the environment, so
// the unit tests run the whole system with no real file, process or compiler.
//
// The command line wrappers call these functions with createRealEnvironment().

import { basename, join } from "node:path";
import { entryCode, parseChecklist, parseChecklistPackagePath, renderChecklist, IChecklistEntry, IChecklistSection } from "./checklist.ts";
import { IEnvironment, IProcessResult } from "./environment.ts";
import { findRepoRoot } from "./repo-root.ts";
import { configPathOf, readReviewConfig, reviewDirOf, IReviewConfig } from "./review-config.ts";
import { printReviewBlock, IReviewPoint } from "./review-block.ts";
import { findSourcePackages, itemLabel, listSourceFiles, ISourceItem, ISourcePackage } from "./source-functions.ts";

const pointNames = ["Comments", "Naming", "Assertions", "Tests", "Coding rules", "Memory", "Size"];

interface IFoundEntry {
    checklistPath: string;
    packagePath: string;
    packageSummary: string;
    packageSkipped: boolean;
    skippedDirectories: string[];
    section: IChecklistSection;
    entry: IChecklistEntry;
}

interface IStoredFindings {
    responsibility: { passed: boolean; text: string };
    purpose: string;
    points: IReviewPoint[];
}

interface IUncheckedEntry {
    checklistPath: string;
    packagePath: string;
    packageSummary: string;
    filePath: string;
    fileSummary: string;
    entry: IChecklistEntry;
}

interface ITargetBlock {
    heading: string;
    checklistPath: string;
    detailLine?: string;
    actions: string[];
}

export function runUpdate(env: IEnvironment): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    const repoName = basename(rootDir);
    const reviewDir = reviewDirOf(rootDir);
    const config = readReviewConfig(rootDir, env);
    const packages = findSourcePackages(rootDir, [rootDir], config.ignore ?? [], env);

    const collidingNames = findCollidingNames(packages);
    const writtenFileNames = new Set<string>();
    let fileCount = 0;
    let functionCount = 0;
    let globalCount = 0;
    let addedCount = 0;
    let removedCount = 0;

    for (const sourcePackage of packages) {
        const checklistPath = join(reviewDir, checklistFileName(sourcePackage, collidingNames));
        writtenFileNames.add(checklistPath);
        const existingText = env.exists(checklistPath) ? env.readFile(checklistPath) : "";
        const merge = mergePackage(repoName, sourcePackage, existingText, env);
        env.writeFile(
            checklistPath,
            renderChecklist(repoName, sourcePackage.path, {
                packageSummary: merge.packageSummary,
                packageActions: merge.packageActions,
                packageActioned: merge.packageActioned,
                packageNeedsDetail: merge.packageNeedsDetail,
                packageSkipped: merge.packageSkipped,
                skippedDirectories: merge.skippedDirectories,
                sections: merge.sections,
            }),
        );

        fileCount += sourcePackage.files.length;
        functionCount += merge.functionCount;
        globalCount += merge.globalCount;
        addedCount += merge.addedCount;
        removedCount += merge.removedCount;
    }

    const deletedCount = deleteStaleChecklists(reviewDir, writtenFileNames, env);
    env.log(
        `${repoName}: ${packages.length} packages, ${fileCount} files, ${functionCount} functions, ${globalCount} globals, ${addedCount} added, ${removedCount} removed, ${deletedCount} package checklists removed`,
    );
    return 0;
}

export function runNext(env: IEnvironment): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    const config = readReviewConfig(rootDir, env);
    const reviewDir = reviewDirOf(rootDir);
    const scan = collectUncheckedEntries(rootDir, reviewDir, env);

    if (scan.checklistCount === 0) {
        env.log("No review checklists found. Run bun ~/agent-skills/review/update-checklist.ts first.");
        return 0;
    }
    if (scan.unchecked.length === 0) {
        env.log("No unchecked declarations remain.");
        return 0;
    }

    const next = scan.unchecked[0];
    env.log(`file: ${next.filePath}`);
    env.log(`package: ${next.packagePath}`);
    env.log(`package summary: ${summaryOrPlaceholder(next.packageSummary)}`);
    env.log(`file summary: ${summaryOrPlaceholder(next.fileSummary)}`);
    env.log(`declaration: ${next.entry.name}`);
    env.log(`id: ${next.entry.code === "" ? "none yet, run the update command" : next.entry.code}`);
    env.log(`checklist: ${next.checklistPath}`);
    env.log(`checklist entry: ${entryLine(next.entry)}`);
    env.log(`remaining unchecked: ${scan.unchecked.length}`);
    env.log(`completed: ${scan.completed}`);
    env.log(`total: ${scan.total}`);

    const sourceItem = findSourceItem(rootDir, next.packagePath, next.filePath, next.entry.name, config, env);
    if (sourceItem === null) {
        env.log("lines: not found in the source, so run the update command before reviewing");
    } else {
        env.log(`kind: ${sourceItem.kind}`);
        env.log(`lines: ${sourceItem.startLine}-${sourceItem.endLine}`);
    }
    return 0;
}

export function runShow(env: IEnvironment, id: string | undefined): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    const config = readReviewConfig(rootDir, env);
    const reviewDir = reviewDirOf(rootDir);
    const entries = loadEntries(rootDir, reviewDir, env);

    const explicitId = (id ?? "").trim();
    const found = findRequestedEntry(entries, explicitId);
    if (found === null) {
        if (explicitId !== "") {
            env.error(`No review entry with ID ${explicitId.toUpperCase()}.`);
        } else {
            env.error("Pass an ID, or review an item with /review:next first.");
        }
        return 1;
    }

    const item = findSourceItem(rootDir, found.packagePath, found.section.filePath, found.entry.name, config, env);
    const findings = parseStoredFindings(found.entry.summaryLines);

    if (item !== null && findings !== null) {
        const kind = item.kind;
        printReviewBlock(
            {
                name: bareName(found.entry.name, kind),
                kind,
                file: found.section.filePath,
                startLine: item.startLine,
                endLine: item.endLine,
                id: found.entry.code,
                responsibility: findings.responsibility,
                purpose: findings.purpose,
                points: findings.points,
                completed: entries.filter((candidate) => candidate.entry.reviewed || candidate.entry.approved).length,
                total: entries.filter((candidate) => !candidate.entry.skipped).length,
                packageSummary: found.packageSummary,
                fileSummary: found.section.summary,
                uses: usageLine(findUsages(rootDir, item, config, env)),
            },
            env.log,
        );
        return 0;
    }

    printStoredEntry(found, item, env);
    return 0;
}

export function runIgnore(env: IEnvironment, args: string[]): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    const configPath = configPathOf(rootDir);
    const wantsList = args[0] === "--list";
    const wantsRemove = args[0] === "--remove";
    const target = wantsRemove ? args[1] : args[0];

    if (wantsList) {
        for (const entry of readReviewConfig(rootDir, env).ignore ?? []) {
            env.log(entry);
        }
        return 0;
    }

    if (target === undefined || target === "") {
        env.error("Usage: bun ~/agent-skills/review/ignore-path.ts <file-or-directory>");
        env.error("       bun ~/agent-skills/review/ignore-path.ts --remove <file-or-directory>");
        env.error("       bun ~/agent-skills/review/ignore-path.ts --list");
        return 1;
    }

    const normalized = target.replace(/\/+$/, "");
    const config = readReviewConfig(rootDir, env);
    const ignore = new Set(config.ignore ?? []);
    if (wantsRemove) {
        if (!ignore.delete(normalized)) {
            env.error(`${normalized} is not ignored.`);
            return 1;
        }
        env.log(`Reviewing again: ${normalized}`);
    } else {
        if (ignore.has(normalized)) {
            env.log(`${normalized} is already ignored.`);
        } else {
            ignore.add(normalized);
            env.log(`Ignoring: ${normalized}`);
        }
    }
    config.ignore = [...ignore].sort();
    env.writeFile(configPath, `${JSON.stringify(config, null, 4)}\n`);

    const result = env.spawn(["bun", join(env.scriptDirectory(), "update-checklist.ts")]);
    writeProcessOutput(result, env);
    return result.exitCode ?? 1;
}

export function runListActions(env: IEnvironment, args: string[]): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    readReviewConfig(rootDir, env);
    const reviewDir = reviewDirOf(rootDir);
    const wantsNeedsDetail = args.includes("--needs-detail");
    const blocks: ITargetBlock[] = [];

    if (env.exists(reviewDir)) {
        for (const checklistName of env.readDirectory(reviewDir).filter((entry) => entry.isFile && entry.name.endsWith(".md")).map((entry) => entry.name).sort()) {
            const checklistPath = `docs/review/${checklistName}`;
            const text = env.readFile(join(rootDir, checklistPath));
            const checklist = parseChecklist(text);
            const packagePath = parseChecklistPackagePath(text) ?? "";
            addBlock(blocks, `Package: ${packagePath}`, checklistPath, wantsNeedsDetail ? checklist.packageNeedsDetail : checklist.packageActions);

            for (const section of checklist.sections) {
                addBlock(blocks, `File: ${section.filePath}`, checklistPath, wantsNeedsDetail ? section.needsDetail : section.actions);
                for (const entry of section.entries) {
                    if (!wantsNeedsDetail && entry.actioned) {
                        continue;
                    }
                    const actions: string[] = [];
                    for (const line of entry.summaryLines) {
                        const match = wantsNeedsDetail
                            ? /^\s*-\s*Action needs more detail:\s*(.*)$/.exec(line)
                            : /^\s*-\s*Action:\s*(.*)$/.exec(line);
                        if (match !== null) {
                            actions.push(match[1].trim());
                        }
                    }
                    if (actions.length > 0) {
                        blocks.push({
                            heading: `Item: ${entry.code} ${entry.name}`,
                            checklistPath,
                            detailLine: `File: ${section.filePath}`,
                            actions,
                        });
                    }
                }
            }
        }
    }

    for (const block of blocks) {
        env.log(block.heading);
        if (block.detailLine !== undefined) {
            env.log(block.detailLine);
        }
        env.log(`Checklist: ${block.checklistPath}`);
        for (const action of block.actions) {
            env.log(`  - ${action}`);
        }
        env.log("");
    }

    if (wantsNeedsDetail) {
        if (blocks.length === 0) {
            env.log("No actions need more detail.");
        }
        return 0;
    }

    if (blocks.length === 0) {
        env.log("No actions are pending.");
    }
    const needsDetailCount = countNeedsDetail(rootDir, reviewDir, env);
    if (needsDetailCount > 0) {
        env.log(`Actions needing more detail: ${needsDetailCount}`);
    }
    return 0;
}

export function runResetSkips(env: IEnvironment): number {
    const rootDir = findRepoRoot(env.cwd(), env.exists);
    readReviewConfig(rootDir, env);
    const reviewDir = reviewDirOf(rootDir);
    let itemCount = 0;
    let fileCount = 0;
    let packageCount = 0;
    let directoryCount = 0;

    if (env.exists(reviewDir)) {
        for (const checklistName of env.readDirectory(reviewDir).filter((entry) => entry.isFile && entry.name.endsWith(".md")).map((entry) => entry.name).sort()) {
            const checklistPath = join(reviewDir, checklistName);
            const text = env.readFile(checklistPath);
            const checklist = parseChecklist(text);
            const packagePath = parseChecklistPackagePath(text) ?? "";
            let changed = false;

            if (checklist.packageSkipped) {
                checklist.packageSkipped = false;
                packageCount += 1;
                changed = true;
            }
            if (checklist.skippedDirectories.length > 0) {
                directoryCount += checklist.skippedDirectories.length;
                checklist.skippedDirectories = [];
                changed = true;
            }
            for (const section of checklist.sections) {
                if (section.skipped) {
                    section.skipped = false;
                    fileCount += 1;
                    changed = true;
                }
                for (const entry of section.entries) {
                    if (entry.skipped) {
                        entry.skipped = false;
                        itemCount += 1;
                        changed = true;
                    }
                }
            }

            if (changed) {
                env.writeFile(checklistPath, renderChecklist(basename(rootDir), packagePath, checklist));
            }
        }
    }

    if (itemCount + fileCount + packageCount + directoryCount === 0) {
        env.log("Nothing is skipped.");
    } else {
        env.log(`Reset ${itemCount} items, ${fileCount} files, ${packageCount} packages and ${directoryCount} directories.`);
    }
    return 0;
}

export function runBootstrap(env: IEnvironment, args: string[]): number {
    const start = args[0] ?? env.cwd();
    const rootDir = findRepoRoot(start, env.exists);
    const reviewDir = reviewDirOf(rootDir);
    env.makeDirectory(reviewDir);

    const configPath = configPathOf(rootDir);
    if (!env.exists(configPath)) {
        env.writeFile(configPath, `${JSON.stringify({ ignore: [] }, null, 4)}\n`);
        env.log(`Wrote ${configPath}`);
    }

    const claudePath = join(rootDir, "CLAUDE.md");
    let claudeText = env.exists(claudePath) ? env.readFile(claudePath) : "";
    if (!claudeText.includes("If a reviewed item is changed in the code")) {
        if (claudeText !== "" && !claudeText.endsWith("\n")) {
            claudeText += "\n";
        }
        claudeText += `
## Review checklists

- If a reviewed item is changed in the code, reset its entry in \`docs/review/\` to its starting state: remove the \`Reviewed\`, \`Revised\`, \`Approved\`, \`Actioned\` and \`Skipped\` ticks and the findings, keeping the entry and its ID.
- Run \`/review:update\` to create or refresh the checklists, and \`/review:next\` to review the next item.
`;
        env.writeFile(claudePath, claudeText);
        env.log(`Added the review rule to ${claudePath}`);
    }

    env.log(`Review system ready in ${rootDir}`);
    const result = env.spawn(["bun", join(env.scriptDirectory(), "update-checklist.ts")]);
    writeProcessOutput(result, env);
    return result.exitCode ?? 1;
}

function mergePackage(
    repoName: string,
    sourcePackage: ISourcePackage,
    existingText: string,
    env: IEnvironment,
): {
    packageSummary: string;
    packageActions: string[];
    packageActioned: string[];
    packageNeedsDetail: string[];
    packageSkipped: boolean;
    skippedDirectories: string[];
    sections: IChecklistSection[];
    functionCount: number;
    globalCount: number;
    addedCount: number;
    removedCount: number;
} {
    const existingChecklist = parseChecklist(existingText);
    const existingByFile = new Map<string, IChecklistSection>();
    for (const section of existingChecklist.sections) {
        existingByFile.set(section.filePath, section);
    }

    const sections: IChecklistSection[] = [];
    let functionCount = 0;
    let globalCount = 0;
    let addedCount = 0;
    let removedCount = 0;

    for (const file of sourcePackage.files) {
        const existingSection = existingByFile.get(file.path);
        const existingEntries = new Map<string, IChecklistEntry>();
        for (const entry of existingSection?.entries ?? []) {
            existingEntries.set(entry.name, entry);
        }
        const entries: IChecklistEntry[] = [];

        for (const item of file.items) {
            if (item.kind === "function") {
                functionCount += 1;
            } else {
                globalCount += 1;
            }
            const label = itemLabel(item);
            const existingEntry = existingEntries.get(label);
            if (existingEntry !== undefined) {
                existingEntries.delete(label);
                if (existingEntry.code === "") {
                    existingEntry.code = entryCode(repoName, file.path, label);
                }
                entries.push(existingEntry);
                continue;
            }
            addedCount += 1;
            entries.push(newEntry(repoName, file.path, item));
        }

        removedCount += existingEntries.size;
        sections.push({
            filePath: file.path,
            summary: existingSection?.summary ?? "",
            actions: existingSection?.actions ?? [],
            actioned: existingSection?.actioned ?? [],
            needsDetail: existingSection?.needsDetail ?? [],
            skipped: existingSection?.skipped ?? false,
            entries,
        });
    }

    for (const [filePath, leftoverSection] of existingByFile) {
        if (!sourcePackage.files.some((file) => file.path === filePath)) {
            removedCount += leftoverSection.entries.length;
        }
    }

    return {
        packageSummary: existingChecklist.packageSummary,
        packageActions: existingChecklist.packageActions,
        packageActioned: existingChecklist.packageActioned,
        packageNeedsDetail: existingChecklist.packageNeedsDetail,
        packageSkipped: existingChecklist.packageSkipped,
        skippedDirectories: existingChecklist.skippedDirectories,
        sections,
        functionCount,
        globalCount,
        addedCount,
        removedCount,
    };
}

function newEntry(repoName: string, filePath: string, item: ISourceItem): IChecklistEntry {
    return {
        name: itemLabel(item),
        code: entryCode(repoName, filePath, itemLabel(item)),
        reviewed: false,
        revised: false,
        approved: false,
        actioned: false,
        skipped: false,
        summaryLines: [],
    };
}

function findCollidingNames(packages: ISourcePackage[]): Set<string> {
    const seen = new Set<string>();
    const colliding = new Set<string>();
    for (const sourcePackage of packages) {
        if (seen.has(sourcePackage.name)) {
            colliding.add(sourcePackage.name);
        }
        seen.add(sourcePackage.name);
    }
    return colliding;
}

function checklistFileName(sourcePackage: ISourcePackage, collidingNames: Set<string>): string {
    if (collidingNames.has(sourcePackage.name)) {
        return `${sourcePackage.path.split("/").join("-")}.md`;
    }
    return `${sourcePackage.name}.md`;
}

function deleteStaleChecklists(reviewDir: string, writtenFileNames: Set<string>, env: IEnvironment): number {
    let deletedCount = 0;
    for (const entry of env.readDirectory(reviewDir)) {
        if (!entry.isFile || !entry.name.endsWith(".md")) {
            continue;
        }
        const checklistPath = join(reviewDir, entry.name);
        if (writtenFileNames.has(checklistPath)) {
            continue;
        }
        const text = env.readFile(checklistPath);
        if (!text.includes("Each function and global declaration has tick boxes")) {
            continue;
        }
        env.removeFile(checklistPath);
        deletedCount += 1;
    }
    return deletedCount;
}

function collectUncheckedEntries(
    rootDir: string,
    reviewDir: string,
    env: IEnvironment,
): { unchecked: IUncheckedEntry[]; checklistCount: number; completed: number; total: number } {
    const unchecked: IUncheckedEntry[] = [];
    let checklistCount = 0;
    let completed = 0;
    let total = 0;

    if (!env.exists(reviewDir)) {
        return { unchecked, checklistCount, completed, total };
    }

    for (const checklistName of env.readDirectory(reviewDir).filter((entry) => entry.isFile && entry.name.endsWith(".md")).map((entry) => entry.name).sort()) {
        checklistCount += 1;
        const checklistPath = `docs/review/${checklistName}`;
        const text = env.readFile(join(rootDir, checklistPath));
        const checklist = parseChecklist(text);
        const packagePath = parseChecklistPackagePath(text) ?? "";
        for (const section of checklist.sections) {
            if (
                checklist.packageSkipped ||
                section.skipped ||
                isInSkippedDirectory(checklist.skippedDirectories, section.filePath)
            ) {
                continue;
            }
            for (const entry of section.entries) {
                if (entry.skipped) {
                    continue;
                }
                total += 1;
                if (entry.reviewed || entry.approved) {
                    completed += 1;
                    continue;
                }
                if (hasPendingAction(entry)) {
                    continue;
                }
                unchecked.push({
                    checklistPath,
                    packagePath,
                    packageSummary: checklist.packageSummary,
                    filePath: section.filePath,
                    fileSummary: section.summary,
                    entry,
                });
            }
        }
    }

    return { unchecked, checklistCount, completed, total };
}

function loadEntries(rootDir: string, reviewDir: string, env: IEnvironment): IFoundEntry[] {
    const all: IFoundEntry[] = [];
    if (!env.exists(reviewDir)) {
        return all;
    }
    for (const checklistName of env.readDirectory(reviewDir).filter((entry) => entry.isFile && entry.name.endsWith(".md")).map((entry) => entry.name).sort()) {
        const checklistPath = `docs/review/${checklistName}`;
        const text = env.readFile(join(rootDir, checklistPath));
        const checklist = parseChecklist(text);
        const packagePath = parseChecklistPackagePath(text) ?? "";
        for (const section of checklist.sections) {
            for (const entry of section.entries) {
                all.push({
                    checklistPath,
                    packagePath,
                    packageSummary: checklist.packageSummary,
                    packageSkipped: checklist.packageSkipped,
                    skippedDirectories: checklist.skippedDirectories,
                    section,
                    entry,
                });
            }
        }
    }
    return all;
}

function findRequestedEntry(entries: IFoundEntry[], wantedId: string): IFoundEntry | null {
    if (wantedId !== "") {
        const upperCaseId = wantedId.toUpperCase();
        return entries.find((candidate) => candidate.entry.code.toUpperCase() === upperCaseId) ?? null;
    }
    const checked = entries.filter((entry) => {
        const hidden =
            entry.entry.skipped ||
            entry.section.skipped ||
            entry.packageSkipped ||
            isInSkippedDirectory(entry.skippedDirectories, entry.section.filePath);
        return !hidden && (entry.entry.reviewed || entry.entry.approved);
    });
    if (checked.length === 0) {
        return null;
    }
    return checked[checked.length - 1];
}

function parseStoredFindings(lines: string[]): IStoredFindings | null {
    let responsibility: { passed: boolean; text: string } | null = null;
    let purpose: string | null = null;
    const points = new Map<string, IReviewPoint>();

    for (const line of lines) {
        const purposeMatch = /^\s*-\s*Purpose:\s*(.*)$/.exec(line);
        if (purposeMatch !== null) {
            purpose = purposeMatch[1].trim();
            continue;
        }
        const markedMatch =
            /^\s*-\s*([✓✗])\s*(Single responsibility|Comments|Naming|Assertions|Tests|Coding rules|Memory|Size):\s*(.*)$/.exec(
                line,
            );
        if (markedMatch === null) {
            continue;
        }
        const passed = markedMatch[1] === "✓";
        const label = markedMatch[2];
        const text = markedMatch[3].trim();
        if (label === "Single responsibility") {
            responsibility = { passed, text };
        } else {
            points.set(label, { name: label, passed, finding: text });
        }
    }

    if (responsibility === null || purpose === null) {
        return null;
    }
    const orderedPoints: IReviewPoint[] = [];
    for (const name of pointNames) {
        const point = points.get(name);
        if (point === undefined) {
            return null;
        }
        orderedPoints.push(point);
    }
    return { responsibility, purpose, points: orderedPoints };
}

function printStoredEntry(found: IFoundEntry, item: ISourceItem | null, env: IEnvironment): void {
    env.log(`ID: ${found.entry.code}`);
    env.log(`Declaration: ${found.entry.name}`);
    if (item !== null) {
        env.log(`Kind: ${item.kind}`);
    }
    env.log(`Package: ${found.packagePath}`);
    if (item !== null) {
        env.log(`File: ${found.section.filePath}:${item.startLine}-${item.endLine}`);
    } else {
        env.log(`File: ${found.section.filePath}`);
        env.log("Source: not found, so the checklist may be stale. Run the update command.");
    }
    env.log(`Checklist: ${found.checklistPath}`);
    env.log(
        `Ticks: Reviewed ${yesNo(found.entry.reviewed)}, Revised ${yesNo(found.entry.revised)}, Approved ${yesNo(found.entry.approved)}, Actioned ${yesNo(found.entry.actioned)}, Skipped ${yesNo(found.entry.skipped)}`,
    );
    if (found.packageSummary !== "") {
        env.log(`Package summary: ${found.packageSummary}`);
    }
    if (found.section.summary !== "") {
        env.log(`File summary: ${found.section.summary}`);
    }
    if (found.entry.summaryLines.length === 0) {
        env.log("Findings: none yet.");
        return;
    }
    env.log("Findings:");
    for (const line of found.entry.summaryLines) {
        env.log(`  ${line.trim()}`);
    }
}

function bareName(label: string, kind: string): string {
    const suffix = ` (${kind})`;
    if (label.endsWith(suffix)) {
        return label.slice(0, label.length - suffix.length);
    }
    return label;
}

function findSourceItem(
    rootDir: string,
    packagePath: string,
    filePath: string,
    entryName: string,
    config: IReviewConfig,
    env: IEnvironment,
): ISourceItem | null {
    const packages = findSourcePackages(rootDir, [rootDir], config.ignore ?? [], env);
    const sourcePackage = packages.find((candidate) => candidate.path === packagePath);
    if (sourcePackage === undefined) {
        return null;
    }
    const sourceFile = sourcePackage.files.find((candidate) => candidate.path === filePath);
    if (sourceFile === undefined) {
        return null;
    }
    return sourceFile.items.find((candidate) => itemLabel(candidate) === entryName) ?? null;
}

function findUsages(rootDir: string, item: ISourceItem, config: IReviewConfig, env: IEnvironment): number {
    const name = item.name.split(".").pop() ?? item.name;
    const escapedName = escapeForRegExp(name);
    const pattern = new RegExp(`\\b${escapedName}\\b`, "g");
    const declarationPattern = new RegExp(
        `\\b(?:const|let|var|fn|function|class|interface|type|enum|namespace|struct|union)\\s+${escapedName}\\b`,
    );
    let count = 0;
    for (const file of listSourceFiles(rootDir, config.ignore ?? [], true, env)) {
        for (const line of env.readFile(file).split("\n")) {
            const matches = line.match(pattern);
            if (matches === null) {
                continue;
            }
            if (line.match(declarationPattern) === null) {
                count += matches.length;
            } else {
                count += matches.length - 1;
            }
        }
    }
    return count;
}

function usageLine(count: number): string {
    if (count === 0) {
        return "Used 0 times.";
    }
    return `Used ${count} ${count === 1 ? "time" : "times"}.`;
}

function escapeForRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countNeedsDetail(rootDir: string, reviewDir: string, env: IEnvironment): number {
    let count = 0;
    if (!env.exists(reviewDir)) {
        return count;
    }
    for (const checklistName of env.readDirectory(reviewDir).filter((entry) => entry.isFile && entry.name.endsWith(".md")).map((entry) => entry.name)) {
        const text = env.readFile(join(rootDir, "docs/review", checklistName));
        const checklist = parseChecklist(text);
        count += checklist.packageNeedsDetail.length;
        for (const section of checklist.sections) {
            count += section.needsDetail.length;
            for (const entry of section.entries) {
                for (const line of entry.summaryLines) {
                    if (/^\s*-\s*Action needs more detail:\s*\S/.test(line)) {
                        count += 1;
                    }
                }
            }
        }
    }
    return count;
}

function addBlock(blocks: ITargetBlock[], heading: string, checklistPath: string, actions: string[]): void {
    if (actions.length === 0) {
        return;
    }
    blocks.push({ heading, checklistPath, actions });
}

function entryLine(entry: IChecklistEntry): string {
    if (entry.code === "") {
        return `- \`${entry.name}\``;
    }
    return `- \`${entry.name}\` [${entry.code}]`;
}

function summaryOrPlaceholder(summary: string): string {
    if (summary === "") {
        return "not written yet";
    }
    return summary;
}

function isInSkippedDirectory(skippedDirectories: string[], filePath: string): boolean {
    return skippedDirectories.some((directory) => filePath.startsWith(`${directory.replace(/\/+$/, "")}/`));
}

function hasPendingAction(entry: IChecklistEntry): boolean {
    if (entry.actioned) {
        return false;
    }
    return entry.summaryLines.some((line) => /^\s*-\s*Action:\s*\S/.test(line));
}

function writeProcessOutput(result: IProcessResult, env: IEnvironment): void {
    for (const line of result.stdout.split("\n")) {
        if (line !== "") {
            env.log(line);
        }
    }
    for (const line of result.stderr.split("\n")) {
        if (line !== "") {
            env.error(line);
        }
    }
}

function yesNo(value: boolean): string {
    if (value) {
        return "yes";
    }
    return "no";
}
