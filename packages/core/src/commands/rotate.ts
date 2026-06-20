/**
 * `rotate` command logic — reusable by both the CLI and the future HTTP server.
 */

import { resolveConfig, type CoreConfig } from "../config/defaults.js";
import { rotateLogs, type RotationResult } from "../engine/rotator.js";

export interface RotateActionOptions {
  config?: Partial<CoreConfig>;
  maxAgeHours?: number;
}

export async function rotateAction(
  opts: RotateActionOptions = {}
): Promise<RotationResult> {
  const cfg = resolveConfig(opts.config);
  const maxAge = opts.maxAgeHours ?? cfg.rotationHours;
  return rotateLogs(cfg.logDir, maxAge);
}
