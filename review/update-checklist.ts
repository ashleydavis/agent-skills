// Command line entry for the checklist update. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runUpdate } from "./review-system.ts";

process.exit(runUpdate(createRealEnvironment()));
