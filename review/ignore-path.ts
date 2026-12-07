// Command line entry for the ignore list. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runIgnore } from "./review-system.ts";

const env = createRealEnvironment();
process.exit(runIgnore(env, env.argv()));
