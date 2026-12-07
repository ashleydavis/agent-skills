import { describe, expect, test } from "bun:test";
import { createFakeEnvironment } from "./fakes.ts";

describe("fake environment", () => {
    test("reports a missing file and directory", () => {
        const env = createFakeEnvironment();
        expect(() => env.readFile("/missing")).toThrow("No fake file at /missing");
        expect(() => env.readDirectory("/missing")).toThrow("No fake directory at /missing");
    });

    test("reports a missing TypeScript and returns an empty spawn result", () => {
        const env = createFakeEnvironment();
        expect(() => env.loadTypeScript([])).toThrow("No fake TypeScript in this environment");
        expect(env.spawn(["true"])).toEqual({ exitCode: 0, stdout: "", stderr: "" });
    });

    test("returns the configured arguments", () => {
        const env = createFakeEnvironment({ args: ["a", "b"] });
        expect(env.argv()).toEqual(["a", "b"]);
    });
});
