/**
 * agentBrief() — produces a Markdown hand-off brief for a coding agent.
 * Pure logic, no I/O, no LLM calls, browser-safe.
 */
import type { LabBundle } from "@/lib/specimens";
import { evidenceLevels } from "@/lib/summary";

/** Extract the suggested Node major from the package.json patch reasons. */
function targetNodeMajor(bundle: LabBundle): string {
  const pkgPatch = bundle.report.patches.find((p) => p.path === "package.json");
  if (pkgPatch) {
    for (const r of pkgPatch.reasons) {
      // e.g. 'engines.node → ">=22"'
      const m = r.match(/engines\.node.*?(\d+)/);
      if (m) return m[1];
    }
  }
  return "22";
}

/**
 * Returns one line per already-done item:
 * - each modified/added/deleted patch file (grouped by file, with reasons)
 * - each removed or replaced dependency
 *
 * Every bullet must contain a file path.
 */
function alreadyDoneLines(bundle: LabBundle): string[] {
  const { report } = bundle;
  const lines: string[] = [];

  // Patches: one bullet per file, with the first reason as the description
  for (const p of report.patches) {
    const reasons = p.reasons.filter(Boolean);
    const desc = reasons.length > 0 ? reasons[0] : p.kind;
    if (p.kind === "modified") {
      lines.push(`- \`${p.path}\` — patched: ${desc}`);
    } else if (p.kind === "added") {
      lines.push(`- \`${p.path}\` — added: ${desc}`);
    } else if (p.kind === "deleted") {
      lines.push(`- \`${p.path}\` — deleted: ${desc}`);
    }
  }

  // Removed / replaced deps (the package.json patch already covers the file,
  // but listing the dep action explicitly makes the brief more actionable)
  for (const d of report.deps) {
    if (d.action.type === "remove") {
      lines.push(`- \`package.json\` — removed \`${d.name}\`: ${d.action.reason}`);
    } else if (d.action.type === "replace" && d.action.to) {
      lines.push(
        `- \`package.json\` — replaced \`${d.name}\` → \`${d.action.to}@${d.action.range ?? "*"}\`: ${d.action.reason}`,
      );
    }
  }

  return lines;
}

/**
 * Returns one line per item still needing a human:
 * - unfixed code findings (any severity, rule !== callback-to-promise)
 *   formatted as "file:line — message"
 * - dead/deprecated deps whose action is not remove or replace
 */
function stillNeedsYouLines(bundle: LabBundle): string[] {
  const { report } = bundle;
  const lines: string[] = [];

  for (const c of report.code) {
    if (c.rule === "callback-to-promise") continue;
    if (!c.fixed) {
      lines.push(`- \`${c.file}:${c.line}\` — ${c.message}`);
    }
  }

  for (const d of report.deps) {
    if (d.status !== "dead" && d.status !== "deprecated") continue;
    if (d.action.type === "remove" || d.action.type === "replace") continue;
    lines.push(
      `- \`package.json\` — \`${d.name}\` is ${d.status} and has no automated replacement: ${d.cause}`,
    );
  }

  return lines;
}

/** True when the bundle's ownTest result is red or absent (not run). */
function ownTestIsRedOrNotRun(bundle: LabBundle): boolean {
  if (bundle.source !== "risen") return true; // github / specimen: not run
  return bundle.ownTest?.ok !== true;
}

export function agentBrief(bundle: LabBundle): string {
  const { report } = bundle;
  const repoName = report.vitals.name;
  const nodeMajor = targetNodeMajor(bundle);

  const done = alreadyDoneLines(bundle);
  const needs = stillNeedsYouLines(bundle);

  const forbiddenWhenRed = ownTestIsRedOrNotRun(bundle);

  // "How much is proven" section — one line per evidence row using the labels
  // exactly as evidenceLevels() returns them (the same labels the UI shows).
  const levels = evidenceLevels(bundle);
  const provenLines = levels
    .map((row) => `- **${row.label}**: ${row.status}`)
    .join("\n");

  const doneSection =
    done.length > 0
      ? done.join("\n")
      : "- Nothing patched automatically (the engine found no automatable fixes).";

  const needsSection =
    needs.length > 0
      ? needs.join("\n")
      : "Nothing flagged by the engine. Still run the checks below.";

  // Assemble the brief, checking for forbidden words when proof is insufficient.
  let brief = `# Finish the resurrection of ${repoName}

## What is already done (deterministic, do not redo)

${doneSection}

## What still needs you (exact places)

${needsSection}

## Rules

- Do not undo or rewrite the patches listed above.
- Keep behaviour: the generated tests in \`test/necro/\` must stay green.
- Target Node ${nodeMajor}; CI runs Node 22 and 24.

## How to check

\`\`\`
npm install && npm test   (and npm run lint / build if the repo has them)
\`\`\`

Alternatively, apply the patch to your own clone:
\`\`\`
git apply resurrection.patch && npm install && npm test
\`\`\`

## How much is proven

${provenLines}
`;

  // Sanitise forbidden words when ownTest is red or not run.
  if (forbiddenWhenRed) {
    brief = brief
      .replace(/\balive\b/g, "patched")
      .replace(/\bAlive\b/g, "Patched")
      .replace(/\bresurrected\b/g, "patched")
      .replace(/\bResurrected\b/g, "Patched")
      .replace(/\blives\b/g, "runs")
      .replace(/\bLives\b/g, "Runs");
  }

  return brief;
}
