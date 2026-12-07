import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { findRepoRoot } from "../repo-root.ts";

describe("findRepoRoot", () => {
    test("finds the nearest git root", () => {
        const exists = (path: string): boolean => path === "/a/.git";
        expect(findRepoRoot("/a/b/c", exists)).toBe("/a");
    });

    test("returns the start when no git root exists", () => {
        expect(findRepoRoot("/a/b", () => false)).toBe("/a/b");
    });

    test("stops at the file system root", () => {
        expect(findRepoRoot("/", () => false)).toBe(resolve("/"));
    });
});
