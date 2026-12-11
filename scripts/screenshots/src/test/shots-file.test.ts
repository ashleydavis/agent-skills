//
// Tests the shots file checks in shots-file.ts. Each test passes a parsed JSON value to
// parseShotsFile or one of its field parsers and checks either the filled-in result or the path
// and reason of the first problem.
//

import { describe, expect, test } from "@jest/globals";

import { isRecord, joinPath, parseAction, parseAnnotation, parseBox, parseMock, parseShotsFile, parseSize } from "../shots-file";

//
// Builds a minimal valid shot, so each test changes only the field it is about.
//
function minimalShot(): Record<string, unknown> {
    return {
        name: "sign-in",
        url: "app.html",
        viewport: {
            width: 800,
            height: 600,
        },
    };
}

describe("parseShotsFile", () => {
    test("fills in empty lists and no crop for a minimal shot", () => {
        const result = parseShotsFile({
            outputDir: "screenshots",
            shots: [
                minimalShot(),
            ],
        });
        expect(result).toEqual({
            ok: true,
            value: {
                outputDir: "screenshots",
                shots: [
                    {
                        name: "sign-in",
                        url: "app.html",
                        viewport: {
                            width: 800,
                            height: 600,
                        },
                        mocks: [],
                        actions: [],
                        crop: undefined,
                        annotations: [],
                    },
                ],
            },
        });
    });

    test("reads every field of a full shot", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                {
                    ...minimalShot(),
                    mocks: [
                        {
                            url: "https://api.example.com/*",
                            json: {
                                items: [],
                            },
                        },
                    ],
                    actions: [
                        {
                            action: "click",
                            selector: "#go",
                        },
                    ],
                    crop: {
                        x: 0,
                        y: 10,
                        width: 100,
                        height: 50,
                    },
                    annotations: [
                        {
                            selector: "#go",
                            number: 1,
                        },
                    ],
                },
            ],
        });
        expect(result.ok).toBe(true);
        if (result.ok) {
            const shot = result.value.shots[0];
            expect(shot.mocks).toEqual([
                {
                    url: "https://api.example.com/*",
                    method: undefined,
                    status: 200,
                    body: "{\"items\":[]}",
                },
            ]);
            expect(shot.crop).toEqual({
                x: 0,
                y: 10,
                width: 100,
                height: 50,
            });
            expect(shot.actions[0].action).toBe("click");
            expect(shot.annotations[0].number).toBe(1);
        }
    });

    test("rejects a value that is not an object", () => {
        expect(parseShotsFile([])).toEqual({
            ok: false,
            error: {
                name: "InvalidShotsFile",
                path: "(top level)",
                reason: "Must be an object with outputDir and shots.",
            },
        });
    });

    test("rejects an unknown top-level field", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                minimalShot(),
            ],
            output: "x",
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("output");
        }
    });

    test("rejects a missing outputDir", () => {
        const result = parseShotsFile({
            shots: [
                minimalShot(),
            ],
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("outputDir");
        }
    });

    test("rejects shots that is not an array", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: {},
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("shots");
            expect(result.error.reason).toBe("Must be an array.");
        }
    });

    test("rejects an empty shots list", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [],
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.reason).toBe("Must hold at least one shot.");
        }
    });

    test("rejects two shots with the same name", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                minimalShot(),
                minimalShot(),
            ],
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("shots[1].name");
        }
    });

    test("rejects a shot name that is not kebab-case", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                {
                    ...minimalShot(),
                    name: "Sign In",
                },
            ],
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("shots[0].name");
        }
    });

    test("names the index of a bad element in a nested list", () => {
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                {
                    ...minimalShot(),
                    annotations: [
                        {
                            selector: "#a",
                        },
                        {
                            selector: "",
                        },
                    ],
                },
            ],
        });
        expect(result).toEqual({
            ok: false,
            error: {
                name: "InvalidShotsFile",
                path: "shots[0].annotations[1].selector",
                reason: "Must not be empty.",
            },
        });
    });

    test("reports the first bad field of each kind of shot field", () => {
        const cases: [string, unknown, string][] = [
            ["shot", "x", "shots[0]"],
            ["url", 5, "shots[0].url"],
            ["viewport", "big", "shots[0].viewport"],
            ["mocks", {}, "shots[0].mocks"],
            ["mock element", [1], "shots[0].mocks[0]"],
            ["actions", "click", "shots[0].actions"],
            ["action element", [1], "shots[0].actions[0]"],
            ["crop", [], "shots[0].crop"],
            ["annotations", 1, "shots[0].annotations"],
            ["extra", 1, "shots[0].extra"],
        ];
        for (const [field, value, path] of cases) {
            let shot: unknown = {
                ...minimalShot(),
            };
            if (field === "shot") {
                shot = value;
            }
            else {
                if (field === "mock element") {
                    shot = {
                        ...minimalShot(),
                        mocks: value,
                    };
                }
                else {
                    if (field === "action element") {
                        shot = {
                            ...minimalShot(),
                            actions: value,
                        };
                    }
                    else {
                        shot = {
                            ...minimalShot(),
                            [field]: value,
                        };
                    }
                }
            }
            const result = parseShotsFile({
                outputDir: "out",
                shots: [
                    shot,
                ],
            });
            expect(result.ok).toBe(false);
            if (!result.ok) {
                expect(result.error.path).toBe(path);
            }
        }
    });

    test("reports a missing shot name", () => {
        const shot = minimalShot();
        delete shot.name;
        const result = parseShotsFile({
            outputDir: "out",
            shots: [
                shot,
            ],
        });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.path).toBe("shots[0].name");
        }
    });
});

