// Shared helpers for the Kiro gate hooks (stop-gate, pre-push-gate).
import { spawnSync } from "node:child_process";
import { readFileSync, writeSync } from "node:fs";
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
