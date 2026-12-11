//
// Decides which mock, if any, matches an HTTP request from the page. It also builds the response
// the mock sends, so the page under test runs against fixed data in place of a real service.
//

import { strict as assert } from "node:assert";

import type { IMock } from "./shots-file";

//
// Holds everything the browser needs to respond to an intercepted HTTP request.
//
export interface IMockResponse {
    //
    // HTTP status code.
    //
    status: number;

    //
    // Response headers, including the CORS headers a page on another origin needs.
    //
    headers: Record<string, string>;

    //
    // Value of the Content-Type header.
    //
    contentType: string;

    //
    // Response body.
    //
    body: string;
}

//
// Allows any origin to read a mocked response and to send any method and header first, because
// the page under test usually runs on another origin from the service being mocked.
//
export const CORS_HEADERS: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

//
// Converts a URL pattern, where each `*` matches any run of characters, into a regular expression
// that matches the whole URL. Every other character matches itself.
//
export function urlPatternRegExp(pattern: string): RegExp {
    assert(pattern.length > 0);
    const parts = pattern.split("*").map(part => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
    assert(parts.length > 0);
    return new RegExp(`^${parts.join(".*")}$`);
}

//
// Finds the first mock whose URL pattern and method match a request. A CORS preflight request
// (OPTIONS) matches on the URL alone, because the browser sends it before the real method. Returns
// undefined when no mock matches, so the request goes to the network.
//
export function findMock(mocks: IMock[], url: string, method: string): IMock | undefined {
    assert(url.length > 0);
    assert(method.length > 0);
    for (const mock of mocks) {
        if (urlPatternRegExp(mock.url).test(url)) {
            if (method === "OPTIONS") {
                return mock;
            }
            if (mock.method === undefined) {
                return mock;
            }
            if (mock.method === method) {
                return mock;
            }
        }
    }
    return undefined;
}

//
// Builds the response for a request a mock matched: an empty 204 for a CORS preflight request and
// the mock's status and JSON body for every other method.
//
export function mockResponse(mock: IMock, method: string): IMockResponse {
    assert(method.length > 0);
    assert(mock.status >= 100);
    if (method === "OPTIONS") {
        return {
            status: 204,
            headers: CORS_HEADERS,
            contentType: "text/plain",
            body: "",
        };
    }
    else {
        return {
            status: mock.status,
            headers: CORS_HEADERS,
            contentType: "application/json",
            body: mock.body,
        };
    }
}
