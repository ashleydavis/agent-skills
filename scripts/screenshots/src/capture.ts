//
// Takes one shot in a running browser: loads the page with its mocks, runs its actions, draws its
// annotations and returns the PNG bytes.
//

import { strict as assert } from "node:assert";

import type { Browser, HTTPRequest, Page } from "puppeteer-core";

import { errorMessage } from "./lib/error-message";
import { err, ok, type Result } from "./lib/result";
import { findMock, mockResponse } from "./mocks";
import { isInside, layoutAnnotation, OVERLAY_ID, overlayMarkup } from "./overlay";
import type { IAction, IBox, IMock, IShot, ISize } from "./shots-file";

//
// Reports why a shot could not be taken, in words the person running the script can act on.
//
export interface ICaptureError {
    //
    // Identifies the error.
    //
    name: "CaptureFailed";

    //
    // What went wrong and, where it is known, what to change in the shots file.
    //
    reason: string;
}

//
// Holds the size of one label the browser drew, with the index of the annotation it belongs to.
//
export interface ILabelBox extends IBox {
    //
    // Index of the annotation in the shot's annotations list.
    //
    index: number;
}

//
// Longest time in milliseconds any single page step may take, such as loading the page or waiting
// for a selector. Ten seconds covers a slow local development server and still fails a broken
// selector quickly.
//
export const STEP_TIMEOUT_MS = 10_000;

//
// Builds a capture error.
//
export function captureError(reason: string): ICaptureError {
    assert(reason.length > 0);
    assert(reason.endsWith("."));
    return {
        name: "CaptureFailed",
        reason,
    };
}

//
// Responds to one intercepted HTTP request with the response of the mock it matches. An HTTP
// request that matches no mock goes on to the network.
//
export async function answerRequest(request: HTTPRequest, mocks: IMock[]): Promise<void> {
    assert(mocks.length > 0);
    const method = request.method();
    const mock = findMock(mocks, request.url(), method);
    if (mock === undefined) {
        await request.continue();
    }
    else {
        await request.respond(mockResponse(mock, method));
    }
}

//
// Turns on request interception for a page so every HTTP request a mock matches gets the mock's
// response. A failure to respond to an HTTP request goes into failures, because the event handler
// runs outside any caller that could receive it.
//
export async function installMocks(page: Page, mocks: IMock[], failures: string[]): Promise<void> {
    assert(mocks.length > 0);
    assert(failures.length === 0);
    await page.setRequestInterception(true);
    page.on("request", request => {
        answerRequest(request, mocks).catch(error => {
            failures.push(`Sending the mocked response to ${request.method()} ${request.url()} failed: ${errorMessage(error)}`);
        });
    });
}

//
// Runs one action on the page. Each action first waits for its selector, so an action on an
// element the page has not drawn yet waits for it instead of failing.
//
export async function runAction(page: Page, action: IAction): Promise<void> {
    assert(action.selector.length > 0);
    await page.waitForSelector(action.selector, {
        visible: true,
        timeout: STEP_TIMEOUT_MS,
    });
    switch (action.action) {
        case "click":
            await page.click(action.selector, {
                count: 1,
            });
            break;
        case "type":
            assert(action.text !== undefined);
            await page.type(action.selector, action.text, {
                delay: 0,
            });
            break;
        case "waitFor":
            break;
    }
}

//
// Measures the element a selector matches, in CSS pixels from the top-left corner of the page.
// Fails unless the selector matches exactly one element with a size, so an annotation never lands
// on the wrong element without warning.
//
export async function measureElement(page: Page, selector: string): Promise<Result<IBox, ICaptureError>> {
    assert(selector.length > 0);
    const boxes = await page.$$eval(selector, elements => elements.map(element => {
        const rect = element.getBoundingClientRect();
        return {
            x: rect.x + window.scrollX,
            y: rect.y + window.scrollY,
            width: rect.width,
            height: rect.height,
        };
    }));
    if (boxes.length !== 1) {
        return err(captureError(`Selector ${selector} matches ${boxes.length} elements. Change it to match exactly one.`));
    }
    const box = boxes[0];
    if (box.width === 0) {
        return err(captureError(`The element that ${selector} matches has no width, so it is hidden. Annotate a visible element.`));
    }
    if (box.height === 0) {
        return err(captureError(`The element that ${selector} matches has no height, so it is hidden. Annotate a visible element.`));
    }
    return ok(box);
}

//
// Measures the whole page, including any part scrolled out of view, so the overlay can cover it.
//
export async function measurePage(page: Page): Promise<ISize> {
    const size = await page.evaluate(() => {
        return {
            width: document.documentElement.scrollWidth,
            height: document.documentElement.scrollHeight,
        };
    });
    assert(size.width > 0);
    assert(size.height > 0);
    return size;
}

