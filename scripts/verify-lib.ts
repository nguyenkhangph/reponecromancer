/** Shared verification helpers: used by verify-presets.ts and resurrect-repo.ts. */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { SNAPSHOT_FILE, SNAPSHOT_DIR } from "../engine/testgen";
import type { FileMap, RunResult, TestCaseResult, VerifyRecord } from "../engine/types";

export const ROOT = resolve(import.meta.dirname, "..");
// file:// URL so the reporter also loads on Windows (D:\ paths are not valid ESM specifiers)
const REPORTER = pathToFileURL(join(ROOT, "scripts", "json-reporter.mjs")).href;

export function loadDir(dir: string): FileMap {
  const out: FileMap = {};
  const rec = (d: string) => {
    for (const f of readdirSync(d)) {
      if (f === "node_modules") continue;
      const p = join(d, f);
      if (statSync(p).isDirectory()) rec(p);
      else out[relative(dir, p).split("\\").join("/")] = readFileSync(p, "utf8");
    }
  };
  rec(dir);
  return out;
}

export function writeTree(dir: string, files: FileMap) {
  rmSync(dir, { recursive: true, force: true });
  for (const [p, c] of Object.entries(files)) {
    const full = join(dir, p);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, c);
  }
}

export function tail(s: string, n = 6000) {
  s = s.replace(/\x1b\[[0-9;]*m/g, "");
  return s.length > n ? "…" + s.slice(-n) : s;
}

export function run(cmd: string, args: string[], cwd: string, timeoutMs: number) {
  const t0 = Date.now();
  // npm is npm.cmd on Windows: run it through the shell there, as one command
  // string (args are fixed constants, never user input) to avoid DEP0190.
  const win = process.platform === "win32";
  const r = spawnSync(win ? [cmd, ...args].join(" ") : cmd, win ? [] : args, { cwd, encoding: "utf8", timeout: timeoutMs, shell: win, env: { ...process.env, NODE_ENV: "test", CI: "1", npm_config_update_notifier: "false" } });
  const timedOut = r.error && (r.error as any).code === "ETIMEDOUT";
  return { ok: r.status === 0, status: r.status, out: (r.stdout ?? "") + (r.stderr ?? "") + (timedOut ? `\n[necro] timed out after ${timeoutMs / 1000}s` : r.error ? `\n[necro] ${r.error.message}` : ""), ms: Date.now() - t0 };
}

export function runTree(dir: string, testFiles: string[], checks: Array<{ name: string; script: string }>, extraEnv: Record<string, string> = {}): RunResult {
  const install = run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], dir, Number(process.env.NECRO_INSTALL_TIMEOUT_MS ?? 240_000));
  const jsonl = join(dir, ".necro-results.jsonl");
  const t0 = Date.now();
  const t = spawnSync(process.execPath, ["--test", "--test-reporter=spec", "--test-reporter-destination=stdout", `--test-reporter=${REPORTER}`, `--test-reporter-destination=${jsonl}`, ...testFiles], {
    cwd: dir,
    encoding: "utf8",
    timeout: 120_000,
    env: { ...process.env, NODE_ENV: "test", FORCE_COLOR: "0", ...extraEnv },
  });
  const cases: TestCaseResult[] = existsSync(jsonl)
    ? readFileSync(jsonl, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
    : [];
  const resultChecks = checks.map((c) => {
    const r = run("npm", ["run", c.script, "--silent"], dir, 120_000);
    return { name: c.name, command: `npm run ${c.script}`, ok: r.ok, log: tail(r.out, 3000) };
  });
  return {
    install: { ok: install.ok, durationMs: install.ms, log: tail(install.out) || "(no output)" },
    tests: {
      pass: cases.filter((c) => c.ok).length,
      fail: cases.filter((c) => !c.ok).length,
      cases,
      log: tail((t.stdout ?? "") + (t.stderr ?? "")),
      durationMs: Date.now() - t0,
    },
    checks: resultChecks,
  };
}


/**
 * Run the same generated suite on both trees. The legacy tree records the
 * golden master (NECRO_RECORD=1); the resurrected tree is compared against it.
 */
export function verifyTrees(opts: { beforeDir: string; afterDir: string; testFiles: string[]; checks: Array<{ name: string; script: string }> }): VerifyRecord {
  const beforeRun = runTree(opts.beforeDir, opts.testFiles, [], { NECRO_RECORD: "1" });
  const beforeSnap = join(opts.beforeDir, SNAPSHOT_FILE);
  if (beforeRun.install.ok && existsSync(beforeSnap)) {
    mkdirSync(join(opts.afterDir, SNAPSHOT_DIR), { recursive: true });
    copyFileSync(beforeSnap, join(opts.afterDir, SNAPSHOT_FILE));
  }
  const afterRun = runTree(opts.afterDir, opts.testFiles, opts.checks);
  const npmV = run("npm", ["--version"], opts.afterDir, 20_000).out.trim();
  return { node: process.version, npm: npmV, verifiedAt: new Date().toISOString(), before: beforeRun, after: afterRun };
}

export function fmtRun(r: RunResult) {
  return `install ${r.install.ok ? "ok" : "FAILED"} · tests ${r.tests.pass}/${r.tests.pass + r.tests.fail}${r.checks.length ? " · " + r.checks.map((c) => `${c.name} ${c.ok ? "ok" : "FAILED"}`).join(" · ") : ""}`;
}
