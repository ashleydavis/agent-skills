// Finds the functions and global declarations in a repository's source, so the
// review checklists can list one entry per declaration. It reads Zig and
// TypeScript source files, skips tests and build output, groups files under the
// package that owns them and records each declaration's line range for the
// reviewer to read.
//
// This file is imported by update-checklist.ts and next-unchecked.ts.

import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { IEnvironment } from "./environment.ts";
import { ITypeScript, ITypeScriptNode, ITypeScriptSourceFile, ITypeScriptSyntaxKind } from "./typescript-api.ts";

/** The kind of declaration the checklist reviews. */
export type SourceItemKind =
    | "function"
    | "struct"
    | "union"
    | "enum"
    | "opaque"
    | "variable"
    | "constant"
    | "class"
    | "interface"
    | "type"
    | "namespace";

/** A function or global declaration found in a source file. */
export interface ISourceItem {
    name: string;
    kind: SourceItemKind;
    startLine: number;
    endLine: number;
    public: boolean;
}

/** A source file and the declarations it defines. The path is relative to the repository. */
export interface ISourceFile {
    path: string;
    language: "zig" | "typescript";
    items: ISourceItem[];
}

/** A package, app or library, with its source files. The path is relative to the repository. */
export interface ISourcePackage {
    name: string;
    path: string;
    files: ISourceFile[];
}

/** The name a checklist entry shows: a function's name, or a global's name and kind. */
export function itemLabel(item: ISourceItem): string {
    if (item.kind === "function") {
        return item.name;
    }
    return `${item.name} (${item.kind})`;
}

const sourceItemKinds = new Set<SourceItemKind>([
    "function",
    "struct",
    "union",
    "enum",
    "opaque",
    "variable",
    "constant",
    "class",
    "interface",
    "type",
    "namespace",
]);

// Directories that hold tests, scripts, dependencies, build output or copies of the source.
const excludedDirectoryNames = new Set([
    "node_modules",
    "zig-pkg",
    "zig-out",
    ".zig-cache",
    "zig-cache",
    "third-party",
    "tmp",
    "worktrees",
    "stories-screenshots",
    "stories-tmp",
    "ziptest-cache",
    ".gradle",
    "build",
    "dist",
    "coverage",
    "DerivedData",
    "Pods",
    ".build",
    "vendor",
    "scripts",
    "test",
    "tests",
    "__tests__",
]);

// Files that are tests, type declarations or generated code carry no functions to review.
const excludedFileSuffixes = [
    ".test.zig",
    ".test.ts",
    ".test.tsx",
    ".spec.ts",
    ".spec.tsx",
    ".d.ts",
    ".gen.ts",
    ".gen.tsx",
];

// The directory levels that hold packages, apps and libraries in each repository.
const packageMarkerNames = ["package.json", "build.zig.zon", "build.zig"];

/** Finds every package in a repository and the declarations in each of its source files. */
export function findSourcePackages(
    repoDir: string,
    typeScriptSearchDirs: string[] = [],
    ignore: string[] = [],
    env: IEnvironment,
): ISourcePackage[] {
    const packages = new Map<string, ISourcePackage>();
    const repoRoot = resolve(repoDir);
    const sourceFiles = listSourceFiles(repoRoot, ignore, false, env);
    const zigItems = extractZigItemsInBatch(
        sourceFiles.filter((absolutePath) => absolutePath.endsWith(".zig")),
        repoRoot,
        env,
    );

    for (const absolutePath of sourceFiles) {
        const filePath = relative(repoRoot, absolutePath).split(sep).join("/");
        const packageLocation = packageFor(repoRoot, absolutePath, env);
        const language = languageForFileName(basename(filePath));
        if (language === null) {
            continue;
        }

        let sourcePackage = packages.get(packageLocation.path);
        if (sourcePackage === undefined) {
            sourcePackage = {
                name: packageLocation.name,
                path: packageLocation.path,
                files: [],
            };
            packages.set(packageLocation.path, sourcePackage);
        }

        let items: ISourceItem[];
        if (language === "zig") {
            items = zigItems.get(absolutePath) ?? [];
        } else {
            const text = env.readFile(absolutePath);
            items = extractTypeScriptItems(
                absolutePath,
                text,
                env.loadTypeScript([repoRoot, ...typeScriptSearchDirs]),
            );
        }
        if (items.length === 0) {
            continue;
        }
        sourcePackage.files.push({
            path: filePath,
            language,
            items,
        });
    }

    return [...packages.values()].sort((left, right) => left.path.localeCompare(right.path));
}

