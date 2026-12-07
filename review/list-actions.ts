// Command line entry for listing pending actions. The logic is in review-system.ts.
import { createRealEnvironment } from "./environment.ts";
import { runListActions } from "./review-system.ts";

const env = createRealEnvironment();
process.exit(runListActions(env, env.argv()));
