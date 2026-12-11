//
// Tests the mock matching in mocks.ts. Each test builds mocks, then checks which one a request URL
// and method match and what response it produces.
//

import { describe, expect, test } from "@jest/globals";

import { CORS_HEADERS, findMock, mockResponse, urlPatternRegExp } from "../mocks";
import type { IMock } from "../shots-file";

//
// Builds a mock with the given URL pattern and method. Its body names the pattern, so a test can
// check which mock matched.
//
function mock(url: string, method: string | undefined): IMock {
    return {
        url,
        method,
        status: 200,
        body: JSON.stringify(url),
    };
}

describe("urlPatternRegExp", () => {
    test("matches the whole URL, with a star matching any run of characters", () => {
        const pattern = urlPatternRegExp("https://api.example.com/orders*");
        expect(pattern.test("https://api.example.com/orders")).toBe(true);
        expect(pattern.test("https://api.example.com/orders?page=2")).toBe(true);
        expect(pattern.test("https://api.example.com/order")).toBe(false);
        expect(pattern.test("http://api.example.com/orders")).toBe(false);
    });

    test("treats regular expression characters as themselves", () => {
        const pattern = urlPatternRegExp("https://a.example.com/x?y=(1)");
        expect(pattern.test("https://a.example.com/x?y=(1)")).toBe(true);
        expect(pattern.test("https://aXexample.com/x?y=(1)")).toBe(false);
        expect(pattern.test("https://a.example.com/xy=1")).toBe(false);
    });
});

describe("findMock", () => {
    test("returns the first mock whose URL and method match", () => {
        const mocks = [
            mock("https://api.example.com/a", "POST"),
            mock("https://api.example.com/*", undefined),
            mock("https://api.example.com/a", "GET"),
        ];
        expect(findMock(mocks, "https://api.example.com/a", "GET")).toBe(mocks[1]);
        expect(findMock(mocks, "https://api.example.com/a", "POST")).toBe(mocks[0]);
    });

    test("matches a CORS preflight on the URL alone", () => {
        const mocks = [
            mock("https://api.example.com/a", "POST"),
        ];
        expect(findMock(mocks, "https://api.example.com/a", "OPTIONS")).toBe(mocks[0]);
    });

    test("returns undefined when no URL or no method matches", () => {
        const mocks = [
            mock("https://api.example.com/a", "POST"),
        ];
        expect(findMock(mocks, "https://api.example.com/b", "POST")).toBeUndefined();
        expect(findMock(mocks, "https://api.example.com/a", "GET")).toBeUndefined();
    });
});

describe("mockResponse", () => {
    test("returns the mock's status and JSON body with CORS headers", () => {
        const response = mockResponse({
            url: "u",
            method: undefined,
            status: 404,
            body: "{\"error\":\"missing\"}",
        }, "GET");
        expect(response).toEqual({
            status: 404,
            headers: CORS_HEADERS,
            contentType: "application/json",
            body: "{\"error\":\"missing\"}",
        });
    });

    test("returns an empty 204 for a CORS preflight", () => {
        const response = mockResponse(mock("u", "GET"), "OPTIONS");
        expect(response.status).toBe(204);
        expect(response.body).toBe("");
        expect(response.headers["Access-Control-Allow-Origin"]).toBe("*");
    });
});
