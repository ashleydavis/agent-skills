//
// Runs the screenshot tool from the command line: reads the shots file, starts Chrome, takes every
// shot and writes one PNG per shot. Exits with 0 when every shot was written, 1 when any shot
// failed and 2 when the command line or the shots file is wrong.
//

import { strict as assert } from "node:assert";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import puppeteer, { type Browser } from "puppeteer-core";

import { parseArguments, USAGE } from "./arguments";
import { captureShot } from "./capture";
import { errorMessage } from "./lib/error-message";
import { parseShotsFile, type IShotsFile } from "./shots-file";
import { outputDirPath, screenshotPath, shotUrl } from "./shot-paths";

//
// Reads and checks the shots file at path. Prints the problem and returns undefined when the file
// cannot be read, is not JSON or is not a valid shots file.
//
export async function readShotsFile(path: string): Promise<IShotsFile | undefined> {
    assert(path.length > 0);
    let text: string;
    try {
        text = await readFile(path, {
            encoding: "utf8",
        });
    }
    catch (error) {
        process.stderr.write(`Cannot read the shots file ${path}: ${errorMessage(error)}\n`);
        return undefined;
    }
    let json: unknown;
    try {
        json = JSON.parse(text);
    }
    catch (error) {
        process.stderr.write(`The shots file ${path} is not valid JSON: ${errorMessage(error)}\n`);
        return undefined;
    }
    const shotsFile = parseShotsFile(json);
    if (!shotsFile.ok) {
        process.stderr.write(`The shots file ${path} is invalid at ${shotsFile.error.path}: ${shotsFile.error.reason}\n`);
        return undefined;
    }
    assert(shotsFile.value.shots.length > 0);
    return shotsFile.value;
}

//
// Starts headless Chrome. Prints the problem and returns undefined when Chrome cannot start.
//
export async function launchBrowser(chromePath: string): Promise<Browser | undefined> {
    assert(chromePath.length > 0);
    try {
        return await puppeteer.launch({
            executablePath: chromePath,
            headless: true,

            //
            // Hidden scrollbars keep screenshots the same on machines with different scrollbar
            // settings.
            //
            args: [
                "--hide-scrollbars",
            ],
        });
    }
    catch (error) {
        process.stderr.write(`Cannot start Chrome at ${chromePath}: ${errorMessage(error)}\nGive the path of a Chrome binary with --chrome.\n`);
        return undefined;
    }
}

//
// Takes every shot in the shots file with one browser and writes each PNG. Prints one line per
// shot, prefixed with the shot's name. Returns the number of shots that failed.
//
export async function takeShots(browser: Browser, shotsFile: IShotsFile, options: {
    shotsDir: string;
    plain: boolean;
}): Promise<number> {
    assert(shotsFile.shots.length > 0);
    const outputDir = outputDirPath(shotsFile.outputDir, options.shotsDir);
    await mkdir(outputDir, {
        recursive: true,
    });
    let failureCount = 0;
    for (const shot of shotsFile.shots) {
        const image = await captureShot(browser, shot, {
            url: shotUrl(shot.url, options.shotsDir),
            plain: options.plain,
        });
        if (image.ok) {
            const path = screenshotPath(outputDir, shot.name, options.plain);
            await writeFile(path, image.value);
            process.stdout.write(`[${shot.name}] Wrote ${path}.\n`);
        }
        else {
            process.stderr.write(`[${shot.name}] ${image.error.reason}\n`);
            failureCount += 1;
        }
    }
    assert(failureCount <= shotsFile.shots.length);
    return failureCount;
}

//
// Runs the tool with the given arguments and returns the exit code.
//
export async function main(argv: string[]): Promise<number> {
    const parsed = parseArguments(argv);
    if (!parsed.ok) {
        process.stderr.write(`${parsed.error.reason}\n\n${USAGE}`);
        return 2;
    }
    if (parsed.value.help) {
        process.stdout.write(USAGE);
        return 0;
    }
    const shotsPath = resolve(parsed.value.shotsFile);
    const shotsFile = await readShotsFile(shotsPath);
    if (shotsFile === undefined) {
        return 2;
    }
    const browser = await launchBrowser(parsed.value.chromePath);
    if (browser === undefined) {
        return 1;
    }
    let failureCount: number;
    try {
        failureCount = await takeShots(browser, shotsFile, {
            shotsDir: dirname(shotsPath),
            plain: parsed.value.plain,
        });
    }
    finally {
        await browser.close();
    }
    if (failureCount > 0) {
        process.stderr.write(`${failureCount} of ${shotsFile.shots.length} shots failed.\n`);
        return 1;
    }
    else {
        return 0;
    }
}

main(process.argv.slice(2))
    .then(exitCode => {
        process.exit(exitCode);
    })
    .catch(error => {
        process.stderr.write(`The screenshot tool crashed: ${errorMessage(error)}\n`);
        process.exit(1);
    });
