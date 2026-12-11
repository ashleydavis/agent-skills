//
// Tests the command-line parsing in arguments.ts. Each test passes an argument list to
// parseArguments and checks the options or the error it returns.
//

import { describe, expect, test } from "@jest/globals";

import { DEFAULT_CHROME_PATH, parseArguments } from "../arguments";

describe("parseArguments", () => {
    test("reads a shots file with the default Chrome path", () => {
        expect(parseArguments([
            "shots.json",
        ])).toEqual({
            ok: true,
            value: {
                shotsFile: "shots.json",
                plain: false,
                chromePath: DEFAULT_CHROME_PATH,
                help: false,
            },
        });
    });

    test("reads --plain and --chrome in any order", () => {
        expect(parseArguments([
            "--chrome",
            "/opt/chrome",
            "shots.json",
            "--plain",
        ])).toEqual({
            ok: true,
            value: {
                shotsFile: "shots.json",
                plain: true,
                chromePath: "/opt/chrome",
                help: false,
            },
        });
    });

    test("reads -h and --help without a shots file", () => {
        for (const flag of ["-h", "--help"]) {
            const result = parseArguments([
                flag,
            ]);
            expect(result.ok).toBe(true);
            if (result.ok) {
                expect(result.value.help).toBe(true);
            }
        }
    });

    test("rejects a missing shots file, two shots files, an unknown option and --chrome with no path", () => {
        const cases: [string[], string][] = [
            [[], "Give the path of a shots file."],
            [["a.json", "b.json"], "Give one shots file, not 2."],
            [["--colour", "a.json"], "Unknown option --colour."],
            [["a.json", "--chrome"], "--chrome needs the path of a Chrome binary."],
        ];
        for (const [argv, reason] of cases) {
            expect(parseArguments(argv)).toEqual({
                ok: false,
                error: {
                    name: "InvalidArguments",
                    reason,
                },
            });
        }
    });
});
