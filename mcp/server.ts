#!/usr/bin/env node
/**
 * necro-mcp — the RepoNecromancer engine as an MCP server (stdio), so a Kiro
 * agent can exhume, plan and resurrect a repo from chat.
 *
 *   npx tsx mcp/server.ts            (configured as "necro" in .kiro/settings/mcp.json)
 *
 * Tools
 *   exhume_repo              diagnosis: vitals, dead deps, config fossils, breaking call sites
 *   plan_transplant          the five-phase migration plan + every dependency decision
 *   apply_suture_and_verify  write the resurrected tree (+ NECROPSY.md); optionally
 *                            npm install + run the generated suite on both trees
 *
 * `target` is a local directory or a GitHub repo (owner/name or URL).
 * Nothing is ever pushed anywhere; files are only written under `out`.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { applyPatches, npmRegistry, resurrect, RULES } from "../engine/index";
import { fetchRepo, parseRepoInput } from "../engine/github";
import { renderNecropsy } from "../engine/report";
import type { FileMap, NecropsyReport } from "../engine/types";

// Relative paths resolve against NECRO_WORKSPACE when set, otherwise the
// server's working directory. Kiro starts a Power's server inside the Power
// folder, so callers of the Power should pass absolute paths.
const BASE = process.env.NECRO_WORKSPACE ? resolve(process.env.NECRO_WORKSPACE) : process.cwd();
const PATH_HINT = `Relative paths resolve against ${BASE}; prefer absolute paths.`;

const cache = new Map<string, { name: string; files: FileMap; report: NecropsyReport }>();

function loadDir(dir: string): FileMap {
  const out: FileMap = {};
  const rec = (d: string) => {
    for (const f of readdirSync(d)) {
      if (f === "node_modules" || f === ".git") continue;
      const p = join(d, f);
      const st = statSync(p);
      if (st.isDirectory()) rec(p);
      else if (st.size < 200_000) out[relative(dir, p).split("\\").join("/")] = readFileSync(p, "utf8");
    }
  };
  rec(dir);
  return out;
}

async function exhume(target: string) {
  const key = target.trim();
  const hit = cache.get(key);
  if (hit) return hit;
  let files: FileMap;
  let name: string;
  const local = resolve(BASE, key);
  if (existsSync(local) && statSync(local).isDirectory()) {
    files = loadDir(local);
    name = basename(local);
  } else {
    const ref = parseRepoInput(key);
    if (!ref) throw new Error(`"${target}" is neither a directory nor a GitHub repo (owner/name or URL). ${PATH_HINT}`);
    let fetched;
    try {
      fetched = await fetchRepo(ref, { token: process.env.GITHUB_TOKEN ?? process.env.GITHUB_PERSONAL_ACCESS_TOKEN });
    } catch (e) {
      throw new Error(`"${target}" is not a directory at ${local}, and fetching it from GitHub failed (${(e as Error).message}). ${PATH_HINT}`);
    }
    files = fetched.files;
    name = ref.repo;
  }
  const report = await resurrect(files, { registry: npmRegistry() });
  const entry = { name, files, report };
  cache.set(key, entry);
  return entry;
}

const text = (s: string) => ({ content: [{ type: "text" as const, text: s }] });

const server = new McpServer({ name: "necro", version: "0.1.0" });

server.registerTool(
  "exhume_repo",
  {
    title: "Exhume a repo",
    description: "Diagnose a dead JS/Node repo: pulse, cause of death, dead/deprecated dependencies, config fossils and breaking call sites (file:line, RULES id). Read-only.",
    inputSchema: { target: z.string().describe("Local directory (absolute path preferred), or GitHub owner/name or URL") },
  },
  async ({ target }) => {
    const { report: r } = await exhume(target);
    const v = r.vitals;
    const lines = [
      `# ${v.name} — pulse ${v.pulseBefore}% (projected after: ${v.pulseAfter}%)`,
      `cause of death: ${v.causeOfDeath}`,
      `declared node: ${v.declaredNode ?? "—"} · ${v.jsFiles} JS files · ${v.totalLines} lines`,
      "",
      "## dependencies",
      ...r.deps.map((d) => `- ${d.name}@${d.declared} [${d.status}] → ${d.action.type}${d.action.to ? " " + d.action.to : ""}${d.action.range ? " " + d.action.range : ""} — ${d.cause}`),
      "",
      "## config fossils",
      ...(r.configs.length ? r.configs.map((c) => `- ${c.file}: ${c.title} — ${c.cause}`) : ["- none"]),
      "",
      "## breaking call sites",
      ...(r.code.length ? r.code.map((c) => `- ${c.file}:${c.line} [${c.rule}${c.fixed ? "" : ", needs a human"}] ${c.snippet}`) : ["- none found"]),
    ];
    return text(lines.join("\n"));
  },
);

server.registerTool(
  "plan_transplant",
  {
    title: "Plan the transplant",
    description: "The five-phase migration plan (exhume, transplant, suture, galvanize, verify) for a repo, with the codemod rules that will fire and the regression tests that will be generated. Read-only.",
    inputSchema: { target: z.string().describe("Local directory (absolute path preferred), or GitHub owner/name or URL") },
  },
  async ({ target }) => {
    const { report: r } = await exhume(target);
    const fired = [...new Set(r.code.filter((c) => c.fixed).map((c) => c.rule))];
    const lines = [
      `# plan for ${r.vitals.name}`,
      ...r.plan.filter((s) => s.items.length).flatMap((s) => [`## ${s.title}`, ...s.items.map((i) => `- ${i}`)]),
      "",
      `codemod rules that fire: ${fired.length ? fired.map((id) => `${id} (${RULES[id]?.title ?? ""})`).join("; ") : "none"}`,
      `patches: ${r.patches.filter((p) => p.kind === "modified").length} modified, ${r.patches.filter((p) => p.kind === "added").length} added, ${r.patches.filter((p) => p.kind === "deleted").length} deleted`,
    ];
    return text(lines.join("\n"));
  },
);

server.registerTool(
  "apply_suture_and_verify",
  {
    title: "Resurrect (and optionally verify)",
    description: "Write the resurrected tree and NECROPSY.md to `out`. With verify=true, also npm install both trees and run the generated suite on each (slow; needs network). Never pushes, never touches the source.",
    inputSchema: {
      target: z.string().describe("Local directory (absolute path preferred), or GitHub owner/name or URL"),
      out: z.string().optional().describe("Output directory, absolute path preferred (default: <name>-resurrected next to the working directory)"),
      verify: z.boolean().optional().describe("Install and test both trees (default false)"),
    },
  },
  async ({ target, out, verify }) => {
    const { name, files, report } = await exhume(target);
    const dest = resolve(BASE, out ?? `${name}-resurrected`);
    if (existsSync(dest) && readdirSync(dest).length) throw new Error(`${dest} exists and is not empty — choose another "out".`);
    const tree = applyPatches(files, report);
    for (const [p, c] of Object.entries(tree)) {
      mkdirSync(dirname(join(dest, p)), { recursive: true });
      writeFileSync(join(dest, p), c);
    }
    let verifyText = "verify: skipped (pass verify=true to install and test both trees)";
    let record = null;
    if (verify) {
      const { verifyTrees, fmtRun, writeTree } = await import("../scripts/verify-lib");
      const work = `${dest}.necro-work`;
      const before: FileMap = { ...files };
      for (const t of report.tests) before[t.path] = t.content;
      writeTree(join(work, "before"), before);
      writeTree(join(work, "after"), tree);
      record = verifyTrees({ beforeDir: join(work, "before"), afterDir: join(work, "after"), testFiles: report.tests.map((t) => t.path), checks: [] });
      verifyText = `verify on ${record.node}:\n  before: ${fmtRun(record.before)}\n  after:  ${fmtRun(record.after)}\n  (work trees in ${work})`;
    }
    writeFileSync(join(dest, "NECROPSY.md"), renderNecropsy(report, record));
    return text(
      [
        `resurrected tree written to ${dest}`,
        `pulse ${report.vitals.pulseBefore}% → ${report.vitals.pulseAfter}% · ${report.code.filter((c) => c.fixed).length} call sites patched · ${report.tests.reduce((s, t) => s + t.cases, 0)} regression tests generated`,
        verifyText,
        `next: cd ${dest} && npm install && npm test`,
      ].join("\n"),
    );
  },
);

await server.connect(new StdioServerTransport());
