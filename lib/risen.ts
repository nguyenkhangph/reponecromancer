/**
 * Hall of the Risen: receipts from .github/workflows/resurrect.yml — real
 * public repos installed and tested before/after on Node 22 in GitHub Actions.
 * Read at build time (server only).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { NecropsyReport, VerifyRecord } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";
import { ownSuiteCaveat } from "@/lib/risen-caveats";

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
  legacyOwnTest?: { command: string; ok: boolean; log: string } | null;
  /** Result of running `npm test` on the resurrected (after) tree.
   *  `original` is true when the resurrected scripts.test starts with the original command. */
  ownTest: { command: string; ok: boolean; log: string; original?: boolean } | null;
  green: boolean;
  notes: string[];
}

const DIR = join(process.cwd(), "data", "risen");

/** All receipts, including repos that did not rise (shown for honesty). */
export function listAttempts(): RisenRecord[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as RisenRecord)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Risen = the resurrected tree is fully green AND strictly better than the
 * legacy tree in at least one of two ways:
 *   improved      — the legacy install failed, or our generated tests went from
 *                   fewer to more passing (the original criterion).
 *   ownSuiteRose  — the author's own test command was red on the legacy tree
 *                   and is now green, and the resurrected tree still runs the
 *                   original command (not a replacement generated suite).
 *
 * A repo that was green before and after in both senses was never dead.
 */
export function isRisen(r: RisenRecord): boolean {
  const b = r.verify.before;
  const a = r.verify.after;
  const improved = !b.install.ok || b.tests.pass < a.tests.pass;
  const ownSuiteRose =
    r.legacyOwnTest?.ok === false &&
    r.ownTest?.ok === true &&
    r.ownTest?.original === true;
  return r.green && (improved || ownSuiteRose);
}

export function attemptVerdict(r: RisenRecord): string {
  if (isRisen(r)) return "risen";
  if (r.green) {
    const b = r.verify.before;
    const a = r.verify.after;
    const improved = !b.install.ok || b.tests.pass < a.tests.pass;
    const ownSuiteRose =
      r.legacyOwnTest?.ok === false &&
      r.ownTest?.ok === true &&
      r.ownTest?.original === true;
    if (!improved && !ownSuiteRose) return "already alive — green before and after";
  }
  const b = r.verify.before.tests;
  const a = r.verify.after.tests;
  if (!r.verify.after.install.ok) return "resurrected tree does not install";
  if (a.pass + a.fail === 0) return "nothing to test (no characterization tests generated)";
  return `still dead — ${a.pass}/${a.pass + a.fail} after vs ${b.pass}/${b.pass + b.fail} before`;
}

export function listRisen(): RisenRecord[] {
  return listAttempts().filter(isRisen);
}

export function getRisen(id: string): RisenRecord | null {
  return listRisen().find((r) => r.id === id) ?? null;
}

export function risenBundle(r: RisenRecord): LabBundle {
  return {
    meta: {
      id: r.id,
      title: `${r.owner}/${r.repo}`,
      era: r.report.vitals.declaredNode ? `Declared Node ${r.report.vitals.declaredNode}` : "Node.js project",
      dateOfDeath: `@${r.sha.slice(0, 7)}`,
      epitaph: r.description ?? "",
      stack: r.report.deps.slice(0, 6).map((d) => d.name),
    },
    files: {},
    report: r.report,
    verify: r.verify,
    source: "risen",
    repoUrl: r.htmlUrl,
    ciRunUrl: r.ciRunUrl,
    legacyOwnTest: r.legacyOwnTest ?? null,
    ownCaveat: ownSuiteCaveat(r.id),
    ownTest: r.ownTest,
    notes: [
      `Real public repository, pinned at ${r.sha.slice(0, 12)}. Installed and tested before/after on Node ${r.node.replace(/^v/, "")} in GitHub Actions — not a heuristic.`,
      ...(r.ownTest
        ? r.ownTest.original === false
          ? [`The resurrected tree ran only the generated \`npm test\` suite (the original test command was replaced): ${r.ownTest.ok ? "passed" : "failed — see the CI log"}.`]
          : [`The resurrected tree's own \`npm test\` (${r.ownTest.command.replace(/^npm test → /, "")}): ${r.ownTest.ok ? "passed" : "failed — see the CI log"}.`]
        : []),
      ...(ownSuiteCaveat(r.id) ? [`Caveat: the author's own suite goes red → green, but ${ownSuiteCaveat(r.id)} — so this shows it runs on Node 22, not that its output is right.`] : []),
      ...r.notes,
    ],
  };
}

export function risenSummary(r: RisenRecord) {
  const b = r.verify.before;
  const a = r.verify.after;
  return {
    before: { install: b.install.ok, pass: b.tests.pass, total: b.tests.pass + b.tests.fail },
    after: { install: a.install.ok, pass: a.tests.pass, total: a.tests.pass + a.tests.fail },
    pulseBefore: r.report.vitals.pulseBefore,
    pulseAfter: r.report.vitals.pulseAfter,
    cause: r.report.vitals.causeOfDeath,
  };
}
