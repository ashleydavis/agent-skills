// Command line entry for showing a review item. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runShow } from "./review-system.ts";

const env = createRealEnvironment();
process.exit(runShow(env, env.argv()[0]));