// Walks the repository and returns every source file, sorted by path. A path in
// the ignore list is skipped: a bare name matches a file or directory of that
// name anywhere, and a path matches from the repository root or this repository.
// Test files and test directories are left out unless includeTests is set, which
// is what the usage count needs.
export function listSourceFiles(
    repoRoot: string,
    ignore: string[],
    includeTests = false,
    env: IEnvironment,
): string[] {
    const sourceFiles: string[] = [];
    const repoName = basename(repoRoot);

    const walk = (directory: string): void => {
        for (const entry of env.readDirectory(directory)) {
            if (entry.isSymbolicLink) {
                continue;
            }
            const absolutePath = join(directory, entry.name);
            const relativePath = relative(repoRoot, absolutePath).split(sep).join("/");
            if (isIgnored(ignore, repoName, relativePath, entry.name)) {
                continue;
            }
            if (entry.isDirectory) {
                const isTestDirectory = entry.name === "test" || entry.name === "tests" || entry.name === "__tests__";
                if (entry.name.startsWith(".") || (excludedDirectoryNames.has(entry.name) && !(includeTests && isTestDirectory))) {
                    continue;
                }
                walk(absolutePath);
                continue;
            }
            if (!entry.isFile) {
                continue;
            }
            if (includeTests) {
                if (isSourceFileName(entry.name)) {
                    sourceFiles.push(absolutePath);
                }
                continue;
            }
            if (languageForFileName(entry.name) !== null) {
                sourceFiles.push(absolutePath);
            }
        }
    };

    walk(repoRoot);
    return sourceFiles.sort();
}

function isIgnored(ignore: string[], repoName: string, relativePath: string, name: string): boolean {
    for (const ignoreEntry of ignore) {
        const normalized = ignoreEntry.replace(/\/+$/, "");
        if (normalized === "") {
            continue;
        }
        if (!normalized.includes("/")) {
            if (name === normalized) {
                return true;
            }
            continue;
        }
        if (relativePath === normalized || `${repoName}/${relativePath}` === normalized) {
            return true;
        }
    }
    return false;
}

// Whether a file holds source in either reviewed language, tests included.
function isSourceFileName(fileName: string): boolean {
    if (fileName.endsWith(".d.ts")) {
        return false;
    }
    return fileName.endsWith(".zig") || fileName.endsWith(".ts") || fileName.endsWith(".tsx");
}

function languageForFileName(fileName: string): "zig" | "typescript" | null {
    // The build file is the project's own build script, and test files hold
    // tests rather than the code the checklists review.
    if (fileName === "build.zig" || isTestFileName(fileName)) {
        return null;
    }
    if (fileName.endsWith(".zig")) {
        return "zig";
    }
    if (fileName.endsWith(".ts") || fileName.endsWith(".tsx")) {
        return "typescript";
    }
    return null;
}

function isTestFileName(fileName: string): boolean {
    if (excludedFileSuffixes.some((suffix) => fileName.endsWith(suffix))) {
        return true;
    }
    return /(^|[._-])tests?([._-]|$)/i.test(fileName);
}

