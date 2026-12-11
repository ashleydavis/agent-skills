//
// Tests errorMessage in lib/error-message.ts. Each test passes something a library could throw and
// checks the sentence that comes back.
//

import { describe, expect, test } from "@jest/globals";

import { errorMessage } from "../../lib/error-message";

describe("errorMessage", () => {
    test("returns an Error's message ending in one full stop", () => {
        expect(errorMessage(new Error("Timed out"))).toBe("Timed out.");
        expect(errorMessage(new Error("Timed out. "))).toBe("Timed out.");
        expect(errorMessage(new Error("Timed out..."))).toBe("Timed out.");
    });

    test("turns anything else into a string", () => {
        expect(errorMessage("disk full")).toBe("disk full.");
        expect(errorMessage(42)).toBe("42.");
    });
});
