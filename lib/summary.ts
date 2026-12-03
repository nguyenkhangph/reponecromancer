/**
 * Pure summary functions for the Lab UI.
 * No I/O, no side effects. Browser-safe.
 */
import type { NecropsyReport } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";
import type { Strings } from "@/lib/i18n";

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

export interface Summary {
  /** non-callback call sites that are fatal/critical or left unfixed + dead/deprecated deps */
  broken: number;
  /** fixed code findings + removed/replaced deps */
  fixed: number;
  /** unfixed non-callback call sites (any severity) + dead/deprecated deps with no remove/replace */
  needYou: number;
}

export function summarize(report: NecropsyReport): Summary {
  // A call site counts if it is fatal/critical, or if it was left unfixed
  // (any severity) — so every flagged site in the Lab list shows up here.
  const counts = (c: NecropsyReport["code"][number]) =>
    c.rule !== "callback-to-promise" &&
    (c.severity === "fatal" || c.severity === "critical" || !c.fixed);
  const broken =
    report.code.filter(counts).length +
    report.deps.filter((d) => d.status === "dead" || d.status === "deprecated")
      .length;

  // M fixed: counted call sites that were fixed,
  // plus dead/deprecated deps whose action is remove or replace.
  // M is a subset of N (broken), so fixed + needYou === broken.
  const fixed =
    report.code.filter((c) => counts(c) && c.fixed).length +
    report.deps.filter(
      (d) =>
        (d.status === "dead" || d.status === "deprecated") &&
        (d.action.type === "remove" || d.action.type === "replace"),
    ).length;

  // K need you: counted call sites not fixed (any severity),
  // plus dead/deprecated deps with no remove/replace action.
  // K is a subset of N (broken), and fixed + needYou === broken.
  const needYou =
    report.code.filter((c) => counts(c) && !c.fixed).length +
    report.deps.filter(
      (d) =>
        (d.status === "dead" || d.status === "deprecated") &&
        d.action.type !== "remove" &&
        d.action.type !== "replace",
    ).length;

  return { broken, fixed, needYou };
}

// ---------------------------------------------------------------------------
// Evidence levels
// ---------------------------------------------------------------------------

export type EvidenceColour = "green" | "amber" | "red" | "grey";

export interface EvidenceRow {
  label: string;
  status: string;
  colour: EvidenceColour;
  tag?: string;
  href?: string;
}

export type EvidenceLevels = [EvidenceRow, EvidenceRow, EvidenceRow];

type EvidenceBundle = Pick<LabBundle, "source" | "ciRunUrl"> & {
  ownTest?: { ok: boolean; original?: boolean } | null;
  legacyOwnTest?: { ok: boolean } | null;
  ownCaveat?: string | null;
};

/** English defaults — used when no labels are passed (e.g. in tests). */
const EN_LABELS: Strings["evidenceLabels"] = {
  staticRow: "Static analysis",
  genTestsRow: "Generated tests",
  ownTestsRow: "Own tests",
  ranLive: "ran live",
  notRunHere: "not run here; run them on your machine or in CI",
  ranCISpecimen: "ran in CI on Node 22 — synthetic specimen",
  ranCIRisen: "ran in GitHub Actions on Node 22",
  ownPass: "pass",
  ownRed: "still red",
  notRun: "not run",
  ownReplaced: "not run (replaced by generated tests)",
  ownRoseToGreen: "red → green (author's tests)",
};

export function evidenceLevels(
  bundle: EvidenceBundle,
  labels: Strings["evidenceLabels"] = EN_LABELS,
): EvidenceLevels {
  const { source, ciRunUrl } = bundle;
  const ownTest = bundle.ownTest;

  // Row 0: static analysis — always green
  const staticRow: EvidenceRow = {
    label: labels.staticRow,
    status: labels.ranLive,
    colour: "green",
  };

  // Row 1: generated tests — depends on source
  let genRow: EvidenceRow;
  if (source === "specimen") {
    genRow = {
      label: labels.genTestsRow,
      status: labels.ranCISpecimen,
      colour: "green",
      tag: "SYNTHETIC",
    };
  } else if (source === "risen") {
    genRow = {
      label: labels.genTestsRow,
      status: labels.ranCIRisen,
      colour: "green",
      href: ciRunUrl ?? undefined,
    };
  } else {
    // github
    genRow = {
      label: labels.genTestsRow,
      status: labels.notRunHere,
      colour: "amber",
    };
  }

  // Row 2: own tests — only meaningful for "risen"
  let ownRow: EvidenceRow;
  if (source === "risen") {
    // ownSuiteRose: author's command went red → green
    const ownSuiteRose =
      bundle.legacyOwnTest?.ok === false &&
      ownTest?.ok === true &&
      ownTest?.original === true;
    // original === false means the engine replaced the author's command
    const replaced = ownTest?.original === false;

    if (ownSuiteRose) {
      ownRow = {
        label: labels.ownTestsRow,
        status: bundle.ownCaveat ? `${labels.ownRoseToGreen} — ${bundle.ownCaveat}` : labels.ownRoseToGreen,
        colour: "green",
        href: ciRunUrl ?? undefined,
      };
    } else if (replaced) {
      ownRow = { label: labels.ownTestsRow, status: labels.ownReplaced, colour: "grey" };
    } else if (ownTest?.ok === false) {
      ownRow = { label: labels.ownTestsRow, status: labels.ownRed, colour: "red" };
    } else {
      ownRow = { label: labels.ownTestsRow, status: labels.ownPass, colour: "green" };
    }
  } else {
    ownRow = { label: labels.ownTestsRow, status: labels.notRun, colour: "grey" };
  }

  return [staticRow, genRow, ownRow];
}
