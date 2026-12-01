/**
 * Pure, browser-safe logic extracted from components/Lab.tsx so it can be
 * unit-tested without a React/DOM environment.
 */
import type { DepFinding, FilePatch, RunResult, Severity } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Line = { text: string; cls?: "h" | "ok" | "bad" | "dim" };

// ---------------------------------------------------------------------------
// Helpers (re-exported so Lab.tsx can import them instead of duplicating)
// ---------------------------------------------------------------------------

export function isOwnTestRed(bundle: LabBundle): boolean {
  return bundle.source === "risen" && bundle.ownTest?.ok === false;
}

export function ritualHeading(bundle: LabBundle): { text: string; colour?: string } {
  if (bundle.source === "specimen") {
    return { text: "Risen under generated tests — synthetic specimen, its own tests not run." };
  }
  if (bundle.source === "risen" && isOwnTestRed(bundle)) {
    return {
      text: "Risen under generated tests — its own tests are still red.",
      colour: "var(--amber)",
    };
  }
  if (bundle.source === "github") {
    return { text: "Patched — not verified here. Run the tests on your machine or in CI." };
  }
  return { text: "Resurrected." };
}

// ---------------------------------------------------------------------------
// buildScriptLines: the terminal replay script shown in the Ritual stage.
// Exported as buildScriptLines (Lab.tsx aliases it as buildScript internally).
// ---------------------------------------------------------------------------

function fmtAction(d: DepFinding) {
  const a = d.action;
  if (a.type === "remove") return "remove";
  if (a.type === "replace") return `→ ${a.to}@${a.range}`;
  if (a.type === "upgrade") return `→ ${a.range}`;
  return "keep";
}

function runSummary(r: RunResult) {
  return `${r.tests.pass}/${r.tests.pass + r.tests.fail}`;
}

export function buildScriptLines(b: LabBundle): Line[][] {
  const r = b.report;
  const v = r.vitals;
  // Never print "IT'S ALIVE" when the repo's own tests are still red.
  const risenLabel = isOwnTestRed(b) ? "risen under generated tests" : "resurrected";
  const s: Line[][] = [[], [], [], [], []];
  const deps = r.deps.length;
  s[0].push({ text: `$ necro exhume ${b.meta.title}`, cls: "h" });
  s[0].push({ text: `  package.json: ${v.name} · declared node ${v.declaredNode ?? "—"} · ${deps} dependencies` });
  s[0].push({ text: `  scanned ${v.jsFiles} source files · ${v.totalLines} lines` });
  for (const c of r.configs)
    s[0].push({
      text: `  ${c.severity === "info" ? "·" : "✗"} ${(c.file === "(none)" ? c.title : c.file).padEnd(16)} ${c.cause}`,
      cls: c.severity === "info" ? "dim" : "bad",
    });
  s[0].push({ text: `  cause of death: ${v.causeOfDeath}`, cls: "bad" });
  s[1].push({ text: "$ necro transplant --registry npm", cls: "h" });
  for (const d of r.deps)
    s[1].push({
      text: `  ${d.name.padEnd(22)} ${d.declared.padEnd(9)} ${d.status.padEnd(10)} ${fmtAction(d)}`,
      cls: d.action.type === "keep" ? "dim" : undefined,
    });
  const pkg = r.patches.find((p) => p.path === "package.json");
  pkg?.reasons.filter((x) => x.startsWith("+ ")).forEach((x) => s[1].push({ text: `  ${x}`, cls: "ok" }));
  s[2].push({ text: "$ necro suture --codemods all", cls: "h" });
  for (const p of r.patches.filter((p) => p.kind === "modified" && p.path !== "package.json")) {
    const n = r.code.filter((c) => c.file === p.path && c.fixed).length;
    s[2].push({ text: `  ✔ ${p.path.padEnd(28)} ${n} suture${n === 1 ? "" : "s"}`, cls: "ok" });
    p.reasons.slice(0, 4).forEach((x) => s[2].push({ text: `      ${x}`, cls: "dim" }));
  }
  for (const p of r.patches.filter((p) => p.kind !== "modified" && !p.path.startsWith("test/necro"))) {
    s[2].push({
      text: `  ${p.kind === "added" ? "+" : "−"} ${p.path.padEnd(28)} ${p.reasons[0] ?? ""}`,
      cls: p.kind === "added" ? "ok" : "bad",
    });
  }
  const open = r.code.filter((c) => !c.fixed && c.rule !== "callback-to-promise");
  if (open.length) s[2].push({ text: `  ⚠ ${open.length} call site(s) flagged for a human`, cls: "bad" });
  s[3].push({ text: "$ necro galvanize --runner node:test", cls: "h" });
  for (const t of r.tests) s[3].push({ text: `  + ${t.path.padEnd(32)} ${t.cases} ${t.strategy}`, cls: "ok" });
  s[4].push({ text: "$ necro verify --node 22", cls: "h" });
  if (b.verify) {
    const { before, after } = b.verify;
    s[4].push({
      text: `  [corpse]       npm install ${before.install.ok ? "ok" : "FAILED"} (${(before.install.durationMs / 1000).toFixed(1)}s)`,
      cls: before.install.ok ? "dim" : "bad",
    });
    s[4].push({
      text: `  [corpse]       node --test → ${runSummary(before)} passing`,
      cls: before.tests.fail ? "bad" : "dim",
    });
    s[4].push({
      text: `  [${risenLabel}]  npm install ${after.install.ok ? "ok" : "FAILED"} (${(after.install.durationMs / 1000).toFixed(1)}s)`,
      cls: after.install.ok ? "ok" : "bad",
    });
    s[4].push({
      text: `  [${risenLabel}]  node --test → ${runSummary(after)} passing`,
      cls: after.tests.fail ? "bad" : "ok",
    });
    for (const c of after.checks)
      s[4].push({ text: `  [${risenLabel}]  ${c.command} → ${c.ok ? "ok" : "FAILED"}`, cls: c.ok ? "ok" : "bad" });
    s[4].push({
      text: `  verified on ${b.verify.node} · npm ${b.verify.npm} · ${b.verify.verifiedAt.slice(0, 10)}`,
      cls: "dim",
    });
    if (isOwnTestRed(b)) {
      // Own tests failed: do NOT print "IT'S ALIVE"
      s[4].push({ text: "\n  ⚡ risen under generated tests — own tests still red", cls: "bad" });
    } else {
      const alive = after.install.ok && after.tests.fail === 0 && after.checks.every((c) => c.ok);
      // A synthetic specimen has no own test suite we ran: say exactly what passed.
      const win = b.source === "specimen"
        ? "\n  ⚡ risen under generated tests — synthetic specimen, own tests not run"
        : "\n  ⚡ IT'S ALIVE. ⚡";
      s[4].push({ text: alive ? win : "\n  ☠ still twitching — see the test board", cls: alive ? "ok" : "bad" });
    }
  } else {
    s[4].push({ text: "  the web lab can't run npm for you — download the body and run:", cls: "dim" });
    s[4].push({ text: "  $ npm install && npm test" });
    s[4].push({ text: `\n  ⚡ ${r.patches.length} patches ready · pulse ${v.pulseBefore}% → ${v.pulseAfter}% (projected)`, cls: "ok" });
  }
  return s;
}