describe("parseSize", () => {
    test("reads a width and a height", () => {
        expect(parseSize({
            width: 10,
            height: 20,
        }, "viewport")).toEqual({
            ok: true,
            value: {
                width: 10,
                height: 20,
            },
        });
    });

    test("rejects a zero width, a fraction and a string", () => {
        const zero = parseSize({
            width: 0,
            height: 20,
        }, "viewport");
        const fraction = parseSize({
            width: 10,
            height: 2.5,
        }, "viewport");
        const text = parseSize({
            width: "10",
            height: 20,
        }, "viewport");
        expect(zero).toEqual({
            ok: false,
            error: {
                name: "InvalidShotsFile",
                path: "viewport.width",
                reason: "Must be 1 or more.",
            },
        });
        expect(fraction.ok).toBe(false);
        if (!fraction.ok) {
            expect(fraction.error.reason).toBe("Must be a whole number.");
        }
        expect(text.ok).toBe(false);
        if (!text.ok) {
            expect(text.error.reason).toBe("Must be a number.");
        }
    });

    test("rejects an unknown field and a missing height", () => {
        const unknown = parseSize({
            width: 10,
            height: 20,
            depth: 3,
        }, "viewport");
        const missing = parseSize({
            width: 10,
        }, "viewport");
        expect(unknown.ok).toBe(false);
        if (!unknown.ok) {
            expect(unknown.error.path).toBe("viewport.depth");
        }
        expect(missing.ok).toBe(false);
        if (!missing.ok) {
            expect(missing.error.path).toBe("viewport.height");
        }
    });
});

describe("parseBox", () => {
    test("accepts zero for x and y", () => {
        expect(parseBox({
            x: 0,
            y: 0,
            width: 1,
            height: 1,
        }, "crop").ok).toBe(true);
    });

    test("rejects each bad field", () => {
        const fields = ["x", "y", "width", "height"];
        for (const field of fields) {
            const box: Record<string, unknown> = {
                x: 0,
                y: 0,
                width: 1,
                height: 1,
            };
            box[field] = -1;
            const result = parseBox(box, "crop");
            expect(result.ok).toBe(false);
            if (!result.ok) {
                expect(result.error.path).toBe(`crop.${field}`);
            }
        }
        const unknown = parseBox({
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            z: 1,
        }, "crop");
        expect(unknown.ok).toBe(false);
    });
});

describe("parseMock", () => {
    test("reads a method, a status and a JSON null body", () => {
        expect(parseMock({
            url: "https://api.example.com/x",
            method: "POST",
            status: 503,
            json: null,
        }, "mock")).toEqual({
            ok: true,
            value: {
                url: "https://api.example.com/x",
                method: "POST",
                status: 503,
                body: "null",
            },
        });
    });

    test("rejects a lower-case method, a missing body, a bad status and a missing URL", () => {
        const lower = parseMock({
            url: "u",
            method: "get",
            json: 1,
        }, "mock");
        const noBody = parseMock({
            url: "u",
        }, "mock");
        const status = parseMock({
            url: "u",
            status: 99,
            json: 1,
        }, "mock");
        const noUrl = parseMock({
            json: 1,
        }, "mock");
        const badMethod = parseMock({
            url: "u",
            method: 1,
            json: 1,
        }, "mock");
        const unknown = parseMock({
            url: "u",
            json: 1,
            body: "x",
        }, "mock");
        expect(lower.ok).toBe(false);
        if (!lower.ok) {
            expect(lower.error.path).toBe("mock.method");
        }
        expect(noBody.ok).toBe(false);
        if (!noBody.ok) {
            expect(noBody.error.path).toBe("mock.json");
        }
        expect(status.ok).toBe(false);
        if (!status.ok) {
            expect(status.error.path).toBe("mock.status");
        }
        expect(noUrl.ok).toBe(false);
        if (!noUrl.ok) {
            expect(noUrl.error.path).toBe("mock.url");
        }
        expect(badMethod.ok).toBe(false);
        expect(unknown.ok).toBe(false);
    });
});

