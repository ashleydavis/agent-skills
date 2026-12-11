//
// Defines the shots file (the JSON file that lists every screenshot to take) and checks a parsed
// copy of it, so the browser code only ever sees complete, valid shots.
//

import { strict as assert } from "node:assert";

import { err, ok, type IErr, type Result } from "./lib/result";

//
// Names the edge of an element that a label sits beyond.
//
export type Side = "top" | "right" | "bottom" | "left";

//
// Names the step an action performs on the page.
//
export type ActionName = "click" | "type" | "waitFor";

//
// Holds a width and a height in CSS pixels.
//
export interface ISize {
    //
    // Width in CSS pixels.
    //
    width: number;

    //
    // Height in CSS pixels.
    //
    height: number;
}

//
// Holds a rectangle in CSS pixels, measured from the top-left corner of the page.
//
export interface IBox extends ISize {
    //
    // Distance of the left edge from the left of the page.
    //
    x: number;

    //
    // Distance of the top edge from the top of the page.
    //
    y: number;
}

//
// Describes one HTTP request the browser responds to with fixed JSON, so the page under test runs
// against test data in place of a real service or account.
//
export interface IMock {
    //
    // URL pattern to match, where each `*` matches any run of characters.
    //
    url: string;

    //
    // HTTP method to match, in capitals, or undefined to match every method.
    //
    method: string | undefined;

    //
    // HTTP status code of the response.
    //
    status: number;

    //
    // Response body, already serialised as JSON.
    //
    body: string;
}

//
// Describes one step that drives the page before the screenshot is taken.
//
export interface IAction {
    //
    // Which step to perform.
    //
    action: ActionName;

    //
    // CSS selector of the element the step acts on or waits for.
    //
    selector: string;

    //
    // Text to type, for the type action only.
    //
    text: string | undefined;
}

//
// Describes one mark drawn on the screenshot: an outline around an element, with an optional
// number badge, label and arrow.
//
export interface IAnnotation {
    //
    // CSS selector that must match exactly one visible element.
    //
    selector: string;

    //
    // Number shown in a badge on the outline's top-left corner, or undefined for no badge.
    //
    number: number | undefined;

    //
    // Text shown in a box beside the element, or undefined for no label.
    //
    label: string | undefined;

    //
    // Edge of the element the label sits beyond.
    //
    side: Side;

    //
    // Whether a longer gap and an arrow join the label to the element.
    //
    arrow: boolean;
}

//
// Describes one screenshot: where to load it from, how to drive the page and what to draw.
//
export interface IShot {
    //
    // Kebab-case name that the PNG file is named after.
    //
    name: string;

    //
    // Absolute URL, or a path relative to the shots file that is opened as a local file.
    //
    url: string;

    //
    // Size of the browser window.
    //
    viewport: ISize;

    //
    // HTTP requests the browser responds to with fixed JSON, checked in order with the first match
    // winning.
    //
    mocks: IMock[];

    //
    // Steps run in order after the page loads.
    //
    actions: IAction[];

    //
    // Part of the page to keep, or undefined to keep the whole window.
    //
    crop: IBox | undefined;

    //
    // Marks drawn on the page before the screenshot.
    //
    annotations: IAnnotation[];
}

//
// Holds the whole shots file after it has been checked.
//
export interface IShotsFile {
    //
    // Directory the PNG files are written to, relative to the shots file.
    //
    outputDir: string;

    //
    // Every screenshot to take, in order.
    //
    shots: IShot[];
}

//
// Reports a problem in the shots file, with the path to the field so the reader can find it.
//
export interface IShotsFileError {
    //
    // Identifies the error.
    //
    name: "InvalidShotsFile";

    //
    // Location of the bad field, such as `shots[1].annotations[0].selector`.
    //
    path: string;

    //
    // What is wrong with the field and what it has to be.
    //
    reason: string;
}

//
// Lists the sides a label can take, so the parser can check a side and the error can name them.
//
export const SIDES: Side[] = [
    "top",
    "right",
    "bottom",
    "left",
];

//
// Lists the actions a shot can run, so the parser can check an action and the error can name
// them.
//
export const ACTION_NAMES: ActionName[] = [
    "click",
    "type",
    "waitFor",
];

//
// Builds a shots file error for the field at path.
//
export function shotsFileError(path: string, reason: string): IErr<IShotsFileError> {
    assert(path.length > 0);
    assert(reason.length > 0);
    return err({
        name: "InvalidShotsFile",
        path,
        reason,
    });
}

//
// Builds the path of a field inside the object at path, where an empty path is the top level of
// the file, so error messages read `shots[0].url` and `outputDir`.
//
export function joinPath(path: string, key: string): string {
    assert(key.length > 0);
    if (path.length > 0) {
        return `${path}.${key}`;
    }
    else {
        return key;
    }
}

