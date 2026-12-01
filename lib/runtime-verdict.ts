/**
 * Pure logic: will the repo run on Node 22 / 24?
 * Browser-safe — no fs, no network.
 */
import { stateOf } from "@/engine/node-eol";
import type { NodeState } from "@/engine/node-eol";
import type { LabBundle } from "@/lib/specimens";

export type { NodeState };

export interface RuntimeVerdict {
  /** engines.node string from package.json, or null if absent. */
  declared: string | null;
  /** Classification of the declared range against today. */
  declaredState: NodeState | "unknown";
  /**
   * Count of code findings with severity "fatal" that are not yet fixed —
   * these would crash the process on load even after the patch is applied.
   */
  blockers: number;
  verdict:
    | "as-is: no"
    | "after patch: needs you"
    | "after patch: yes (generated tests)"
    | "after patch: not verified here";
  /** One plain sentence telling the user what to do next. */
  next: string;
}

export function runtimeVerdict(bundle: LabBundle, today: Date = new Date()): RuntimeVerdict {
  const { report, verify, source } = bundle;
  const declared = report.vitals.declaredNode ?? null;
  const declaredState: NodeState | "unknown" =
    declared ? stateOf(declared, today) : "unknown";

  // Fatal findings that the engine could not auto-fix — crash on load.
  const blockers = report.code.filter(
    (c) => c.severity === "fatal" && !c.fixed
  ).length;

  // Any finding that remains unfixed after the patch (any severity).
  const hasUnfixed = report.code.some((c) => !c.fixed);

  // As-is verdict: bad if blockers present OR engine declares only EOL majors.
  const asisNo = blockers > 0 || declaredState === "all-eol";

  let verdict: RuntimeVerdict["verdict"];
  let next: string;

  if (!asisNo) {
    // Repo is probably fine as-is; we don't do a post-patch check in this branch.
    // Fall through to the after-patch logic anyway — the card is about "after patch".
    // (In practice blockers === 0 and declaredState !== all-eol still means we ran patches.)
  }

  // After-patch verdict: source / verify results decide.
  if (source === "github") {
    verdict = "after patch: not verified here";
    next = "Download the patch and run npm test on Node 22.";
  } else if (hasUnfixed) {
    verdict = "after patch: needs you";
    next =
      "One or more call sites could not be auto-patched — review the flagged findings, fix them, then run npm test on Node 22.";
  } else if (verify && verify.after.tests.pass > 0 && verify.after.tests.fail === 0) {
    verdict = "after patch: yes (generated tests)";
    next =
      "Generated characterization tests pass on Node 22; download the patch and confirm on your target runtime.";
  } else if (source === "specimen" || source === "risen") {
    // verify is null or tests are 0/fail — still a specimen/risen so we have data.
    verdict = "after patch: needs you";
    next = "No passing test record found — apply the patch and run npm test on Node 22 to confirm.";
  } else {
    verdict = "after patch: not verified here";
    next = "Download the patch and run npm test on Node 22.";
  }

  // Override: if the as-is check is definitely bad, make it explicit.
  if (asisNo && verdict === "after patch: not verified here") {
    // Keep "not verified here" — the as-is state is captured in blockers/declaredState.
  }

  return { declared, declaredState, blockers, verdict, next };
}
