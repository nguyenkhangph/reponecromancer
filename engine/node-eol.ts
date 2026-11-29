/**
 * Node.js EOL reference data and helpers.
 * Browser-safe: no fs, no network.
 * source: endoflife.date/nodejs  fetchedAt: 2026-11-29
 */

export const NODE_EOL_TABLE: Record<number, string> = {
   0: "2011-07-01",
   4: "2018-04-30",
   6: "2019-04-30",
   8: "2019-12-31",
  10: "2021-04-30",
  12: "2022-04-30",
  14: "2023-04-30",
  16: "2024-09-11",
  18: "2025-04-30",
  20: "2026-04-30",
  22: "2027-04-30",
  24: "2028-04-30", // provisional
};

/** EOL date (ISO string) for a given Node major, or undefined if unknown. */
export function eolOf(major: number): string | undefined {
  return NODE_EOL_TABLE[major];
}

/**
 * All integer Node majors a semver range can resolve to, up to the table ceiling.
 *
 * Handles patterns common in 2010–2016 repos:
 *   "0.10", "18.x", "^20", "~20", ">=18", ">=18 <21", ">=0.10.0 <1"
 */
export function majorsFromRange(range: string): number[] {
  const ceiling = Math.max(...Object.keys(NODE_EOL_TABLE).map(Number));
  const result: number[] = [];

  // Strip leading whitespace
  const r = range.trim();

  // Pattern: exact "0.10" or "0.10.x" — treat as major 0.
  // Also catches ">=0.10.0" and ">=0.10.0 <1" — a dotted 0.x lower bound pins to major 0.
  const zeroDot = /^0\.\d/.test(r) || /^>=?\s*0\.\d/.test(r);
  if (zeroDot) {
    if (NODE_EOL_TABLE[0] !== undefined) result.push(0);
    return result;
  }

  // Extract numeric floor from common prefixes: >=N, >N, ^N, ~N, Nx, N
  // Also handles compound ">=18 <21" — we parse the lower bound and upper bound separately.
  //
  // ^ and ~ pin to a single major (caret/tilde with a major-only spec keeps the same major).
  // >= and > open an unbounded (or bounded) range across multiple majors.
  const caretTilde = r.match(/^[~^]=?\s*(\d+)(?!\s*\.\s*\d)/);
  if (caretTilde) {
    // ^20, ~20, ^20.x etc — only that one major
    const m = parseInt(caretTilde[1], 10);
    if (NODE_EOL_TABLE[m] !== undefined) result.push(m);
    return result;
  }

  const lowerMatch = r.match(/^[>]=?\s*(\d+)/);
  const lowerMajor = lowerMatch ? parseInt(lowerMatch[1], 10) : NaN;

  // Upper bound: look for < N or <= N
  const upperMatch = r.match(/<\s*=?\s*(\d+)/);
  const upperExclusive = upperMatch
    ? upperMatch[0].includes("=")
      ? parseInt(upperMatch[1], 10) + 1
      : parseInt(upperMatch[1], 10)
    : Infinity;

  if (!isNaN(lowerMajor)) {
    for (const key of Object.keys(NODE_EOL_TABLE).map(Number).sort((a, b) => a - b)) {
      if (key >= lowerMajor && key < upperExclusive) result.push(key);
    }
    // For >= ranges without an upper bound, only include up to ceiling (already handled above)
    return result;
  }

  // Pattern: "18.x", "18"
  const exactMatch = r.match(/^(\d+)(?:\..*)?$/);
  if (exactMatch) {
    const m = parseInt(exactMatch[1], 10);
    if (NODE_EOL_TABLE[m] !== undefined) result.push(m);
    return result;
  }

  return result;
}

/**
 * Classification of a Node engines range on `today`:
 * - "all-eol"   every allowed major is past its EOL date
 * - "floor-eol" the lowest allowed major is past EOL but at least one is still supported
 * - "supported" the lowest allowed major is still supported
 * - "unknown"   no table entry matches any allowed major
 */
export type NodeState = "all-eol" | "floor-eol" | "supported" | "unknown";

export function stateOf(range: string, today: Date): NodeState {
  const majors = majorsFromRange(range);
  if (majors.length === 0) return "unknown";

  const todayMs = today.getTime();

  const withEol = majors.map((m) => ({ m, eol: NODE_EOL_TABLE[m] })).filter((x) => x.eol !== undefined);
  if (withEol.length === 0) return "unknown";

  const allEol = withEol.every((x) => new Date(x.eol!).getTime() < todayMs);
  if (allEol) return "all-eol";

  const lowestMajor = Math.min(...withEol.map((x) => x.m));
  const lowestEol = withEol.find((x) => x.m === lowestMajor)!.eol!;
  const lowestIsEol = new Date(lowestEol).getTime() < todayMs;
  if (lowestIsEol) return "floor-eol";

  return "supported";
}

/**
 * Lowest even-numbered LTS major whose EOL date is after `today`.
 * On 2026-11-29 that is 22.
 */
export function suggestMajor(today: Date): number {
  const todayMs = today.getTime();
  const evens = Object.keys(NODE_EOL_TABLE)
    .map(Number)
    .filter((m) => m % 2 === 0)
    .sort((a, b) => a - b);
  for (const m of evens) {
    const eol = NODE_EOL_TABLE[m];
    if (eol && new Date(eol).getTime() >= todayMs) return m;
  }
  // All known even majors are EOL — return the next even number after the ceiling
  const maxEven = Math.max(...evens);
  return maxEven + 2;
}
