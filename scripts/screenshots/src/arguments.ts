//
// Reads the command-line arguments of take-screenshots.ts into a checked options object.
//

import { strict as assert } from "node:assert";

import { err, ok, type Result } from "./lib/result";

//
// Holds the checked command-line arguments.
//
export interface IArguments {
    //
    // Path of the shots file to read.
    //
    shotsFile: string;

    //
    // Whether to take each screenshot without annotations.
    //
    plain: boolean;

    //
    // Path of the Chrome or Chromium binary that puppeteer starts.
    //
    chromePath: string;

    //
    // Whether the user asked for the usage text.
    //
    help: boolean;
}

//
// Reports a command line that cannot be run.
//
export interface IArgumentsError {
    //
    // Identifies the error.
    //
    name: "InvalidArguments";

    //
    // What is wrong with the command line.
    //
    reason: string;
}

//
// Path of Google Chrome on Debian and Ubuntu, where the Google package installs it.
//
export const DEFAULT_CHROME_PATH = "/usr/bin/google-chrome";

//
// Describes how to run the script, for --help and for every usage error.
//
export const USAGE = `Usage: bun src/take-screenshots.ts <shots-file> [--plain] [--chrome <path>]

Takes every screenshot listed in the shots file and writes one PNG per shot.

  <shots-file>      JSON file listing the shots.
  --plain           Take each screenshot without annotations, as <name>.plain.png.
  --chrome <path>   Chrome binary to run. Default: ${DEFAULT_CHROME_PATH}.
  -h, --help        Print this text.
`;

//
// Builds an arguments error.
//
export function argumentsError(reason: string): Result<IArguments, IArgumentsError> {
    assert(reason.length > 0);
    assert(reason.endsWith("."));
    return err({
        name: "InvalidArguments",
        reason,
    });
}

//
// Reads the arguments that follow the script path. Exactly one shots file is required unless
// --help is given.
//
export function parseArguments(argv: string[]): Result<IArguments, IArgumentsError> {
    assert(Array.isArray(argv));
    const shotsFiles: string[] = [];
    let plain = false;
    let chromePath = DEFAULT_CHROME_PATH;
    let help = false;

    //
    // Each pass reads one argument, or two for --chrome, so argv.length passes always finish.
    //
    let index = 0;
    while (index < argv.length) {
        const argument = argv[index];
        if (argument === "-h") {
            help = true;
        }
        else {
            if (argument === "--help") {
                help = true;
            }
            else {
                if (argument === "--plain") {
                    plain = true;
                }
                else {
                    if (argument === "--chrome") {
                        const value = argv[index + 1];
                        if (value === undefined) {
                            return argumentsError("--chrome needs the path of a Chrome binary.");
                        }
                        chromePath = value;
                        index += 1;
                    }
                    else {
                        if (argument.startsWith("-")) {
                            return argumentsError(`Unknown option ${argument}.`);
                        }
                        shotsFiles.push(argument);
                    }
                }
            }
        }
        index += 1;
    }
    if (help) {
        return ok({
            shotsFile: "",
            plain,
            chromePath,
            help,
        });
    }
    if (shotsFiles.length === 0) {
        return argumentsError("Give the path of a shots file.");
    }
    if (shotsFiles.length > 1) {
        return argumentsError(`Give one shots file, not ${shotsFiles.length}.`);
    }
    return ok({
        shotsFile: shotsFiles[0],
        plain,
        chromePath,
        help,
    });
}
