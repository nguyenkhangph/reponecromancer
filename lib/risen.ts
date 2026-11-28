/**
 * Hall of the Risen: receipts from .github/workflows/resurrect.yml — real
 * public repos installed and tested before/after on Node 22 in GitHub Actions.
 * Read at build time (server only).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { NecropsyReport, VerifyRecord } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";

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
  ownTest: { command: string; ok: boolean; log: string } | null;
  green: boolean;
  notes: string[];
}

const DIR = join(process.cwd(), "data", "risen");

export function listRisen(): RisenRecord[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as RisenRecord)
    .filter((r) => r.green)
    .sort((a, b) => a.id.localeCompare(b.id));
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
    notes: [
      `Real public repository, pinned at ${r.sha.slice(0, 12)}. Installed and tested before/after on Node ${r.node.replace(/^v/, "")} in GitHub Actions — not a heuristic.`,
      ...(r.ownTest ? [`The resurrected tree's own \`npm test\` (${r.ownTest.command.replace(/^npm test → /, "")}): ${r.ownTest.ok ? "passed" : "failed — see the CI log"}.`] : []),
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
