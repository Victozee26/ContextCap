/**
 * Command runner.
 *
 * Spawns an arbitrary shell command, captures stdout/stderr faithfully, and
 * preserves the REAL exit code of the wrapped command. Pipe-related exit-code
 * loss is the single most common bug in tools like this, so:
 *
 *   - we spawn with `shell: true` and read the `exit` event (NOT `close` on a
 *     piped stream, which can mask the real code);
 *   - if the process is killed by a signal we map it to the conventional
 *     128+signal form so callers see a non-zero code either way;
 *   - the engine's own process exit mirrors this code (see cli.ts).
 */

import { spawn } from "node:child_process";
import { createWriteStream, type WriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export interface RunOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  /** Max bytes to buffer in memory per stream. Excess still hits the log file. */
  maxBufferBytes?: number;
}

export interface RunResult {
  /** The command string, exactly as passed. */
  command: string;
  /** Real exit code of the wrapped command. 128+signal if killed by a signal. */
  exitCode: number;
  /** Absolute path to the full log file. */
  logFile: string;
  /** Captured stdout (capped at maxBufferBytes). */
  stdout: string;
  /** Captured stderr (capped at maxBufferBytes). */
  stderr: string;
  /** True if either buffer was truncated to stay within the cap. */
  bufferTruncated: boolean;
}

const DEFAULT_MAX_BUFFER = 2 * 1024 * 1024; // 2 MiB per stream

/**
 * Run `command` through a shell, streaming combined output to `logFile` and
 * buffering stdout/stderr separately for the summarizer.
 */
export function runCommand(
  command: string,
  logFile: string,
  opts: RunOptions = {}
): Promise<RunResult> {
  return new Promise((resolveP, rejectP) => {
    const maxBuf = opts.maxBufferBytes ?? DEFAULT_MAX_BUFFER;
    const cwd = opts.cwd ?? process.cwd();
    const env = opts.env ?? process.env;

    mkdir(dirname(logFile), { recursive: true })
      .then(() => {
        const logStream: WriteStream = createWriteStream(logFile, { flags: "w" });
        logStream.on("error", rejectP);

        let stdoutBuf = "";
        let stderrBuf = "";
        let stdoutCapped = false;
        let stderrCapped = false;

        const append = (buf: Buffer, target: "stdout" | "stderr") => {
          const chunk = buf.toString("utf8");
          logStream.write(buf);
          if (target === "stdout") {
            if (!stdoutCapped) {
              const remaining = maxBuf - Buffer.byteLength(stdoutBuf, "utf8");
              if (chunk.length <= remaining) {
                stdoutBuf += chunk;
              } else {
                stdoutBuf += chunk.slice(0, remaining);
                stdoutCapped = true;
              }
            }
          } else {
            if (!stderrCapped) {
              const remaining = maxBuf - Buffer.byteLength(stderrBuf, "utf8");
              if (chunk.length <= remaining) {
                stderrBuf += chunk;
              } else {
                stderrBuf += chunk.slice(0, remaining);
                stderrCapped = true;
              }
            }
          }
        };

        const child = spawn(command, {
          shell: true,
          cwd,
          env,
          stdio: ["ignore", "pipe", "pipe"],
        });

        child.stdout?.on("data", (b: Buffer) => append(b, "stdout"));
        child.stderr?.on("data", (b: Buffer) => append(b, "stderr"));

        child.on("error", (err) => {
          logStream.end(() => rejectP(err));
        });

        child.on("exit", (code, signal) => {
          // `exit` fires when no stream piping masks the real status.
          const exitCode =
            code !== null
              ? code
              : signal
                ? 128 + signalNumber(signal)
                : 1;

          logStream.end(() => {
            resolveP({
              command,
              exitCode,
              logFile,
              stdout: stdoutBuf,
              stderr: stderrBuf,
              bufferTruncated: stdoutCapped || stderrCapped,
            });
          });
        });
      })
      .catch(rejectP);
  });
}

function signalNumber(signal: string): number {
  // Conventional Unix signal->number mapping for the 128+n form.
  const map: Record<string, number> = {
    SIGHUP: 1,
    SIGINT: 2,
    SIGQUIT: 3,
    SIGILL: 4,
    SIGTRAP: 5,
    SIGABRT: 6,
    SIGBUS: 7,
    SIGFPE: 8,
    SIGKILL: 9,
    SIGSEGV: 11,
    SIGTERM: 15,
  };
  return map[signal] ?? 0;
}
