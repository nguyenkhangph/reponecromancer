/**
 * Short, honest caveats for risen receipts whose evidence is weaker than it
 * looks. Receipts in data/risen/ are CI output and are never hand-edited, so
 * the caveat lives here, keyed by receipt id. Each entry must match what
 * README.md and EVIDENCE.md say about that repo.
 */
export const OWN_SUITE_CAVEATS: Record<string, string> = {
  "cloudhead--eyes.js": "its test script only prints values: no assertions",
  "gmalysa--spyglass": "its test script only prints values: no assertions; derived from eyes.js",
};

export function ownSuiteCaveat(id: string): string | null {
  return OWN_SUITE_CAVEATS[id] ?? null;
}
