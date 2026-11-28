/**
 * Runs the full resurrection on every bundled specimen and *actually verifies*
 * it: installs the legacy tree and the resurrected tree on the current Node,
 * runs the generated regression suite against both, plus lint/build checks,
 * and writes the evidence to data/presets/<id>.json for the web lab.
 *
 *   npm run necro:verify            # all presets
 *   npm run necro:verify -- ghost-todo-api
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { applyPatches, npmRegistry, resurrect } from "../engine/index";
import type { FileMap, NecropsyReport } from "../engine/types";
import { ROOT, fmtRun, loadDir, verifyTrees, writeTree } from "./verify-lib";

const PRESETS = join(ROOT, "presets");
const OUT = join(ROOT, "data", "presets");

async function verifyPreset(id: string) {
  const files = loadDir(join(PRESETS, id));
  const report: NecropsyReport = await resurrect(files, { registry: npmRegistry() });
  const testFiles = report.tests.map((t) => t.path);
  const work = join(tmpdir(), "necro-verify", id);

  // BEFORE: legacy tree + the generated suite (characterization on the corpse)
  const before: FileMap = { ...files };
  for (const t of report.tests) before[t.path] = t.content;
  writeTree(join(work, "before"), before);
  // AFTER: resurrected tree
  const after = applyPatches(files, report);
  writeTree(join(work, "after"), after);

  const pkg = JSON.parse(after["package.json"]);
  const checks = [
    ...(pkg.scripts?.lint ? [{ name: "lint", script: "lint" }] : []),
    ...(pkg.scripts?.build ? [{ name: "build", script: "build" }] : []),
  ];
  console.log(`\n⚰  ${id}: verifying legacy tree, then the resurrected tree…`);
  const verify = verifyTrees({ beforeDir: join(work, "before"), afterDir: join(work, "after"), testFiles, checks });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${id}.json`), JSON.stringify({ files, report, verify }));
  console.log(`   before: ${fmtRun(verify.before)}\n   after:  ${fmtRun(verify.after)}\n   pulse:  ${report.vitals.pulseBefore}% → ${report.vitals.pulseAfter}%`);
  const a = verify.after;
  return a.install.ok && a.tests.fail === 0 && a.tests.pass > 0 && a.checks.every((c) => c.ok);
}

const only = process.argv.slice(2);
const ids = readdirSync(PRESETS).filter((d) => statSync(join(PRESETS, d)).isDirectory() && (!only.length || only.includes(d)));
let allGreen = true;
for (const id of ids) allGreen = (await verifyPreset(id)) && allGreen;
console.log(allGreen ? "\n🟢 every specimen has a pulse." : "\n🔴 some specimens are still dead — see above.");
process.exit(allGreen ? 0 : 1);
