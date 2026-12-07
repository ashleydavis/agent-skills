// Finds the root of the git repository that contains a directory, so every
// review script works from the repository it is run in.
//
// This file is imported by the review scripts.

import { dirname, join, resolve } from "node:path";

/** The nearest directory at or above start that holds a .git entry. */
export function findRepoRoot(start: string, exists: (path: string) => boolean): string {
    const resolvedStart = resolve(start);
    let directory = resolvedStart;
    while (!exists(join(directory, ".git"))) {
        const parent = dirname(directory);
        if (parent === directory) {
            return resolvedStart;
        }
        directory = parent;
    }
    return directory;
}
