//
// Tests the path handling in shot-paths.ts. Each test resolves a URL or an output path against a
// fixed shots file directory and checks the result.
//

import { describe, expect, test } from "@jest/globals";

import { outputDirPath, screenshotPath, shotUrl } from "../shot-paths";

describe("shotUrl", () => {
    test("uses a URL with a scheme as written", () => {
        expect(shotUrl("http://127.0.0.1:5173/login", "/work/docs")).toBe("http://127.0.0.1:5173/login");
        expect(shotUrl("file:///srv/app.html", "/work/docs")).toBe("file:///srv/app.html");
    });

    test("opens a relative path as a local file next to the shots file", () => {
        expect(shotUrl("example/app.html", "/work/docs")).toBe("file:///work/docs/example/app.html");
        expect(shotUrl("../app page.html", "/work/docs")).toBe("file:///work/app%20page.html");
    });
});

describe("outputDirPath", () => {
    test("resolves the output directory against the shots file directory", () => {
        expect(outputDirPath("screenshots", "/work/docs")).toBe("/work/docs/screenshots");
        expect(outputDirPath("/srv/out", "/work/docs")).toBe("/srv/out");
    });
});

describe("screenshotPath", () => {
    test("names the file after the shot, with .plain for a plain screenshot", () => {
        expect(screenshotPath("/out", "sign-in", false)).toBe("/out/sign-in.png");
        expect(screenshotPath("/out", "sign-in", true)).toBe("/out/sign-in.plain.png");
    });
});
