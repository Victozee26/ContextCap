/**
 * @contextcap/core — public API.
 *
 * Layer 1 of the three-layer architecture. Zero knowledge of any AI agent.
 */

export { runAction, type RunActionOptions, type RunActionOutput } from "./commands/run.js";
export { queryAction, type QueryActionOptions, type QueryActionResult } from "./commands/query.js";
export { rotateAction, type RotateActionOptions } from "./commands/rotate.js";

export { runCommand, type RunResult, type RunOptions } from "./engine/runner.js";
export { summarize, type SummarizeInput } from "./engine/summarizer.js";
export { rotateLogs, type RotationResult } from "./engine/rotator.js";
export { searchLog, type QueryResult, type QueryMatch, type SearchOptions } from "./query/search.js";
export { resolveLogId, SandboxViolation, type SandboxError } from "./query/sandbox.js";
export { loadAdapter, loadGeneric } from "./adapters/loader.js";
export type {
  AdapterDefinition,
  AdapterPattern,
  AdapterOptions,
  CompiledAdapter,
  CompiledPattern,
} from "./adapters/types.js";

export {
  OUTPUT_CONTRACT_VERSION,
  type SummaryContract,
  formatSummaryText,
} from "./output/contract.js";

export {
  resolveConfig,
  type CoreConfig,
  DEFAULT_LOG_DIR_NAME,
  DEFAULT_ROTATION_HOURS,
  DEFAULT_MAX_FAILURE_EXCERPTS,
  DEFAULT_QUERY_CONTEXT_LINES,
} from "./config/defaults.js";

export {
  buildLogFilePath,
  listLogFiles,
  newestLogFile,
} from "./config/paths.js";

export { readMeta, readLogContent, type LogMeta } from "./engine/logger.js";