//
// Narrows a parsed JSON value to an object with string keys, so its fields can be read.
//
export function isRecord(value: unknown): value is Record<string, unknown> {
    if (typeof value !== "object") {
        return false;
    }
    else {
        if (value === null) {
            return false;
        }
        else {
            return !Array.isArray(value);
        }
    }
}

//
// Checks that a JSON object holds only the allowed keys, so a misspelt field is reported instead
// of being ignored.
//
export function checkKeys(
    record: Record<string, unknown>,
    allowed: string[],
    path: string,
): Result<undefined, IShotsFileError> {
    assert(allowed.length > 0);
    for (const key of Object.keys(record)) {
        if (!allowed.includes(key)) {
            return shotsFileError(joinPath(path, key), `Unknown field. Allowed fields: ${allowed.join(", ")}.`);
        }
    }
    return ok(undefined);
}

//
// Reads a field that must be a string with at least one character.
//
export function readString(
    record: Record<string, unknown>,
    key: string,
    path: string,
): Result<string, IShotsFileError> {
    assert(key.length > 0);
    const value = record[key];
    if (typeof value === "string") {
        if (value.length > 0) {
            return ok(value);
        }
        else {
            return shotsFileError(joinPath(path, key), "Must not be empty.");
        }
    }
    else {
        return shotsFileError(joinPath(path, key), "Must be a string.");
    }
}

//
// Reads a field that may be left out. When given, it must be a non-empty string.
//
export function readOptionalString(
    record: Record<string, unknown>,
    key: string,
    path: string,
): Result<string | undefined, IShotsFileError> {
    assert(key.length > 0);
    if (record[key] === undefined) {
        return ok(undefined);
    }
    else {
        return readString(record, key, path);
    }
}

//
// Reads a field that must be a whole number no smaller than minimum.
//
export function readInteger(
    record: Record<string, unknown>,
    key: string,
    options: {
        path: string;
        minimum: number;
    },
): Result<number, IShotsFileError> {
    assert(key.length > 0);
    assert(Number.isInteger(options.minimum));
    const value = record[key];
    if (typeof value === "number") {
        if (Number.isInteger(value)) {
            if (value >= options.minimum) {
                return ok(value);
            }
            else {
                return shotsFileError(joinPath(options.path, key), `Must be ${options.minimum} or more.`);
            }
        }
        else {
            return shotsFileError(joinPath(options.path, key), "Must be a whole number.");
        }
    }
    else {
        return shotsFileError(joinPath(options.path, key), "Must be a number.");
    }
}

//
// Reads a field that may be left out. When given, it must be a whole number no smaller than
// minimum.
//
export function readOptionalInteger(
    record: Record<string, unknown>,
    key: string,
    options: {
        path: string;
        minimum: number;
    },
): Result<number | undefined, IShotsFileError> {
    assert(key.length > 0);
    if (record[key] === undefined) {
        return ok(undefined);
    }
    else {
        return readInteger(record, key, options);
    }
}

//
// Reads a field that may be left out. When given, it must be true or false.
//
export function readOptionalBoolean(
    record: Record<string, unknown>,
    key: string,
    path: string,
): Result<boolean | undefined, IShotsFileError> {
    assert(key.length > 0);
    const value = record[key];
    if (value === undefined) {
        return ok(undefined);
    }
    else {
        if (typeof value === "boolean") {
            return ok(value);
        }
        else {
            return shotsFileError(joinPath(path, key), "Must be true or false.");
        }
    }
}

//
// Reads a field that may be left out. When given, it must be an array. A missing field
// reads as an empty array.
//
export function readOptionalArray(
    record: Record<string, unknown>,
    key: string,
    path: string,
): Result<unknown[], IShotsFileError> {
    assert(key.length > 0);
    const value = record[key];
    if (value === undefined) {
        return ok([]);
    }
    else {
        if (Array.isArray(value)) {
            return ok(value);
        }
        else {
            return shotsFileError(joinPath(path, key), "Must be an array.");
        }
    }
}

