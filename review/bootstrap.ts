// Command line entry for bootstrapping the review system. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runBootstrap } from "./review-system.ts";

const env = createRealEnvironment();
process.exit(runBootstrap(env, env.argv()));
