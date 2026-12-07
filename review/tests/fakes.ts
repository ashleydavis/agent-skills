// A fake environment for the unit tests: a virtual file system, recorded
// process spawns and captured output. No test touches a real file, process or
// compiler.

import { basename, dirname, resolve } from "node:path";
import { IDirectoryEntry, IEnvironment, IProcessResult } from "../environment.ts";
import { ITypeScript } from "../typescript-api.ts";

export interface IFakeEnvironment extends IEnvironment {
    files: Map<string, string>;
    directories: Map<string, IDirectoryEntry[]>;
    spawns: string[][];
    logs: string[];
    errors: string[];
    spawnResults: IProcessResult[];
    typescript: ITypeScript | null;
    args: string[];
}

export interface IFakeOptions {
    cwd?: string;
    args?: string[];
    typescript?: ITypeScript | null;
}

export function createFakeEnvironment(options: IFakeOptions = {}): IFakeEnvironment {
    const cwd = options.cwd ?? "/repo";
    const files = new Map<string, string>();
    const directories = new Map<string, IDirectoryEntry[]>();
    const spawns: string[][] = [];
    const logs: string[] = [];
    const errors: string[] = [];
    const spawnResults: IProcessResult[] = [];

    const fake: IFakeEnvironment = {
        files,
        directories,
        spawns,
        logs,
        errors,
        spawnResults,
        typescript: options.typescript ?? null,
        args: options.args ?? [],
        cwd(): string {
            return cwd;
        },
        exists(path: string): boolean {
            return files.has(path) || directories.has(path);
        },
        readFile(path: string): string {
            const text = files.get(path);
            if (text === undefined) {
                throw new Error(`No fake file at ${path}`);
            }
            return text;
        },
        writeFile(path: string, text: string): void {
            files.set(path, text);
            const entries = directories.get(dirname(path));
            if (entries !== undefined && !entries.some((entry) => entry.name === basename(path))) {
                entries.push({
                    name: basename(path),
                    isFile: true,
                    isDirectory: false,
                    isSymbolicLink: false,
                });
            }
        },
        makeDirectory(path: string): void {
            let current = resolve(path);
            while (true) {
                if (!directories.has(current)) {
                    directories.set(current, []);
                }
                const parent = dirname(current);
                if (parent === current) {
                    break;
                }
                current = parent;
            }
        },
        removeFile(path: string): void {
            files.delete(path);
            const entries = directories.get(dirname(path));
            if (entries !== undefined) {
                const index = entries.findIndex((entry) => entry.name === basename(path));
                if (index !== -1) {
                    entries.splice(index, 1);
                }
            }
        },
        readDirectory(path: string): IDirectoryEntry[] {
            const entries = directories.get(path);
            if (entries === undefined) {
                throw new Error(`No fake directory at ${path}`);
            }
            return entries;
        },
        spawn(command: string[]): IProcessResult {
            spawns.push(command);
            const result = spawnResults.shift();
            if (result === undefined) {
                return { exitCode: 0, stdout: "", stderr: "" };
            }
            return result;
        },
        loadTypeScript(): ITypeScript {
            if (fake.typescript === null) {
                throw new Error("No fake TypeScript in this environment");
            }
            return fake.typescript;
        },
        log(line: string): void {
            logs.push(line);
        },
        error(line: string): void {
            errors.push(line);
        },
        argv(): string[] {
            return fake.args;
        },
        scriptDirectory(): string {
            return "/scripts";
        },
    };

    return fake;
}

export function addFile(env: IFakeEnvironment, path: string, text = ""): void {
    env.files.set(path, text);
    addDirectoryEntry(env, dirname(path), path, true, false);
}

export function addDirectoryEntry(
    env: IFakeEnvironment,
    parent: string,
    path: string,
    isFile: boolean,
    isDirectory: boolean,
    isSymbolicLink = false,
): void {
    const entries = env.directories.get(parent);
    if (entries === undefined) {
        return;
    }
    entries.push({
        name: path.slice(parent.length + 1),
        isFile,
        isDirectory,
        isSymbolicLink,
    });
}
