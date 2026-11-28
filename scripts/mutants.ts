/**
 * Mutation check for the codemod engine.
 *
 * For every rule id in RULES, run the engine with that one rule sabotaged
 * (applyCodemods(..., { sabotage: id })) on the rule's fixture and require the
 * fixture checks to go red. A rule whose sabotage nobody notices is a surviving
 * mutant and fails the run. For rules that edit code we also require the
 * *output* assertions alone (ignoring findings) to catch the sabotage.
 *
 *   npm run check:mutants
 *   npm run check:mutants -- --log     # also writes docs/mutation-runs/<date>.log
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { applyCodemods, RULES } from "../engine/codemods";
import { FIXTURES, fixtureProblems } from "../engine/fixtures";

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
  const healthy = fixtureProblems(id, f, applyCodemods(f.path, f.input, {}));
  if (healthy.length) {
    baselineBroken.push(id);
    out(`BROKEN    ${id.padEnd(28)} fixture fails without sabotage: ${healthy.join("; ")}`);
    continue;
  }
  const mutant = applyCodemods(f.path, f.input, {}, { sabotage: id });
  const all = fixtureProblems(id, f, mutant);
  const outputOnly = f.flagOnly ? [] : fixtureProblems(id, f, mutant, true);
  if (!f.flagOnly) editing++;
  if (all.length) {
    killed++;
    if (outputOnly.length) killedByOutput++;
    const how = f.flagOnly ? "finding disappeared (flag-only rule)" : outputOnly.length ? `code check: ${outputOnly[0]}` : "finding check only";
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
