// Everything the review scripts need from outside themselves: the file system,
// the Zig process, the TypeScript compiler and the terminal. Tests supply a fake
// environment, so no unit test touches a real file, process or compiler.
//
// This file is imported by the review scripts and their tests.

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { ITypeScript } from "./typescript-api.ts";

export interface IDirectoryEntry {
    name: string;
    isFile: boolean;
    isDirectory: boolean;
    isSymbolicLink: boolean;
}

export interface IProcessResult {
    exitCode: number | null;
    stdout: string;
    stderr: string;
}

export interface IEnvironment {
    cwd(): string;
    exists(path: string): boolean;
    readFile(path: string): string;
    writeFile(path: string, text: string): void;
    makeDirectory(path: string): void;
    removeFile(path: string): void;
    readDirectory(path: string): IDirectoryEntry[];
    spawn(command: string[]): IProcessResult;
    loadTypeScript(searchDirs: string[]): ITypeScript;
    log(line: string): void;
    error(line: string): void;
    argv(): string[];
    scriptDirectory(): string;
}

let cachedTypeScript: ITypeScript | null = null;

/** The real environment, used by the command line scripts. */
export function createRealEnvironment(): IEnvironment {
    return {
        cwd(): string {
            return process.cwd();
        },
        exists(path: string): boolean {
            return existsSync(path);
        },
        readFile(path: string): string {
            return readFileSync(path, "utf8");
        },
        writeFile(path: string, text: string): void {
            writeFileSync(path, text);
        },
        makeDirectory(path: string): void {
            mkdirSync(path, { recursive: true });
        },
        removeFile(path: string): void {
            unlinkSync(path);
        },
        readDirectory(path: string): IDirectoryEntry[] {
            return readdirSync(path, { withFileTypes: true }).map((entry) => {
                return {
                    name: entry.name,
                    isFile: entry.isFile(),
                    isDirectory: entry.isDirectory(),
                    isSymbolicLink: entry.isSymbolicLink(),
                };
            });
        },
        spawn(command: string[]): IProcessResult {
            const result = Bun.spawnSync(command);
            return {
                exitCode: result.exitCode,
                stdout: result.stdout.toString(),
                stderr: result.stderr.toString(),
            };
        },
        loadTypeScript(searchDirs: string[]): ITypeScript {
            return loadTypeScript(searchDirs);
        },
        log(line: string): void {
            console.log(line);
        },
        error(line: string): void {
            console.error(line);
        },
        argv(): string[] {
            return Bun.argv.slice(2);
        },
        scriptDirectory(): string {
            return import.meta.dir;
        },
    };
}

// TypeScript is taken from the repository's own install. A module with a
// different layout on the machine's search path is skipped, so a broken or
// unrelated TypeScript never replaces the compiler API.
function loadTypeScript(searchDirs: string[]): ITypeScript {
    if (cachedTypeScript !== null) {
        return cachedTypeScript;
    }

    for (const searchDir of searchDirs) {
        const requireFromDir = createRequire(resolve(searchDir, "index.js"));
        let modulePath: string;
        try {
            modulePath = requireFromDir.resolve("typescript");
        } catch {
            continue;
        }

        const candidate = requireFromDir(modulePath) as ITypeScript;
        if (
            typeof candidate.createSourceFile !== "function" ||
            candidate.ScriptTarget === undefined ||
            candidate.SyntaxKind === undefined
        ) {
            continue;
        }
        cachedTypeScript = candidate;
        return cachedTypeScript;
    }

    throw new Error(`TypeScript was not found under ${searchDirs.join(", ")}. Run bun install in this repository.`);
}
