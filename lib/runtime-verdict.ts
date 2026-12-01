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
  /** Fatal call sites in the original (unpatched) code that break it on modern Node. */
  blockers: number;
  /** Fatal call sites the engine could not patch — still broken after our patch. */
  unfixedBlockers: number;
  /** As-is verdict for the original code on Node 22/24: "no" when we have evidence it breaks. */
  asIs: "no" | "unknown";
  /** Short reason for the as-is verdict, e.g. "0/10 tests on Node 22" or "11 fatal call sites". */
  asIsReason: string;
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

  // Fatal findings exist in the ORIGINAL code whether or not we patched them.
  const fatal = report.code.filter((c) => c.severity === "fatal" && c.rule !== "callback-to-promise");
  const blockers = fatal.length;
  const unfixedBlockers = fatal.filter((c) => !c.fixed).length;

  // As-is evidence, strongest first: a recorded run of the legacy tree, then fatal call sites, then engines.
  const before = verify?.before;
  let asIs: "no" | "unknown" = "unknown";
  let asIsReason = "not run here";
  if (before && (!before.install.ok || before.tests.fail > 0)) {
    asIs = "no";
    asIsReason = !before.install.ok
      ? `install fails on Node ${verify!.node.replace(/^v/, "").split(".")[0]}`
      : `${before.tests.pass}/${before.tests.pass + before.tests.fail} tests on Node ${verify!.node.replace(/^v/, "").split(".")[0]}`;
  } else if (blockers > 0) {
    asIs = "no";
    asIsReason = `${blockers} fatal call site${blockers === 1 ? "" : "s"}`;
  } else if (declaredState === "all-eol") {
    asIs = "no";
    asIsReason = `engines ${declared} is end-of-life`;
  }

  // Any finding that remains unfixed after the patch (any severity).
  const hasUnfixed = report.code.some((c) => !c.fixed);

  // As-is verdict: bad if blockers present OR engine declares only EOL majors.
  const asisNo = asIs === "no";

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

  return { declared, declaredState, blockers, unfixedBlockers, asIs, asIsReason, verdict, next };
}