// Assigns a file to the nearest directory above it with a package manifest or a
// Zig build file. A file with none of those belongs to its top directory, or to
// `root` when it sits at the repository root.
function packageFor(
    repoRoot: string,
    absolutePath: string,
    env: IEnvironment,
): { name: string; path: string } {
    let directory = dirname(absolutePath);
    while (directory.startsWith(repoRoot) && directory !== repoRoot) {
        if (packageMarkerNames.some((marker) => env.exists(join(directory, marker)))) {
            const packagePath = relative(repoRoot, directory).split(sep).join("/");
            return {
                name: basename(directory),
                path: packagePath,
            };
        }
        const parent = dirname(directory);
        if (parent === directory) {
            break;
        }
        directory = parent;
    }

    // A repository whose root has a manifest is one package, and a file with no
    // closer manifest belongs to it.
    if (packageMarkerNames.some((marker) => env.exists(join(repoRoot, marker)))) {
        return {
            name: "root",
            path: "root",
        };
    }

    const relativePath = relative(repoRoot, absolutePath).split(sep).join("/");
    const firstSegment = relativePath.split("/")[0];
    if (relativePath.includes("/") && firstSegment !== undefined) {
        return {
            name: firstSegment,
            path: firstSegment,
        };
    }
    return {
        name: "root",
        path: "root",
    };
}

// Zig files are scanned in batches by ~/agent-skills/review/zig-functions.zig, which
// reads them with the Zig parser in the standard library. One Zig process per
// batch keeps the compilation cached and the command line short.
const zigFilesPerRun = 200;

function extractZigItemsInBatch(
    absolutePaths: string[],
    repoDir: string,
    env: IEnvironment,
): Map<string, ISourceItem[]> {
    const itemsByPath = new Map<string, ISourceItem[]>();
    for (const absolutePath of absolutePaths) {
        itemsByPath.set(absolutePath, []);
    }

    for (let index = 0; index < absolutePaths.length; index += zigFilesPerRun) {
        const batch = absolutePaths.slice(index, index + zigFilesPerRun);
        const output = runZigFunctionScanner(batch, repoDir, env);

        for (const line of output.split("\n")) {
            if (line.length === 0) {
                continue;
            }
            const parts = line.split("\t");
            if (parts.length === 3 && parts[0] === "E") {
                throw new Error(`The Zig scanner could not read ${parts[1]}: ${parts[2]}`);
            }
            if (parts.length !== 7 || (parts[0] !== "F" && parts[0] !== "G")) {
                throw new Error(`The Zig scanner printed a line it does not describe: ${line}`);
            }
            const kind = parts[4] as SourceItemKind;
            if (!sourceItemKinds.has(kind)) {
                throw new Error(`The Zig scanner printed a kind it does not describe: ${kind}`);
            }
            const items = itemsByPath.get(parts[1]);
            if (items === undefined) {
                throw new Error(`The Zig scanner reported a file it was not given: ${parts[1]}`);
            }
            items.push({
                name: parts[6],
                kind,
                startLine: Number(parts[2]),
                endLine: Number(parts[3]),
                public: parts[5] === "public",
            });
        }
    }

    for (const items of itemsByPath.values()) {
        items.sort((left, right) => left.startLine - right.startLine);
        disambiguateZigNames(items);
    }
    return itemsByPath;
}

// Two declarations in one Zig file can share a name, such as a function in each
// of two nested types whose enclosing names repeat. Each repeat after the first
// is numbered in source order, so every checklist entry has its own name.
function disambiguateZigNames(items: ISourceItem[]): void {
    const used = new Set<string>();
    for (const item of items) {
        const originalName = item.name;
        let name = originalName;
        let attempt = 1;
        while (used.has(name)) {
            attempt += 1;
            name = `${originalName} (${attempt})`;
        }
        item.name = name;
        used.add(name);
    }
}

