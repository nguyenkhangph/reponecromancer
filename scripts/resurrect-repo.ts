/**
 * Hall of the Risen: resurrect a REAL public GitHub repo and verify it for real.
 *
 *   npx tsx scripts/resurrect-repo.ts owner/name[@ref] [owner/name[@ref] ...]
 *
 * For each repo: shallow-clone it, run the engine, build the legacy tree
 * (original + generated suite) and the resurrected tree (patched on disk, so
 * binary files survive), `npm install` both on the current Node, run the same
 * generated suite on both, run the resurrected tree's own `npm test` as an
 * extra check, and write a receipt to data/risen/<owner>--<repo>.json.
 * In GitHub Actions the receipt records the run URL.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { ENGINE_VERSION, npmRegistry, resurrect } from "../engine/index";
import { parseRepoInput } from "../engine/github";
import type { NecropsyReport, VerifyRecord } from "../engine/types";
import { ROOT, fmtRun, loadDir, verifyTrees } from "./verify-lib";

export interface RisenRecord {
  id: string;
  owner: string;
  repo: string;
  ref: string;
  sha: string;
  htmlUrl: string;
  description: string | null;
  license: string | null;
  engineVersion: string;
  node: string;
  verifiedAt: string;
  ciRunUrl: string | null;
  report: NecropsyReport;
  verify: VerifyRecord;
  /** Result of running the original `npm test` on the legacy (before) tree. null when the
   *  legacy tree did not install or the original package.json has no real test script. */
  legacyOwnTest: { command: string; ok: boolean; log: string } | null;
  /** Result of running `npm test` on the resurrected (after) tree.
   *  `original` is true when the resurrected scripts.test starts with the original command. */
  ownTest: { command: string; ok: boolean; log: string; original: boolean } | null;
  green: boolean;
  notes: string[];
}

const OUT = join(ROOT, "data", "risen");

function sh(cmd: string, args: string[], cwd: string, timeoutMs = 300_000) {
  // never let git wait for credentials on a missing/private repo
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", timeout: timeoutMs, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  return { ok: r.status === 0, out: (r.stdout ?? "") + (r.stderr ?? "") };
}