describe("parseAction", () => {
    test("reads a type action with its text", () => {
        expect(parseAction({
            action: "type",
            selector: "#token",
            text: "abc",
        }, "action")).toEqual({
            ok: true,
            value: {
                action: "type",
                selector: "#token",
                text: "abc",
            },
        });
    });

    test("reads a waitFor action with no text", () => {
        expect(parseAction({
            action: "waitFor",
            selector: ".row",
        }, "action")).toEqual({
            ok: true,
            value: {
                action: "waitFor",
                selector: ".row",
                text: undefined,
            },
        });
    });

    test("rejects an unknown action, text on a click, a type without text and a missing selector", () => {
        const unknownAction = parseAction({
            action: "hover",
            selector: "#a",
        }, "action");
        const clickText = parseAction({
            action: "click",
            selector: "#a",
            text: "x",
        }, "action");
        const typeNoText = parseAction({
            action: "type",
            selector: "#a",
        }, "action");
        const noSelector = parseAction({
            action: "click",
        }, "action");
        const noAction = parseAction({
            selector: "#a",
        }, "action");
        const unknownField = parseAction({
            action: "click",
            selector: "#a",
            delay: 1,
        }, "action");
        expect(unknownAction.ok).toBe(false);
        if (!unknownAction.ok) {
            expect(unknownAction.error.reason).toBe("Must be one of: click, type, waitFor.");
        }
        expect(clickText.ok).toBe(false);
        if (!clickText.ok) {
            expect(clickText.error.path).toBe("action.text");
        }
        expect(typeNoText.ok).toBe(false);
        if (!typeNoText.ok) {
            expect(typeNoText.error.path).toBe("action.text");
        }
        expect(noSelector.ok).toBe(false);
        expect(noAction.ok).toBe(false);
        expect(unknownField.ok).toBe(false);
    });
});

describe("parseAnnotation", () => {
    test("fills in side right and no arrow for a label", () => {
        expect(parseAnnotation({
            selector: "#a",
            label: "Click here",
        }, "annotation")).toEqual({
            ok: true,
            value: {
                selector: "#a",
                number: undefined,
                label: "Click here",
                side: "right",
                arrow: false,
            },
        });
    });

    test("reads a side and an arrow", () => {
        const result = parseAnnotation({
            selector: "#a",
            number: 2,
            label: "Here",
            side: "top",
            arrow: true,
        }, "annotation");
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.value.side).toBe("top");
            expect(result.value.arrow).toBe(true);
            expect(result.value.number).toBe(2);
        }
    });

    test("rejects a side or an arrow without a label", () => {
        const side = parseAnnotation({
            selector: "#a",
            side: "top",
        }, "annotation");
        const arrow = parseAnnotation({
            selector: "#a",
            arrow: true,
        }, "annotation");
        expect(side.ok).toBe(false);
        if (!side.ok) {
            expect(side.error.path).toBe("annotation.side");
        }
        expect(arrow.ok).toBe(false);
        if (!arrow.ok) {
            expect(arrow.error.path).toBe("annotation.arrow");
        }
    });

    test("rejects a bad side, arrow, number, label and selector", () => {
        const cases: [Record<string, unknown>, string][] = [
            [
                {
                    selector: "#a",
                    label: "x",
                    side: "middle",
                },
                "annotation.side",
            ],
            [
                {
                    selector: "#a",
                    label: "x",
                    side: 1,
                },
                "annotation.side",
            ],
            [
                {
                    selector: "#a",
                    label: "x",
                    arrow: "yes",
                },
                "annotation.arrow",
            ],
            [
                {
                    selector: "#a",
                    number: 0,
                },
                "annotation.number",
            ],
            [
                {
                    selector: "#a",
                    label: "",
                },
                "annotation.label",
            ],
            [
                {
                    selector: 1,
                },
                "annotation.selector",
            ],
            [
                {
                    selector: "#a",
                    colour: "red",
                },
                "annotation.colour",
            ],
        ];
        for (const [value, path] of cases) {
            const result = parseAnnotation(value, "annotation");
            expect(result.ok).toBe(false);
            if (!result.ok) {
                expect(result.error.path).toBe(path);
            }
        }
        expect(parseAnnotation("x", "annotation").ok).toBe(false);
    });
});

describe("joinPath", () => {
    test("leaves out the dot at the top level", () => {
        expect(joinPath("", "outputDir")).toBe("outputDir");
        expect(joinPath("shots[0]", "url")).toBe("shots[0].url");
    });
});

describe("isRecord", () => {
    test("accepts an object and rejects null, an array and a string", () => {
        expect(isRecord({})).toBe(true);
        expect(isRecord(null)).toBe(false);
        expect(isRecord([])).toBe(false);
        expect(isRecord("x")).toBe(false);
    });
});
