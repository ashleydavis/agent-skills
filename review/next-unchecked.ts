// Command line entry for the next unchecked item. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runNext } from "./review-system.ts";

process.exit(runNext(createRealEnvironment()));