function runZigFunctionScanner(filePaths: string[], repoDir: string, env: IEnvironment): string {
    const helperPath = join(env.scriptDirectory(), "zig-functions.zig");
    const command = env.exists(join(repoDir, "mise.toml"))
        ? ["mise", "exec", "-C", repoDir, "--", "zig", "run", helperPath, "--", ...filePaths]
        : ["zig", "run", helperPath, "--", ...filePaths];

    const result = env.spawn(command);
    if (result.exitCode !== 0) {
        throw new Error(
            `The Zig function scanner failed with exit code ${result.exitCode}: ${result.stderr.trim()}`,
        );
    }
    return result.stdout;
}

// TypeScript declarations are read from the syntax tree. A function is a
// function declaration, a method, a constructor, an accessor, a class or object
// property that holds a function, or an arrow or function expression bound to a
// variable. A declaration at the top of the file is also listed as a global of
// its kind: a class, an interface, a type, an enum, a namespace or a variable.
// Each one is named after the names that enclose it. A function with no name,
// such as an anonymous callback, has nothing for the checklist to name, so it is
// skipped.
function extractTypeScriptItems(
    absolutePath: string,
    text: string,
    typeScript: ITypeScript,
): ISourceItem[] {
    const sourceFile = typeScript.createSourceFile(absolutePath, text, typeScript.ScriptTarget.Latest, true);
    const items: ISourceItem[] = [];
    const kind = typeScript.SyntaxKind;

    const lines = text.split("\n");

    const lineOf = (position: number): number => {
        return sourceFile.getLineAndCharacterOfPosition(position).line + 1;
    };

    // A declaration is public when it starts with `export`. A declaration
    // re-exported only through a barrel file is not detected here.
    const isExported = (node: ITypeScriptNode): boolean => {
        const line = lines[sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line] ?? "";
        return line.trimStart().startsWith("export ");
    };

    const record = (
        node: ITypeScriptNode,
        name: string,
        context: string[],
        itemKind: SourceItemKind,
        isPublic: boolean,
    ): void => {
        items.push({
            name: [...context, name].join("."),
            kind: itemKind,
            startLine: lineOf(node.getStart(sourceFile)),
            endLine: lineOf(node.getEnd()),
            public: isPublic,
        });
    };

    const visit = (node: ITypeScriptNode, context: string[]): void => {
        let childContext = context;

        if (node.kind === kind.FunctionDeclaration) {
            const name = nameOf(node.name);
            if (name !== null && node.body !== undefined) {
                record(node, name, context, "function", context.length === 0 && isExported(node));
                childContext = [...context, name];
            }
        } else if (node.kind === kind.ClassDeclaration || node.kind === kind.ClassExpression) {
            const name = nameOf(node.name);
            if (name !== null) {
                if (node.kind === kind.ClassDeclaration && context.length === 0) {
                    record(node, name, context, "class", isExported(node));
                }
                childContext = [...context, name];
            }
        } else if (node.kind === kind.InterfaceDeclaration) {
            const name = nameOf(node.name);
            if (name !== null && context.length === 0) {
                record(node, name, context, "interface", isExported(node));
            }
        } else if (node.kind === kind.TypeAliasDeclaration) {
            const name = nameOf(node.name);
            if (name !== null && context.length === 0 && !isTypeAliasToAnotherType(node.type, kind)) {
                record(node, name, context, "type", isExported(node));
            }
        } else if (node.kind === kind.EnumDeclaration) {
            const name = nameOf(node.name);
            if (name !== null && context.length === 0) {
                record(node, name, context, "enum", isExported(node));
            }
        } else if (node.kind === kind.ModuleDeclaration) {
            const name = nameOf(node.name);
            if (name !== null) {
                // A module augmentation or a global augmentation is a type
                // declaration, not code with a namespace to review.
                const isNamespace = node.name?.kind === kind.Identifier && node.body !== undefined && name !== "global";
                if (isNamespace && context.length === 0) {
                    record(node, name, context, "namespace", isExported(node));
                }
                childContext = [...context, name];
            }
        } else if (node.kind === kind.VariableDeclaration) {
            const name = nameOf(node.name);
            const initializer = node.initializer;
            if (name !== null) {
                childContext = [...context, name];
                const isPublic = context.length === 0 && isExported(node);
                if (initializer !== undefined && isFunctionExpression(initializer, kind)) {
                    record(initializer, name, context, "function", isPublic);
                } else if (context.length === 0) {
                    if (initializer !== undefined && initializer.kind === kind.ClassExpression) {
                        record(node, name, context, "class", isPublic);
                    } else if (!isAliasExpression(initializer, kind)) {
                        record(node, name, context, "variable", isPublic);
                    }
                }
            }
        } else if (node.kind === kind.MethodDeclaration) {
            const name = nameOf(node.name);
            if (name !== null && node.body !== undefined) {
                record(node, name, context, "function", context.length === 0 && isExported(node));
                childContext = [...context, name];
            }
        } else if (node.kind === kind.GetAccessor) {
            const name = nameOf(node.name);
            if (name !== null && node.body !== undefined) {
                record(node, `${name}.get`, context, "function", false);
                childContext = [...context, `${name}.get`];
            }
        } else if (node.kind === kind.SetAccessor) {
            const name = nameOf(node.name);
            if (name !== null && node.body !== undefined) {
                record(node, `${name}.set`, context, "function", false);
                childContext = [...context, `${name}.set`];
            }
        } else if (node.kind === kind.Constructor) {
            if (node.body !== undefined) {
                record(node, "constructor", context, "function", false);
                childContext = [...context, "constructor"];
            }
        } else if (node.kind === kind.PropertyDeclaration || node.kind === kind.PropertyAssignment) {
            const name = nameOf(node.name);
            const initializer = node.initializer;
            if (name !== null) {
                if (initializer !== undefined && isFunctionExpression(initializer, kind)) {
                    record(initializer, name, context, "function", false);
                }
                childContext = [...context, name];
            }
        }

        typeScript.forEachChild(node, (child) => visit(child, childContext));
    };

    visit(sourceFile, []);
    items.sort((left, right) => left.startLine - right.startLine);
    return disambiguateNames(items);
}

