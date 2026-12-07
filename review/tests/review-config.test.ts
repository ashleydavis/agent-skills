import { describe, expect, test } from "bun:test";
import { configPathOf, readReviewConfig, reviewDirOf } from "../review-config.ts";
import { addFile, createFakeEnvironment } from "./fakes.ts";

describe("review config", () => {
    test("uses docs/review under the repository", () => {
        expect(reviewDirOf("/repo")).toBe("/repo/docs/review");
        expect(configPathOf("/repo")).toBe("/repo/docs/review/config.json");
    });

    test("reads the ignore list", () => {
        const env = createFakeEnvironment();
        addFile(env, "/repo/docs/review/config.json", `{"ignore":["scripts"]}`);
        expect(readReviewConfig("/repo", env)).toEqual({ ignore: ["scripts"] });
    });

    test("errors when the repository is not bootstrapped", () => {
        const env = createFakeEnvironment();
        expect(() => readReviewConfig("/repo", env)).toThrow(
            "The review system is not set up in /repo. Run /review:bootstrap first.",
        );
    });
});