async function resurrectOne(spec: string): Promise<RisenRecord | null> {
  const local = existsSync(spec);
  const [repoPart, ref] = local ? [spec, undefined] : spec.split("@");
  const parsed = local ? { owner: "local", repo: spec.split(/[\\/]/).filter(Boolean).pop()! } : parseRepoInput(repoPart);
  if (!parsed) {
    console.error(`✗ not a repo: ${spec}`);
    return null;
  }
  const { owner, repo } = parsed;
  const id = `${owner}--${repo}`.toLowerCase();
  const work = join(tmpdir(), "necro-risen", id);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const clone = join(work, "clone");
  const url = `https://github.com/${owner}/${repo}.git`;
  console.log(`\n⛏  exhuming ${owner}/${repo}${ref ? "@" + ref : ""}`);
  if (local) cpSync(spec, clone, { recursive: true, filter: (p) => !p.includes("node_modules") });
  const c = local ? { ok: true, out: "" } : ref ? sh("git", ["clone", "--quiet", url, clone], work) : sh("git", ["clone", "--quiet", "--depth", "1", url, clone], work);
  if (!c.ok) {
    console.error(`✗ clone failed: ${c.out.slice(-400)}`);
    return null;
  }
  if (ref && !sh("git", ["checkout", "--quiet", ref], clone).ok) {
    console.error(`✗ cannot check out ${ref}`);
    return null;
  }
  const sha = local ? "local" : sh("git", ["rev-parse", "HEAD"], clone).out.trim();
  rmSync(join(clone, ".git"), { recursive: true, force: true });

  const notes: string[] = [];
  const files = loadDir(clone);
  if (!files["package.json"]) {
    console.error("✗ no package.json at the root");
    return null;
  }
  const pkg = JSON.parse(files["package.json"]);
  const report = await resurrect(files, { registry: npmRegistry() });
  const testFiles = report.tests.map((t) => t.path);
  if (!testFiles.length) notes.push("The engine found nothing to generate characterization tests from.");

  // legacy tree: untouched clone + generated suite
  const beforeDir = join(work, "before");
  const afterDir = join(work, "after");
  cpSync(clone, beforeDir, { recursive: true });
  for (const t of report.tests) {
    mkdirSync(dirname(join(beforeDir, t.path)), { recursive: true });
    writeFileSync(join(beforeDir, t.path), t.content);
  }
  // resurrected tree: clone + patches applied on disk
  cpSync(clone, afterDir, { recursive: true });
  for (const p of report.patches) {
    const full = join(afterDir, p.path);
    if (p.kind === "deleted") rmSync(full, { force: true });
    else {
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, p.after ?? "");
    }
  }

  const verify = verifyTrees({ beforeDir, afterDir, testFiles, checks: [] });

  // Run the ORIGINAL scripts.test on the legacy tree so the receipt can prove
  // the author's suite went red → green.  We catch all errors so a hanging or
  // crashing legacy suite never aborts the receipt.
  let legacyOwnTest: RisenRecord["legacyOwnTest"] = null;
  const originalTestCmd: string | undefined = pkg.scripts?.test;
  const hasRealTestCmd =
    typeof originalTestCmd === "string" &&
    !/no test specified/.test(originalTestCmd.trim());
  if (verify.before.install.ok && hasRealTestCmd) {
    try {
      const r = spawnSync("npm", ["test", "--silent"], {
        cwd: beforeDir,
        encoding: "utf8",
        timeout: 300_000,
        env: { ...process.env, CI: "1", NODE_ENV: "test" },
      });
      const raw = ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\x1b\[[0-9;]*m/g, "");
      const log = raw.length > 4000 ? "…" + raw.slice(-4000) : raw;
      legacyOwnTest = {
        command: `npm test → ${originalTestCmd!.trim()}`,
        ok: r.status === 0,
        log,
      };
    } catch (err) {
      legacyOwnTest = {
        command: `npm test → ${originalTestCmd!.trim()}`,
        ok: false,
        log: `Error running legacy npm test: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  // The resurrected tree's own `npm test` (legacy suite + generated suite), informational
  let ownTest: RisenRecord["ownTest"] = null;
  const afterPkg = JSON.parse(readFileSync(join(afterDir, "package.json"), "utf8"));
  if (verify.after.install.ok && afterPkg.scripts?.test) {
    const r = spawnSync("npm", ["test", "--silent"], { cwd: afterDir, encoding: "utf8", timeout: 300_000, env: { ...process.env, CI: "1", NODE_ENV: "test" } });
    const raw = ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\x1b\[[0-9;]*m/g, "");
    const log = raw.length > 4000 ? "…" + raw.slice(-4000) : raw;
    // original: true when the resurrected scripts.test still starts with the original command.
    // The engine appends "&& node --test …" to the original, so startsWith is the right predicate.
    const original =
      hasRealTestCmd &&
      typeof afterPkg.scripts.test === "string" &&
      afterPkg.scripts.test.trim().startsWith(originalTestCmd!.trim());
    ownTest = {
      command: `npm test → ${afterPkg.scripts.test}`,
      ok: r.status === 0,
      log,
      original,
    };
  }

  const a = verify.after;
  const green = a.install.ok && a.tests.fail === 0 && a.tests.pass > 0;
  const server = process.env.GITHUB_SERVER_URL;
  const ciRunUrl = server && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID ? `${server}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null;
  if (!ciRunUrl) notes.push("Verified outside GitHub Actions (no CI run URL).");
  const licenseFile = Object.keys(files).find((f) => /^(LICEN[CS]E|COPYING)(\.|$)/i.test(f));
  const record: RisenRecord = {
    id,
    owner,
    repo,
    ref: ref ?? "HEAD",
    sha,
    htmlUrl: `https://github.com/${owner}/${repo}/tree/${sha}`,
    description: pkg.description ?? null,
    license: typeof pkg.license === "string" ? pkg.license : licenseFile ? `see ${licenseFile}` : null,
    engineVersion: ENGINE_VERSION,
    node: process.version,
    verifiedAt: verify.verifiedAt,
    ciRunUrl,
    report,
    verify,
    legacyOwnTest,
    ownTest,
    green,
    notes,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${id}.json`), JSON.stringify(record));
  const legacyLabel = legacyOwnTest ? (legacyOwnTest.ok ? "ok" : "FAILED") : "n/a";
  const ownLabel = ownTest ? (ownTest.ok ? (ownTest.original ? "ok (original)" : "ok (generated)") : (ownTest.original ? "FAILED (original)" : "FAILED (generated)")) : "n/a";
  console.log(`   before: ${fmtRun(verify.before)}\n   after:  ${fmtRun(verify.after)}\n   own suite before: ${legacyLabel}\n   own suite after:  ${ownLabel}\n   → ${green ? "RISEN" : "still dead"}  (data/risen/${id}.json)`);
  return record;
}

const specs = process.argv.slice(2).flatMap((a) => a.split(/[\s,]+/)).filter(Boolean);
if (!specs.length) {
  console.log("usage: tsx scripts/resurrect-repo.ts owner/name[@ref] ...");
  process.exit(1);
}
const results = [];
for (const s of specs) results.push(await resurrectOne(s));
const risen = results.filter((r) => r?.green).length;
console.log(`\n${risen}/${specs.length} risen.`);
if (existsSync(OUT)) console.log(`receipts in ${OUT}`);