// Two declarations in one file can share a name, such as a function in each
// element of an array of objects. Each repeat after the first is numbered in
// source order, so every checklist entry has its own name.
function disambiguateNames(items: ISourceItem[]): ISourceItem[] {
    const usedLabels = new Set<string>();
    for (const item of items) {
        const originalName = item.name;
        let label = itemLabel(item);
        let attempt = 1;
        while (usedLabels.has(label)) {
            attempt += 1;
            item.name = `${originalName} (${attempt})`;
            label = itemLabel(item);
        }
        usedLabels.add(label);
    }
    return items;
}

function isFunctionExpression(node: ITypeScriptNode, kind: ITypeScriptSyntaxKind): boolean {
    return node.kind === kind.ArrowFunction || node.kind === kind.FunctionExpression;
}

// A value that is another declaration: `const alias = name` or `const alias = module.name`.
function isAliasExpression(node: ITypeScriptNode | undefined, kind: ITypeScriptSyntaxKind): boolean {
    if (node === undefined) {
        return false;
    }
    return node.kind === kind.Identifier || node.kind === kind.PropertyAccessExpression;
}

// A type that is another named type: `type Alias = OtherType`.
function isTypeAliasToAnotherType(node: ITypeScriptNode | undefined, kind: ITypeScriptSyntaxKind): boolean {
    return node !== undefined && node.kind === kind.TypeReference;
}

// Takes the name from an identifier, a string or a private identifier. A
// computed name has no fixed text, so it is skipped.
function nameOf(node: ITypeScriptNode | undefined): string | null {
    if (node === undefined || node.text === undefined) {
        return null;
    }
    return node.text;
}
