import { describe, expect, test } from "bun:test";
import { basename, dirname } from "node:path";
import { findSourcePackages, listSourceFiles } from "../source-functions.ts";
import { ITypeScript, ITypeScriptNode } from "../typescript-api.ts";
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

function makeTree(env: IFakeEnvironment): void {
    env.directories.set("/", []);
    putDirectory(env, "/repo");
    putDirectory(env, "/repo/src");
    putDirectory(env, "/repo/test");
    putDirectory(env, "/repo/scripts");
    putDirectory(env, "/repo/node_modules");
    putDirectory(env, "/repo/.hidden");
    putFile(env, "/repo/src/a.zig", "pub fn a() void {}");
    putFile(env, "/repo/src/b.ts", "export function b(): void {}");
    putFile(env, "/repo/src/c.tsx", "export function C() { return null; }");
    putFile(env, "/repo/src/d.test.zig", "");
    putFile(env, "/repo/src/e.test.ts", "");
    putFile(env, "/repo/src/f.spec.ts", "");
    putFile(env, "/repo/src/g.d.ts", "");
    putFile(env, "/repo/src/h.gen.ts", "");
    putFile(env, "/repo/src/build.zig", "");
    putFile(env, "/repo/src/notes.md", "");
    putFile(env, "/repo/test/t.zig", "");
    putFile(env, "/repo/scripts/s.ts", "");
    putFile(env, "/repo/node_modules/n.zig", "");
    putFile(env, "/repo/.hidden/h.zig", "");
    putFile(env, "/repo/c.zig", "");
    addDirectoryEntry(env, "/repo", "/repo/link", true, false, true);
    addDirectoryEntry(env, "/repo", "/repo/odd", false, false);
}

function sourcePaths(env: IFakeEnvironment, ignore: string[], includeTests = false): string[] {
    return listSourceFiles("/repo", ignore, includeTests, env).map((path) => path.slice("/repo/".length));
}

describe("listSourceFiles", () => {
    test("skips tests, build output, hidden, script and dependency files", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, [])).toEqual(["c.zig", "src/a.zig", "src/b.ts", "src/c.tsx"]);
    });

    test("includes test files and test directories when asked", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, [], true)).toEqual([
            "c.zig",
            "src/a.zig",
            "src/b.ts",
            "src/build.zig",
            "src/c.tsx",
            "src/d.test.zig",
            "src/e.test.ts",
            "src/f.spec.ts",
            "src/h.gen.ts",
            "test/t.zig",
        ]);
    });

    test("ignores a bare name anywhere", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, ["a.zig"])).toEqual(["c.zig", "src/b.ts", "src/c.tsx"]);
        expect(sourcePaths(env, ["src"])).toEqual(["c.zig"]);
    });

    test("ignores a repository path and a path with the repository name", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, ["src/b.ts"])).toEqual(["c.zig", "src/a.zig", "src/c.tsx"]);
        expect(sourcePaths(env, ["repo/src/c.tsx"])).toEqual(["c.zig", "src/a.zig", "src/b.ts"]);
    });

    test("ignores a directory path and its contents", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, ["src/"])).toEqual(["c.zig"]);
    });

    test("ignores empty entries and keeps unknown entries", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, ["", "missing"])).toEqual(["c.zig", "src/a.zig", "src/b.ts", "src/c.tsx"]);
    });

    test("ignores a directory given with the repository name", () => {
        const env = createFakeEnvironment();
        makeTree(env);
        expect(sourcePaths(env, ["repo/src"])).toEqual(["c.zig"]);
    });
});

function zigEnvironment(texts: Record<string, string>, spawnResults: { exitCode: number | null; stdout: string; stderr: string }[]): IFakeEnvironment {
    const env = createFakeEnvironment();
    env.directories.set("/", []);
    putDirectory(env, "/repo");
    for (const text of Object.keys(texts)) {
        const path = `/repo/${text}`;
        const parts = path.split("/");
        for (let index = 2; index < parts.length - 1; index += 1) {
            putDirectory(env, parts.slice(0, index + 1).join("/"));
        }
        putFile(env, path, texts[text]);
    }
    env.spawnResults.push(...spawnResults);
    return env;
}