//
// Checks a viewport object: a width and a height of at least one pixel.
//
export function parseSize(value: unknown, path: string): Result<ISize, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with width and height.");
    }
    const keys = checkKeys(value, ["width", "height"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const width = readInteger(value, "width", {
        path,
        minimum: 1,
    });
    if (!width.ok) {
        return err(width.error);
    }
    const height = readInteger(value, "height", {
        path,
        minimum: 1,
    });
    if (!height.ok) {
        return err(height.error);
    }
    return ok({
        width: width.value,
        height: height.value,
    });
}

//
// Checks a crop object: a position of zero or more and a size of at least one pixel.
//
export function parseBox(value: unknown, path: string): Result<IBox, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with x, y, width and height.");
    }
    const keys = checkKeys(value, ["x", "y", "width", "height"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const x = readInteger(value, "x", {
        path,
        minimum: 0,
    });
    if (!x.ok) {
        return err(x.error);
    }
    const y = readInteger(value, "y", {
        path,
        minimum: 0,
    });
    if (!y.ok) {
        return err(y.error);
    }
    const width = readInteger(value, "width", {
        path,
        minimum: 1,
    });
    if (!width.ok) {
        return err(width.error);
    }
    const height = readInteger(value, "height", {
        path,
        minimum: 1,
    });
    if (!height.ok) {
        return err(height.error);
    }
    return ok({
        x: x.value,
        y: y.value,
        width: width.value,
        height: height.value,
    });
}

//
// Checks one mock and serialises its JSON body, so the browser code can send it unchanged.
//
export function parseMock(value: unknown, path: string): Result<IMock, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with url and json.");
    }
    const keys = checkKeys(value, ["url", "method", "status", "json"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const url = readString(value, "url", path);
    if (!url.ok) {
        return err(url.error);
    }
    const method = readOptionalString(value, "method", path);
    if (!method.ok) {
        return err(method.error);
    }
    if (method.value !== undefined) {
        if (method.value !== method.value.toUpperCase()) {
            return shotsFileError(`${path}.method`, "Must be in capitals, such as GET or POST.");
        }
    }
    const status = readOptionalInteger(value, "status", {
        path,
        minimum: 100,
    });
    if (!status.ok) {
        return err(status.error);
    }
    if (!("json" in value)) {
        return shotsFileError(`${path}.json`, "Must be given: it is the response body.");
    }

    //
    // A mock with no status returns 200, the status of a normal successful response.
    //
    let statusCode = 200;
    if (status.value !== undefined) {
        statusCode = status.value;
    }
    return ok({
        url: url.value,
        method: method.value,
        status: statusCode,
        body: JSON.stringify(value.json),
    });
}

//
// Narrows a string to one of the action names.
//
export function isActionName(value: string): value is ActionName {
    assert(ACTION_NAMES.length > 0);
    return ACTION_NAMES.some(name => name === value);
}

//
// Narrows a string to one of the label sides.
//
export function isSide(value: string): value is Side {
    assert(SIDES.length > 0);
    return SIDES.some(side => side === value);
}

//
// Checks one action, including that text is given for type and left out for the others.
//
export function parseAction(value: unknown, path: string): Result<IAction, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with action and selector.");
    }
    const keys = checkKeys(value, ["action", "selector", "text"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const action = readString(value, "action", path);
    if (!action.ok) {
        return err(action.error);
    }
    const actionName = action.value;
    if (!isActionName(actionName)) {
        return shotsFileError(`${path}.action`, `Must be one of: ${ACTION_NAMES.join(", ")}.`);
    }
    const selector = readString(value, "selector", path);
    if (!selector.ok) {
        return err(selector.error);
    }
    if (actionName === "type") {
        if (typeof value.text !== "string") {
            return shotsFileError(`${path}.text`, "Must be a string: it is the text to type.");
        }
    }
    else {
        if (value.text !== undefined) {
            return shotsFileError(`${path}.text`, "Only the type action takes text.");
        }
    }
    let text: string | undefined = undefined;
    if (typeof value.text === "string") {
        text = value.text;
    }
    return ok({
        action: actionName,
        selector: selector.value,
        text,
    });
}

//
// Checks one annotation, including that side and arrow are given only with a label.
//
export function parseAnnotation(value: unknown, path: string): Result<IAnnotation, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with a selector.");
    }
    const keys = checkKeys(value, ["selector", "number", "label", "side", "arrow"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const selector = readString(value, "selector", path);
    if (!selector.ok) {
        return err(selector.error);
    }
    const number = readOptionalInteger(value, "number", {
        path,
        minimum: 1,
    });
    if (!number.ok) {
        return err(number.error);
    }
    const label = readOptionalString(value, "label", path);
    if (!label.ok) {
        return err(label.error);
    }
    const side = readOptionalString(value, "side", path);
    if (!side.ok) {
        return err(side.error);
    }
    const arrow = readOptionalBoolean(value, "arrow", path);
    if (!arrow.ok) {
        return err(arrow.error);
    }
    if (label.value === undefined) {
        if (side.value !== undefined) {
            return shotsFileError(`${path}.side`, "Only an annotation with a label takes a side.");
        }
        if (arrow.value !== undefined) {
            return shotsFileError(`${path}.arrow`, "Only an annotation with a label takes an arrow.");
        }
    }

    //
    // A label with no side goes on the right, where most layouts have room beside a control.
    //
    let labelSide: Side = "right";
    if (side.value !== undefined) {
        const sideName = side.value;
        if (!isSide(sideName)) {
            return shotsFileError(`${path}.side`, `Must be one of: ${SIDES.join(", ")}.`);
        }
        labelSide = sideName;
    }
    let hasArrow = false;
    if (arrow.value !== undefined) {
        hasArrow = arrow.value;
    }
    return ok({
        selector: selector.value,
        number: number.value,
        label: label.value,
        side: labelSide,
        arrow: hasArrow,
    });
}

//
// Checks each element of an array field with parse, so every element's error carries its index.
//
export function parseEach<T>(
    values: unknown[],
    path: string,
    parse: (value: unknown, elementPath: string) => Result<T, IShotsFileError>,
): Result<T[], IShotsFileError> {
    assert(path.length > 0);
    const parsed: T[] = [];
    for (const [index, value] of values.entries()) {
        const result = parse(value, `${path}[${index}]`);
        if (!result.ok) {
            return err(result.error);
        }
        parsed.push(result.value);
    }
    assert(parsed.length === values.length);
    return ok(parsed);
}

//
// Checks one shot, including that its name is kebab-case so it makes a safe file name.
//
export function parseShot(value: unknown, path: string): Result<IShot, IShotsFileError> {
    assert(path.length > 0);
    if (!isRecord(value)) {
        return shotsFileError(path, "Must be an object with name, url and viewport.");
    }
    const keys = checkKeys(value, ["name", "url", "viewport", "mocks", "actions", "crop", "annotations"], path);
    if (!keys.ok) {
        return err(keys.error);
    }
    const name = readString(value, "name", path);
    if (!name.ok) {
        return err(name.error);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name.value)) {
        return shotsFileError(`${path}.name`, "Must be kebab-case: lower-case letters and digits joined by hyphens.");
    }
    const url = readString(value, "url", path);
    if (!url.ok) {
        return err(url.error);
    }
    const viewport = parseSize(value.viewport, `${path}.viewport`);
    if (!viewport.ok) {
        return err(viewport.error);
    }
    const mockValues = readOptionalArray(value, "mocks", path);
    if (!mockValues.ok) {
        return err(mockValues.error);
    }
    const mocks = parseEach(mockValues.value, `${path}.mocks`, parseMock);
    if (!mocks.ok) {
        return err(mocks.error);
    }
    const actionValues = readOptionalArray(value, "actions", path);
    if (!actionValues.ok) {
        return err(actionValues.error);
    }
    const actions = parseEach(actionValues.value, `${path}.actions`, parseAction);
    if (!actions.ok) {
        return err(actions.error);
    }
    let crop: IBox | undefined = undefined;
    if (value.crop !== undefined) {
        const box = parseBox(value.crop, `${path}.crop`);
        if (!box.ok) {
            return err(box.error);
        }
        crop = box.value;
    }
    const annotationValues = readOptionalArray(value, "annotations", path);
    if (!annotationValues.ok) {
        return err(annotationValues.error);
    }
    const annotations = parseEach(annotationValues.value, `${path}.annotations`, parseAnnotation);
    if (!annotations.ok) {
        return err(annotations.error);
    }
    return ok({
        name: name.value,
        url: url.value,
        viewport: viewport.value,
        mocks: mocks.value,
        actions: actions.value,
        crop,
        annotations: annotations.value,
    });
}

