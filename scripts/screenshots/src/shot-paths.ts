//
// Works out the URL a shot loads and the PNG path it writes, both relative to the shots file, so a
// shots file can be run from any directory.
//

import { strict as assert } from "node:assert";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

//
// Returns the URL to load for a shot. A URL with a scheme, such as `http:` or `file:`, is used as
// written. Anything else is a path relative to the shots file's directory, opened as a local file.
//
export function shotUrl(url: string, shotsDir: string): string {
    assert(url.length > 0);
    assert(isAbsolute(shotsDir));
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
        return url;
    }
    else {
        return pathToFileURL(resolve(shotsDir, url)).href;
    }
}

//
// Returns the absolute directory the PNG files go in, given the outputDir field of the shots file.
//
export function outputDirPath(outputDir: string, shotsDir: string): string {
    assert(outputDir.length > 0);
    assert(isAbsolute(shotsDir));
    return resolve(shotsDir, outputDir);
}

//
// Returns the PNG path for a shot: `<name>.png`, or `<name>.plain.png` for a screenshot without
// annotations, so a plain run never overwrites the annotated files.
//
export function screenshotPath(outputDir: string, name: string, plain: boolean): string {
    assert(isAbsolute(outputDir));
    assert(name.length > 0);
    if (plain) {
        return join(outputDir, `${name}.plain.png`);
    }
    else {
        return join(outputDir, `${name}.png`);
    }
}
