// Command line entry for clearing the skips. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runResetSkips } from "./review-system.ts";

process.exit(runResetSkips(createRealEnvironment()));
