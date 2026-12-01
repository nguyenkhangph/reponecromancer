/**
 * English-only string catalogue.
 * U10 (VI/EN toggle) was dropped 2026-11-30: global competition, English only.
 */

export interface Strings {
  heroH1: string;
  heroH1Em: string;
  lede: string;
  subLine: string;
  steps: [string, string, string];
  notBoxHeading: string;
  notBox: [string, string, string, string];
  analyzeBtn: string;
  summaryLabels: { broken: string; fixed: string; needYou: string };
  evidenceLabels: {
    staticRow: string;
    genTestsRow: string;
    ownTestsRow: string;
    ranLive: string;
    notRunHere: string;
    ranCISpecimen: string;
    ranCIRisen: string;
    ownPass: string;
    ownRed: string;
    notRun: string;
    ownReplaced: string;
    ownRoseToGreen: string;
  };
  ritualLabels: {
    specimenLives: string;
    risenOwnRed: string;
    githubPatched: string;
  };
}

export const EN: Strings = {
  heroH1: "Old repo won't run on modern Node?",
  heroH1Em: "modern Node",
  lede: "Paste the link — in a minute you'll see what broke and what we can fix, and we'll say plainly what we haven't verified.",
  subLine: "Read-only: we don't run your code on our servers or push anything to GitHub. Review every change before you download.",
  steps: [
    "Paste a repo link",
    "See three numbers: what broke · what we fixed · what's left for you, plus how well it's proven",
    "Download the patch, or hand it to your coding agent",
  ],
  notBoxHeading: "This is not:",
  notBox: [
    "Doesn't run your code on our servers",
    "Never pushes to GitHub",
    "Won't promise 'green' — only what we patched and what's proven",
    "JavaScript / Node.js only for now",
  ],
  analyzeBtn: "⚡ Analyze",
  summaryLabels: { broken: "broken", fixed: "fixed", needYou: "need you" },
  evidenceLabels: {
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
  },
  ritualLabels: {
    specimenLives: "Risen under generated tests — synthetic specimen, its own tests not run.",
    risenOwnRed: "Risen under generated tests — its own tests are still red.",
    githubPatched: "Patched — not verified here. Run the tests on your machine or in CI.",
  },
};

/** Returns the English string catalogue. Kept as a hook so components need no change. */
export function useStrings(): Strings {
  return EN;
}
