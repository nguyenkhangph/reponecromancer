/**
 * Mutation check for the codemod engine.
 *
 * For every rule id in RULES, delegates to sabotageRule() from lib/sabotage.ts
 * so the CLI and the browser cannot drift apart. A rule whose sabotage nobody
 * notices is a surviving mutant and fails the run.
 *
 *   npm run check:mutants
 *   npm run check:mutants -- --log     # also writes docs/mutation-runs/<date>.log
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { RULES } from "../engine/codemods.js";
import { FIXTURES } from "../engine/fixtures.js";
import { sabotageRule } from "../lib/sabotage.js";

const ROOT = resolve(import.meta.dirname, "..");
const lines: string[] = [];
const out = (s: string) => {
  lines.push(s);
  console.log(s);
};

const ids = Object.keys(RULES);
let killed = 0;
let killedByOutput = 0;
let editing = 0;
const survivors: string[] = [];
const baselineBroken: string[] = [];

out(`RepoNecromancer mutation check — ${new Date().toISOString()} — node ${process.version}`);
out(`${ids.length} rules in engine/codemods.ts RULES`);
out("");

for (const id of ids) {
  const f = FIXTURES[id];
  if (!f) {
    survivors.push(id);
    out(`SURVIVED  ${id.padEnd(28)} no fixture`);
    continue;
  }

  const r = sabotageRule(id);

  if (r.healthyProblems.length) {
    baselineBroken.push(id);
    out(`BROKEN    ${id.padEnd(28)} fixture fails without sabotage: ${r.healthyProblems.join("; ")}`);
    continue;
  }

  if (!r.flagOnly) editing++;

  if (r.mutantProblems.length) {
    killed++;
    if (r.outputOnlyProblems.length) killedByOutput++;
    const how = r.flagOnly
      ? "finding disappeared (flag-only rule)"
      : r.outputOnlyProblems.length
        ? `code check: ${r.outputOnlyProblems[0]}`
        : "finding check only";
    out(`KILLED    ${id.padEnd(28)} ${how}`);
  } else {
    survivors.push(id);
    out(`SURVIVED  ${id.padEnd(28)} sabotage went unnoticed`);
  }
}

out("");
out(`mutants killed: ${killed}/${ids.length}`);
out(`code-editing rules caught by output assertions alone: ${killedByOutput}/${editing}`);
if (baselineBroken.length) out(`fixtures broken before sabotage: ${baselineBroken.join(", ")}`);
if (survivors.length) out(`surviving mutants: ${survivors.join(", ")}`);

if (process.argv.includes("--log")) {
  const dir = join(ROOT, "docs", "mutation-runs");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date().toISOString().slice(0, 10)}.log`);
  writeFileSync(file, lines.join("\n") + "\n");
  console.log(`\nlog written to ${file}`);
}

process.exit(survivors.length || baselineBroken.length ? 1 : 0);