//
// Checks a parsed shots file and returns it with every default filled in, or the first problem
// found. Shot names must be unique, because each one names an output file.
//
export function parseShotsFile(value: unknown): Result<IShotsFile, IShotsFileError> {
    if (!isRecord(value)) {
        return shotsFileError("(top level)", "Must be an object with outputDir and shots.");
    }
    const keys = checkKeys(value, ["outputDir", "shots"], "");
    if (!keys.ok) {
        return err(keys.error);
    }
    const outputDir = readString(value, "outputDir", "");
    if (!outputDir.ok) {
        return err(outputDir.error);
    }
    if (!Array.isArray(value.shots)) {
        return shotsFileError("shots", "Must be an array.");
    }
    if (value.shots.length === 0) {
        return shotsFileError("shots", "Must hold at least one shot.");
    }
    const shots = parseEach(value.shots, "shots", parseShot);
    if (!shots.ok) {
        return err(shots.error);
    }
    const names = new Set<string>();
    for (const [index, shot] of shots.value.entries()) {
        if (names.has(shot.name)) {
            return shotsFileError(`shots[${index}].name`, `Another shot is already named ${shot.name}.`);
        }
        names.add(shot.name);
    }
    assert(names.size === shots.value.length);
    return ok({
        outputDir: outputDir.value,
        shots: shots.value,
    });
}