describe("findSourcePackages with Zig files", () => {
    test("reads the Zig scanner output into packages and files", () => {
        const env = zigEnvironment(
            { "src/a.zig": "", "tools/t.zig": "" },
            [
                {
                    exitCode: 0,
                    stdout: [
                        "F\t/repo/src/a.zig\t1\t2\tfunction\tpublic\ta",
                        "G\t/repo/src/a.zig\t5\t5\tstruct\tprivate\tThing",
                        "F\t/repo/tools/t.zig\t1\t1\tfunction\tprivate\trun",
                        "F\t/repo/tools/t.zig\t3\t3\tfunction\tprivate\trun",
                    ].join("\n"),
                    stderr: "",
                },
            ],
        );
        const packages = findSourcePackages("/repo", [], [], env);
        expect(packages.map((sourcePackage) => sourcePackage.path)).toEqual(["src", "tools"]);
        expect(packages[0].files[0].items).toEqual([
            { name: "a", kind: "function", startLine: 1, endLine: 2, public: true },
            { name: "Thing", kind: "struct", startLine: 5, endLine: 5, public: false },
        ]);
        expect(packages[1].files[0].items).toEqual([
            { name: "run", kind: "function", startLine: 1, endLine: 1, public: false },
            { name: "run (2)", kind: "function", startLine: 3, endLine: 3, public: false },
        ]);
    });

    test("uses mise when the repository has a mise.toml", () => {
        const env = zigEnvironment(
            { "a.zig": "", "mise.toml": "" },
            [{ exitCode: 0, stdout: "F\t/repo/a.zig\t1\t1\tfunction\tprivate\ta", stderr: "" }],
        );
        findSourcePackages("/repo", [], [], env);
        expect(env.spawns[0].slice(0, 6)).toEqual(["mise", "exec", "-C", "/repo", "--", "zig"]);
    });

    test("uses zig directly without a mise.toml", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 0, stdout: "F\t/repo/a.zig\t1\t1\tfunction\tprivate\ta", stderr: "" }],
        );
        findSourcePackages("/repo", [], [], env);
        expect(env.spawns[0][0]).toBe("zig");
    });

    test("reports a scanner failure", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 2, stdout: "", stderr: "boom" }],
        );
        expect(() => findSourcePackages("/repo", [], [], env)).toThrow(
            "The Zig function scanner failed with exit code 2: boom",
        );
    });

    test("reports a file the scanner could not read", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 0, stdout: "E\t/repo/a.zig\t2", stderr: "" }],
        );
        expect(() => findSourcePackages("/repo", [], [], env)).toThrow(
            "The Zig scanner could not read /repo/a.zig: 2",
        );
    });

    test("reports a line it does not describe", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 0, stdout: "X\tbad", stderr: "" }],
        );
        expect(() => findSourcePackages("/repo", [], [], env)).toThrow(
            "The Zig scanner printed a line it does not describe: X\tbad",
        );
    });

    test("reports a kind it does not describe", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 0, stdout: "F\t/repo/a.zig\t1\t1\twidget\tprivate\tx", stderr: "" }],
        );
        expect(() => findSourcePackages("/repo", [], [], env)).toThrow(
            "The Zig scanner printed a kind it does not describe: widget",
        );
    });

    test("reports a file it was not given", () => {
        const env = zigEnvironment(
            { "a.zig": "" },
            [{ exitCode: 0, stdout: "F\t/repo/other.zig\t1\t1\tfunction\tprivate\tx", stderr: "" }],
        );
        expect(() => findSourcePackages("/repo", [], [], env)).toThrow(
            "The Zig scanner reported a file it was not given: /repo/other.zig",
        );
    });

    test("falls back to the top directory without a manifest", () => {
        const env = zigEnvironment(
            { "tools/t.zig": "", "single.zig": "" },
            [
                {
                    exitCode: 0,
                    stdout: [
                        "F\t/repo/tools/t.zig\t1\t1\tfunction\tprivate\trun",
                        "F\t/repo/single.zig\t1\t1\tfunction\tprivate\tsingle",
                    ].join("\n"),
                    stderr: "",
                },
            ],
        );
        const packages = findSourcePackages("/repo", [], [], env);
        expect(packages.map((sourcePackage) => sourcePackage.path)).toEqual(["root", "tools"]);
    });

    test("uses the nearest package manifest", () => {
        const env = zigEnvironment(
            { "packages/a/package.json": "{}", "packages/a/src/x.zig": "", "src/y.zig": "" },
            [
                {
                    exitCode: 0,
                    stdout: [
                        "F\t/repo/packages/a/src/x.zig\t1\t1\tfunction\tprivate\tx",
                        "F\t/repo/src/y.zig\t1\t1\tfunction\tprivate\ty",
                    ].join("\n"),
                    stderr: "",
                },
            ],
        );
        const packages = findSourcePackages("/repo", [], [], env);
        expect(packages.map((sourcePackage) => sourcePackage.path)).toEqual(["packages/a", "src"]);
    });

    test("uses the repository root package when the root has a manifest", () => {
        const env = zigEnvironment(
            { "build.zig.zon": "{}", "src/y.zig": "" },
            [{ exitCode: 0, stdout: "F\t/repo/src/y.zig\t1\t1\tfunction\tprivate\ty", stderr: "" }],
        );
        const packages = findSourcePackages("/repo", [], [], env);
        expect(packages.map((sourcePackage) => sourcePackage.path)).toEqual(["root"]);
    });
});

