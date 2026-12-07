// Reads the review system's settings from <repo>/docs/review/config.json.

import { join } from "node:path";
import { IEnvironment } from "./environment.ts";

export interface IReviewConfig {
    ignore?: string[];
}

export function reviewDirOf(rootDir: string): string {
    return join(rootDir, "docs/review");
}

export function configPathOf(rootDir: string): string {
    return join(reviewDirOf(rootDir), "config.json");
}

export function readReviewConfig(rootDir: string, env: IEnvironment): IReviewConfig {
    const configPath = configPathOf(rootDir);
    if (!env.exists(configPath)) {
        throw new Error(`The review system is not set up in ${rootDir}. Run /review:bootstrap first.`);
    }
    return JSON.parse(env.readFile(configPath)) as IReviewConfig;
}