//
// Draws every annotation of a shot on the page. Fails when an element or a label would fall
// outside the part of the page the screenshot keeps (bounds), so no annotation is cut off.
//
export async function drawAnnotations(page: Page, shot: IShot, bounds: IBox): Promise<Result<undefined, ICaptureError>> {
    assert(shot.annotations.length > 0);
    assert(bounds.width > 0);
    const pageSize = await measurePage(page);
    const layouts = [];
    for (const annotation of shot.annotations) {
        const box = await measureElement(page, annotation.selector);
        if (!box.ok) {
            return err(box.error);
        }
        if (!isInside(box.value, bounds)) {
            return err(captureError(`The element that ${annotation.selector} matches lies outside the screenshot. Change the crop or the viewport.`));
        }
        layouts.push(layoutAnnotation(annotation, box.value, pageSize));
    }
    assert(layouts.length === shot.annotations.length);
    const markup = overlayMarkup(layouts, pageSize);
    await page.evaluate(html => {
        document.documentElement.insertAdjacentHTML("beforeend", html);
    }, markup);
    const labelBoxes: ILabelBox[] = await page.$$eval(`#${OVERLAY_ID} [data-label-index]`, elements => elements.map(element => {
        const rect = element.getBoundingClientRect();
        return {
            index: Number(element.getAttribute("data-label-index")),
            x: rect.x + window.scrollX,
            y: rect.y + window.scrollY,
            width: rect.width,
            height: rect.height,
        };
    }));
    for (const labelBox of labelBoxes) {
        if (!isInside(labelBox, bounds)) {
            const annotation = shot.annotations[labelBox.index];
            return err(captureError(`The label "${annotation.label}" for ${annotation.selector} runs outside the screenshot. Choose another side, shorten the label or change the crop.`));
        }
    }
    return ok(undefined);
}

//
// Loads the shot's page in a page of its own, runs its actions and waits for its fonts.
// Interception starts before the page loads, so the mocks also respond to HTTP requests made
// during loading.
//
export async function preparePage(page: Page, shot: IShot, options: {
    url: string;
    mockFailures: string[];
}): Promise<void> {
    assert(options.url.length > 0);
    assert(options.mockFailures.length === 0);
    page.setDefaultTimeout(STEP_TIMEOUT_MS);
    await page.setViewport({
        width: shot.viewport.width,
        height: shot.viewport.height,
        deviceScaleFactor: 1,
    });
    if (shot.mocks.length > 0) {
        await installMocks(page, shot.mocks, options.mockFailures);
    }
    await page.goto(options.url, {
        waitUntil: "networkidle0",
        timeout: STEP_TIMEOUT_MS,
    });
    for (const action of shot.actions) {
        await runAction(page, action);
    }

    //
    // A transparent caret keeps the blinking text cursor out of the screenshot, so two runs over
    // the same page give the same image.
    //
    await page.addStyleTag({
        content: "* { caret-color: transparent !important; }",
    });
    await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
    });
}

//
// Takes one shot and returns the PNG bytes. Each shot runs in a browser context of its own, so
// cookies and storage from one shot never change another. With plain set, the annotations are
// left out.
//
export async function captureShot(browser: Browser, shot: IShot, options: {
    url: string;
    plain: boolean;
}): Promise<Result<Uint8Array, ICaptureError>> {
    assert(options.url.length > 0);
    assert(shot.name.length > 0);
    const context = await browser.createBrowserContext();
    try {
        const page = await context.newPage();
        const mockFailures: string[] = [];
        await preparePage(page, shot, {
            url: options.url,
            mockFailures,
        });
        let bounds: IBox = {
            x: 0,
            y: 0,
            width: shot.viewport.width,
            height: shot.viewport.height,
        };
        if (shot.crop !== undefined) {
            bounds = shot.crop;
        }
        if (!options.plain) {
            if (shot.annotations.length > 0) {
                const drawn = await drawAnnotations(page, shot, bounds);
                if (!drawn.ok) {
                    return err(drawn.error);
                }
            }
        }
        let image: Uint8Array;
        if (shot.crop === undefined) {
            image = await page.screenshot({
                type: "png",
                fullPage: false,
                captureBeyondViewport: false,
            });
        }
        else {
            image = await page.screenshot({
                type: "png",
                clip: shot.crop,
                captureBeyondViewport: true,
            });
        }
        if (mockFailures.length > 0) {
            return err(captureError(mockFailures.join(" ")));
        }
        assert(image.length > 0);
        return ok(image);
    }
    catch (error) {
        return err(captureError(errorMessage(error)));
    }
    finally {
        await context.close();
    }
}
