/**
 * Fail CI when README / DEVPOST / EVIDENCE / CLAIMS drift from the code and data.
 *   npm run check:claims
 *
 * Checks:
 * - the codemod rule count in README.md and EVIDENCE.md equals Object.keys(RULES).length
 * - every row in CLAIMS.md quotes text that really is on the cited line, has
 *   status TRUE or PARTIAL, and PARTIAL rows start their proof with "Missing:"
 * - specimen before/after numbers quoted in README.md match data/presets/*.json
 * - the Hall of the Risen count in README.md matches green receipts in data/risen
 * - docs/kiro-usage.json only claims surfaces that have files behind them
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { RULES } from "../engine/codemods";

const root = resolve(import.meta.dirname, "..");
const errors: string[] = [];
const fail = (m: string) => errors.push(m);
const read = (p: string) => readFileSync(join(root, p), "utf8");
const exists = (p: string) => existsSync(join(root, p));

for (const f of ["README.md", "DEVPOST.md", "EVIDENCE.md", "CLAIMS.md", "docs/KIRO.md", "docs/kiro-usage.json", "docs/kiro-log.md"]) {
  if (!exists(f)) fail(`missing file: ${f}`);
}
// Kiro Power: manifest fields, MCP server and skill must line up
{
  const root = "powers/reponecromancer";
  const plugin = JSON.parse(read(`${root}/plugin.json`)) as Record<string, unknown>;
  for (const k of ["name", "version", "description", "author", "keywords"]) if (!(k in plugin)) fail(`${root}/plugin.json: missing "${k}"`);
  // Kiro starts a Power's MCP server inside the Power folder, so it must run a bundle that lives there.
  const pm = JSON.parse(read(`${root}/mcp.json`)) as { mcpServers: Record<string, { command?: string; args?: string[] }> };
  const entry = pm.mcpServers.necro?.args?.[0] ?? "";
  if (pm.mcpServers.necro?.command !== "node" || !entry.startsWith("./")) fail(`${root}/mcp.json: necro must be "node ./<bundle>" inside the Power`);
  else if (!exists(`${root}/${entry.slice(2)}`)) fail(`${root}/mcp.json: ${entry} is missing — run npm run build:power`);
  if (!exists(`${root}/scripts/json-reporter.mjs`)) fail(`${root}/scripts/json-reporter.mjs missing — run npm run build:power`);
  if (!exists(`${root}/skills/resurrect-repo/SKILL.md`)) fail(`${root}: skills/resurrect-repo/SKILL.md missing`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const readme = read("README.md");
const evidence = read("EVIDENCE.md");
const ruleCount = Object.keys(RULES).length;
for (const [name, text] of [["README.md", readme], ["EVIDENCE.md", evidence]] as const) {
  if (!new RegExp(`\\b${ruleCount} (AST )?codemod rules`).test(text)) fail(`${name} does not state "${ruleCount} codemod rules"`);
  const other = [...text.matchAll(/\b(\d+) (AST )?codemod rules/g)].map((m) => Number(m[1])).filter((n) => n !== ruleCount);
  if (other.length) fail(`${name} mentions a stale rule count: ${other.join(", ")}`);
}

// specimen numbers in README's verified table
type Run = { install: { ok: boolean }; tests: { pass: number; fail: number } };
const README_LABEL: Record<string, string> = { "ghost-todo-api": "ghost-todo-api", "crypt-keeper-cli": "crypt-keeper-cli", "bower-zombie-widget": "jquery-zombie-countdown" };
for (const id of Object.keys(README_LABEL)) {
  const p = `data/presets/${id}.json`;
  if (!exists(p)) {
    fail(`missing ${p}`);
    continue;
  }
  const d = JSON.parse(read(p)) as { verify: { before: Run; after: Run } };
  const row = readme.split("\n").find((l) => l.startsWith("| `" + README_LABEL[id] + "`"));
  if (!row) {
    fail(`README.md has no verified-specimens row for ${id}`);
    continue;
  }
  const after = `${d.verify.after.tests.pass}/${d.verify.after.tests.pass + d.verify.after.tests.fail}`;
  if (!row.includes(after)) fail(`README.md row for ${id} does not show the resurrected result ${after}`);
  if (d.verify.before.install.ok) {
    const before = `${d.verify.before.tests.pass}/${d.verify.before.tests.pass + d.verify.before.tests.fail}`;
    if (!row.includes(before)) fail(`README.md row for ${id} does not show the legacy result ${before}`);
  } else if (!/install fails/.test(row)) fail(`README.md row for ${id} should say the legacy install fails`);
}

// Hall of the Risen count
const risenDir = join(root, "data", "risen");
const risen = existsSync(risenDir)
  ? readdirSync(risenDir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(risenDir, f), "utf8")) as { green: boolean; ciRunUrl: string | null; owner: string; repo: string; verify: { before: Run; after: Run } })
  : [];
// same definition as lib/risen.ts isRisen(): green after AND strictly better than before
const green = risen.filter((r) => r.green && (!r.verify.before.install.ok || r.verify.before.tests.pass < r.verify.after.tests.pass));
for (const r of green) if (!r.ciRunUrl) fail(`data/risen ${r.owner}/${r.repo} is green but has no CI run URL`);
const m = readme.match(/(\d+) real (public )?repos? (risen|resurrected)/);
if (green.length && !m) fail(`README.md does not state how many real repos are risen (${green.length})`);
if (m && Number(m[1]) !== green.length) fail(`README.md says ${m[1]} real repos risen, data/risen has ${green.length}`);

// CLAIMS.md rows
const rows = read("CLAIMS.md").split("\n").filter((l) => /^\| C\d+ \|/.test(l));
if (rows.length < 5) fail("CLAIMS.md has fewer than 5 claim rows");
const seen = new Set<string>();
for (const row of rows) {
  const cells = row.split(" | ").map((c) => c.replace(/^\|\s*|\s*\|$/g, "").trim());
  const [id, quoteCell, where, status, proof = ""] = cells;
  if (seen.has(id)) fail(`CLAIMS.md: duplicate id ${id}`);
  seen.add(id);
  if (status !== "TRUE" && status !== "PARTIAL") fail(`${id}: status must be TRUE or PARTIAL (got ${status})`);
  if (status === "PARTIAL" && !proof.startsWith("Missing:")) fail(`${id}: PARTIAL proof must start with "Missing:"`);
  const wm = where.match(/^(README\.md|DEVPOST\.md|EVIDENCE\.md):(\d+)$/);
  if (!wm) {
    fail(`${id}: "Where" must be FILE.md:line (got ${where})`);
    continue;
  }
  const quote = quoteCell.replace(/^"|"$/g, "").replace(/\\\|/g, "|");
  const line = read(wm[1]).split("\n")[Number(wm[2]) - 1] ?? "";
  if (!line.includes(quote)) fail(`${id}: quote not found on ${where}\n    quote: ${quote}\n    line:  ${line}`);
}

// Kiro surfaces
const usage = JSON.parse(read("docs/kiro-usage.json")) as { used: string[]; notUsed: string[] };
const surfaces: Record<string, string> = {
  specs: ".kiro/specs",
  steering: ".kiro/steering",
  hooks: ".kiro/hooks",
  agents: ".kiro/agents/coroner.json",
  mcp: ".kiro/settings/mcp.json",
  pbt: "engine/codemods.property.test.ts",
  powers: "powers/reponecromancer/plugin.json",
};
for (const s of [...usage.used, ...usage.notUsed]) if (!(s in surfaces)) fail(`docs/kiro-usage.json: unknown surface "${s}"`);
for (const s of usage.used) {
  if (usage.notUsed.includes(s)) fail(`docs/kiro-usage.json: "${s}" is both used and notUsed`);
  if (surfaces[s] && !exists(surfaces[s])) fail(`docs/kiro-usage.json lists ${s} as used, but ${surfaces[s]} is missing`);
}
for (const s of usage.notUsed) if (surfaces[s] && exists(surfaces[s])) fail(`docs/kiro-usage.json lists ${s} as notUsed, but ${surfaces[s]} exists`);

if (errors.length) {
  console.error(`check-claims: ${errors.length} problem(s)`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log(`check-claims: ok (${ruleCount} rules, ${rows.length} claims, ${green.length} risen)`);