const kinds = {
    Identifier: 1,
    FunctionDeclaration: 2,
    ClassDeclaration: 3,
    ClassExpression: 4,
    InterfaceDeclaration: 5,
    TypeAliasDeclaration: 6,
    EnumDeclaration: 7,
    ModuleDeclaration: 8,
    VariableDeclaration: 9,
    MethodDeclaration: 10,
    Constructor: 11,
    GetAccessor: 12,
    SetAccessor: 13,
    PropertyDeclaration: 14,
    PropertyAssignment: 15,
    ArrowFunction: 16,
    FunctionExpression: 17,
    TypeReference: 18,
    PropertyAccessExpression: 19,
    StringLiteral: 20,
    PrimitiveType: 21,
};

interface IFakeAst {
    typescript: ITypeScript;
    sourceFile: ITypeScriptNode;
    node: (kind: number, line: number, props?: Partial<ITypeScriptNode>) => ITypeScriptNode;
    link: (parent: ITypeScriptNode, ...children: ITypeScriptNode[]) => void;
}

function fakeAst(text: string): IFakeAst {
    const links = new Map<ITypeScriptNode, ITypeScriptNode[]>();
    const lineStarts: number[] = [0];
    for (let index = 0; index < text.length; index += 1) {
        if (text[index] === "\n") {
            lineStarts.push(index + 1);
        }
    }
    const sourceFile: ITypeScriptNode & { getLineAndCharacterOfPosition(position: number): { line: number } } = {
        kind: 0,
        getStart: () => 0,
        getEnd: () => text.length,
        getLineAndCharacterOfPosition: (position: number) => {
            let lineIndex = 0;
            for (let index = 0; index < lineStarts.length; index += 1) {
                if (lineStarts[index] <= position) {
                    lineIndex = index;
                }
            }
            return { line: lineIndex };
        },
    };
    const node = (kind: number, line: number, props: Partial<ITypeScriptNode> = {}): ITypeScriptNode => {
        const start = lineStarts[line] ?? 0;
        return { kind, getStart: () => start, getEnd: () => start + 1, ...props };
    };
    const link = (parent: ITypeScriptNode, ...children: ITypeScriptNode[]): void => {
        links.set(parent, children);
    };
    const typescript: ITypeScript = {
        ScriptTarget: { Latest: 99 },
        SyntaxKind: kinds,
        createSourceFile: () => sourceFile,
        forEachChild: (parent, visit) => {
            for (const child of links.get(parent) ?? []) {
                visit(child);
            }
        },
    };
    return { typescript, sourceFile, node, link };
}

