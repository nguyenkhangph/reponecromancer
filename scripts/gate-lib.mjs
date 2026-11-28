// Shared helpers for the Kiro gate hooks (stop-gate, pre-push-gate).
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function scripts() {
  return JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts ?? {};
}

/** `npm run <script>`; on Windows npm is npm.cmd, so go through the shell with a fixed string. */
export function npmRun(script, timeoutMs) {
  const win = process.platform === "win32";
  const args = ["run", script, "--silent"];
  return spawnSync(win ? ["npm", ...args].join(" ") : "npm", win ? [] : args, {
    cwd: root,
    encoding: "utf8",
    timeout: timeoutMs,
    shell: win,
    env: { ...process.env, CI: "1", FORCE_COLOR: "0" },
  });
}

export function writeAll(text) {
  const buf = Buffer.from(text);
  let off = 0;
  while (off < buf.length) {
    try {
      off += writeSync(1, buf, off, buf.length - off);
    } catch (e) {
      if (e && e.code === "EAGAIN") continue;
      throw e;
    }
  }
}

/**
 * Read the hook event Kiro pipes on stdin. Returns "" when nothing arrives
 * (a terminal, or a hand-run script with no pipe) within `waitMs`.
 */
export async function readEvent(waitMs = 1500) {
  if (process.stdin.isTTY) return "";
  return new Promise((done) => {
    let raw = "";
    const finish = () => {
      clearTimeout(timer);
      process.stdin.removeAllListeners();
      process.stdin.pause();
      done(raw);
    };
    const timer = setTimeout(finish, waitMs);
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (raw += c));
    process.stdin.on("end", finish);
    process.stdin.on("error", finish);
  });
}

/** Where the run came from: a Kiro hook event on stdin, or a hand/agent shell run without one. */
export function describeSource(raw) {
  if (!raw.trim()) return "no hook event on stdin (run by hand or by the agent's shell)";
  try {
    const e = JSON.parse(raw);
    const name = e.hook_event_name ?? e.hookEventName ?? e.event ?? e.trigger;
    return `hook event on stdin${name ? ` (${name})` : ""}, keys: ${Object.keys(e).slice(0, 8).join(",")}`;
  } catch {
    return `non-JSON input on stdin (${raw.length} bytes)`;
  }
}

/** One line per gate run in docs/gate-runs.log, so "observed" can be checked later. */
export function logGate(gate, source, result, detail = "") {
  const line = [new Date().toISOString(), gate, result, source, detail].filter(Boolean).join(" | ");
  try {
    appendFileSync(join(root, "docs", "gate-runs.log"), line + "\n");
  } catch {
    /* logging must never change the gate's decision */
  }
}
