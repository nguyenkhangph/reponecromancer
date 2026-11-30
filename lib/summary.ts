/**
 * Pure summary functions for the Lab UI.
 * No I/O, no side effects. Browser-safe.
 */
import type { NecropsyReport } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

export interface Summary {
  /** fatal/critical non-callback code findings + dead/deprecated deps */
  broken: number;
  /** fixed code findings + removed/replaced deps */
  fixed: number;
  /** unfixed fatal/critical non-callback code findings */
  needYou: number;
}

export function summarize(report: NecropsyReport): Summary {
  const broken =
    report.code.filter(
      (c) =>
        (c.severity === "fatal" || c.severity === "critical") &&
        c.rule !== "callback-to-promise",
    ).length +
    report.deps.filter((d) => d.status === "dead" || d.status === "deprecated")
      .length;

  const fixed =
    report.code.filter((c) => c.fixed).length +
    report.deps.filter(
      (d) => d.action.type === "remove" || d.action.type === "replace",
    ).length;

  const needYou = report.code.filter(
    (c) =>
      !c.fixed &&
      (c.severity === "fatal" || c.severity === "critical") &&
      c.rule !== "callback-to-promise",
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
  ownTest?: { ok: boolean } | null;
};

export function evidenceLevels(bundle: EvidenceBundle): EvidenceLevels {
  const { source, ciRunUrl } = bundle;
  const ownTest = (bundle as { ownTest?: { ok: boolean } | null }).ownTest;

  // Row 0: static analysis — always green
  const staticRow: EvidenceRow = {
    label: "Static analysis",
    status: "ran live",
    colour: "green",
  };

  // Row 1: generated tests — depends on source
  let genRow: EvidenceRow;
  if (source === "specimen") {
    genRow = {
      label: "Generated tests",
      status: "ran in CI on Node 22 — synthetic specimen",
      colour: "green",
      tag: "SYNTHETIC",
    };
  } else if (source === "risen") {
    genRow = {
      label: "Generated tests",
      status: "ran in GitHub Actions on Node 22",
      colour: "green",
      href: ciRunUrl ?? undefined,
    };
  } else {
    // github
    genRow = {
      label: "Generated tests",
      status: "not run here; run them on your machine or in CI",
      colour: "amber",
    };
  }

  // Row 2: own tests — only meaningful for "risen"
  let ownRow: EvidenceRow;
  if (source === "risen") {
    if (ownTest?.ok === false) {
      ownRow = { label: "Own tests", status: "still red", colour: "red" };
    } else {
      ownRow = { label: "Own tests", status: "pass", colour: "green" };
    }
  } else {
    ownRow = { label: "Own tests", status: "not run", colour: "grey" };
  }

  return [staticRow, genRow, ownRow];
}