function typescriptFixture(): { ast: IFakeAst; text: string } {
    const text = [
        "// header", // 0
        "export function top(): void {", // 1
        "  function inner(): void {}", // 2
        "  const helper = (): void => {};", // 3
        "}", // 4
        "export const arrow = (): void => {};", // 5
        "const local = 1;", // 6
        "const alias = other;", // 7
        "export const alias2 = other2;", // 8
        "export const anon = () => 1;", // 9
        "export class Counter {", // 10
        "  field = () => {};", // 11
        "  constructor() {}", // 12
        "  get value(): number { return 1; }", // 13
        "  set value(v: number) {}", // 14
        "  method(): void {}", // 15
        "  [computed](): void {}", // 16
        "}", // 17
        "export interface IThing { doSomething(): void; }", // 18
        "export type T1 = string;", // 19
        "export type T2 = Other;", // 20
        "export enum E { A }", // 21
        "export namespace NS { function nsFn(): void {} }", // 22
        'declare module "aug" { }', // 23
        "declare global { }", // 24
        "export default class { }", // 25
        "function overloaded(): void;", // 26
        "function overloaded(): void {}", // 27
        "export abstract class Base {", // 28
        "  abstract run(): void;", // 29
        "}", // 30
        "const first = { handler: () => {} };", // 31
        "const second = { handler: () => {} };", // 32
        "const C = class { method(): void {} };", // 33
        "export let pending: number;", // 34
    ].join("\n");
    const ast = fakeAst(text);
    const { node, link } = ast;
    const identifier = (textValue: string, line: number): ITypeScriptNode => node(kinds.Identifier, line, { text: textValue });
    const block = (line: number): ITypeScriptNode => node(0, line);

    const inner = node(kinds.FunctionDeclaration, 2, { name: identifier("inner", 2), body: block(2) });
    const helperArrow = node(kinds.ArrowFunction, 3, { body: block(3) });
    const helper = node(kinds.VariableDeclaration, 3, { name: identifier("helper", 3), initializer: helperArrow });
    const top = node(kinds.FunctionDeclaration, 1, { name: identifier("top", 1), body: block(1) });
    link(top, inner, helper);

    const arrow = node(kinds.ArrowFunction, 5, { body: block(5) });
    const arrowDecl = node(kinds.VariableDeclaration, 5, { name: identifier("arrow", 5), initializer: arrow });
    const local = node(kinds.VariableDeclaration, 6, { name: identifier("local", 6), initializer: node(kinds.PrimitiveType, 6) });
    const alias = node(kinds.VariableDeclaration, 7, { name: identifier("alias", 7), initializer: identifier("other", 7) });
    const alias2 = node(kinds.VariableDeclaration, 8, { name: identifier("alias2", 8), initializer: identifier("other2", 8) });
    const anonArrow = node(kinds.ArrowFunction, 9, { body: block(9) });
    const anon = node(kinds.VariableDeclaration, 9, { name: identifier("anon", 9), initializer: anonArrow });

    const fieldArrow = node(kinds.ArrowFunction, 11, { body: block(11) });
    const field = node(kinds.PropertyDeclaration, 11, { name: identifier("field", 11), initializer: fieldArrow });
    const constructor = node(kinds.Constructor, 12, { body: block(12) });
    const getter = node(kinds.GetAccessor, 13, { name: identifier("value", 13), body: block(13) });
    const setter = node(kinds.SetAccessor, 14, { name: identifier("value", 14), body: block(14) });
    const method = node(kinds.MethodDeclaration, 15, { name: identifier("method", 15), body: block(15) });
    const computed = node(kinds.MethodDeclaration, 16, { body: block(16) });
    const counter = node(kinds.ClassDeclaration, 10, { name: identifier("Counter", 10) });
    link(counter, field, constructor, getter, setter, method, computed);

    const interfaceNode = node(kinds.InterfaceDeclaration, 18, { name: identifier("IThing", 18) });
    const type1 = node(kinds.TypeAliasDeclaration, 19, { name: identifier("T1", 19), type: node(kinds.PrimitiveType, 19) });
    const type2 = node(kinds.TypeAliasDeclaration, 20, { name: identifier("T2", 20), type: node(kinds.TypeReference, 20) });
    const enumNode = node(kinds.EnumDeclaration, 21, { name: identifier("E", 21) });
    const nsFn = node(kinds.FunctionDeclaration, 22, { name: identifier("nsFn", 22), body: block(22) });
    const namespace = node(kinds.ModuleDeclaration, 22, { name: identifier("NS", 22), body: block(22) });
    link(namespace, nsFn);
    const augmentation = node(kinds.ModuleDeclaration, 23, {
        name: node(kinds.StringLiteral, 23, { text: "aug" }),
        body: block(23),
    });
    const globalAugmentation = node(kinds.ModuleDeclaration, 24, { name: identifier("global", 24), body: block(24) });
    const anonymousClass = node(kinds.ClassDeclaration, 25);
    const overloadSignature = node(kinds.FunctionDeclaration, 26, { name: identifier("overloaded", 26) });
    const overloadBody = node(kinds.FunctionDeclaration, 27, { name: identifier("overloaded", 27), body: block(27) });
    const abstractMethod = node(kinds.MethodDeclaration, 29, { name: identifier("run", 29) });
    const base = node(kinds.ClassDeclaration, 28, { name: identifier("Base", 28), body: block(28) });
    link(base, abstractMethod);

    const handlerOne = node(kinds.PropertyAssignment, 31, {
        name: identifier("handler", 31),
        initializer: node(kinds.ArrowFunction, 31, { body: block(31) }),
    });
    const handlerTwo = node(kinds.PropertyAssignment, 32, {
        name: identifier("handler", 32),
        initializer: node(kinds.ArrowFunction, 32, { body: block(32) }),
    });
    const classMethod = node(kinds.MethodDeclaration, 33, { name: identifier("method", 33), body: block(33) });
    const classExpression = node(kinds.ClassExpression, 33);
    link(classExpression, classMethod);
    const classVariable = node(kinds.VariableDeclaration, 33, {
        name: identifier("C", 33),
        initializer: classExpression,
    });
    link(classVariable, classExpression);
    const pendingVariable = node(kinds.VariableDeclaration, 34, { name: identifier("pending", 34) });

    link(
        ast.sourceFile,
        top,
        arrowDecl,
        local,
        alias,
        alias2,
        anon,
        counter,
        interfaceNode,
        type1,
        type2,
        enumNode,
        namespace,
        augmentation,
        globalAugmentation,
        anonymousClass,
        overloadSignature,
        overloadBody,
        base,
        handlerOne,
        handlerTwo,
        classVariable,
        pendingVariable,
    );
    return { ast, text };
}

describe("findSourcePackages with TypeScript files", () => {
    test("finds every named declaration and skips the rest", () => {
        const { ast, text } = typescriptFixture();
        const env = createFakeEnvironment({ typescript: ast.typescript });
        env.directories.set("/", []);
        putDirectory(env, "/repo");
        putDirectory(env, "/repo/src");
        putFile(env, "/repo/src/x.ts", text);

        const packages = findSourcePackages("/repo", [], [], env);
        expect(packages).toHaveLength(1);
        expect(packages[0].files[0].items.map((item) => item.name)).toEqual([
            "top",
            "top.inner",
            "top.helper",
            "arrow",
            "local",
            "anon",
            "Counter",
            "Counter.field",
            "Counter.constructor",
            "Counter.value.get",
            "Counter.value.set",
            "Counter.method",
            "IThing",
            "T1",
            "E",
            "NS",
            "NS.nsFn",
            "overloaded",
            "Base",
            "handler",
            "handler (2)",
            "C",
            "C.method",
            "pending",
        ]);
        const item = packages[0].files[0].items[0];
        expect(item).toEqual({ name: "top", kind: "function", startLine: 2, endLine: 2, public: true });
    });
});
